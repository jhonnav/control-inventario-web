
'use strict';

// Reglas de negocio del inventario, independientes de HTTP y de la interfaz.
const db = require('./db');
const {
  validarProducto, validarMovimiento, normalizarCodigo
} = require('./validaciones');

class ErrorNegocio extends Error {
  constructor(estado, errores) {
    const lista = [].concat(errores);
    super(lista.join(' '));
    this.estado = estado;
    this.errores = lista;
  }
}

function exigirValido({ valido, errores, datos }) {
  if (!valido) throw new ErrorNegocio(400, errores);
  return datos;
}

// Regla: agotado sin unidades; stock bajo al llegar al mínimo.
function estadoStock({ cantidad, stock_minimo }) {
  if (cantidad === 0) return 'Agotado';
  return cantidad <= stock_minimo ? 'Stock bajo' : 'Disponible';
}

const conEstado = producto => ({
  ...producto,
  estado: estadoStock(producto)
});

async function buscar(codigo, repositorio = db) {
  const producto = await repositorio.obtener(normalizarCodigo(codigo));

  if (!producto) {
    throw new ErrorNegocio(404, 'Producto no encontrado.');
  }

  return producto;
}

async function conCategoria(datos) {
  const categoria = await db.obtenerCategoria(datos.categoria);

  if (!categoria) {
    throw new ErrorNegocio(400, 'Selecciona una categoría válida.');
  }

  return { ...datos, categoriaId: categoria.id };
}

function sinDuplicados(operacion) {
  return operacion().catch(error => {
    const mensaje = String(error.message);

    if (
      error.code === '23505' ||
      mensaje.includes('UNIQUE constraint failed: productos.codigo') ||
      mensaje.includes('productos_codigo_key')
    ) {
      throw new ErrorNegocio(
        409,
        'Ya existe un producto con ese código (puede estar dado de baja).'
      );
    }

    throw error;
  });
}

async function listarProductos() {
  return (await db.listar()).map(conEstado);
}

async function obtenerProducto(codigo) {
  return conEstado(await buscar(codigo));
}

async function crearProducto(cuerpo) {
  const datos = await conCategoria(
    exigirValido(validarProducto(cuerpo))
  );

  await sinDuplicados(() => db.transaccion(async tx => {
    const id = await tx.insertarProducto(datos);

    if (datos.cantidad > 0) {
      await tx.insertarMovimiento(
        id,
        {
          tipo: 'ENTRADA',
          cantidad: datos.cantidad,
          motivo: 'Saldo inicial'
        },
        datos.cantidad
      );
    }
  }));

  return obtenerProducto(datos.codigo);
}

async function editarProducto(codigo, cuerpo) {
  const actual = await buscar(codigo);

  const datos = await conCategoria(
    exigirValido(validarProducto(cuerpo, { esNuevo: false }))
  );

  await sinDuplicados(() =>
    db.actualizarProducto(actual.id, datos)
  );

  return obtenerProducto(datos.codigo);
}

async function darDeBaja(codigo) {
  await db.transaccion(async tx => {
    const producto = await buscar(codigo, tx);

    if (producto.cantidad > 0) {
      throw new ErrorNegocio(
        409,
        'No se puede eliminar un producto con stock. Registra primero la salida de sus unidades.'
      );
    }

    await tx.desactivarProducto(producto.id);
  });
}

async function registrarMovimiento(codigo, cuerpo) {
  const datos = exigirValido(validarMovimiento(cuerpo));

  await db.transaccion(async tx => {
    const producto = await buscar(codigo, tx);

    const nuevoStock = producto.cantidad +
      (datos.tipo === 'ENTRADA' ? datos.cantidad : -datos.cantidad);

    if (nuevoStock < 0) {
      throw new ErrorNegocio(
        409,
        `Stock insuficiente: hay ${producto.cantidad} unidades disponibles.`
      );
    }

    if (nuevoStock > 999999) {
      throw new ErrorNegocio(
        409,
        'El stock no puede superar 999999 unidades.'
      );
    }

    await tx.actualizarStock(producto.id, nuevoStock);
    await tx.insertarMovimiento(producto.id, datos, nuevoStock);
  });

  return obtenerProducto(codigo);
}

async function listarMovimientos(codigo) {
  const producto = await buscar(codigo);
  return db.listarMovimientos(producto.id);
}

module.exports = {
  ErrorNegocio,
  listarProductos,
  obtenerProducto,
  crearProducto,
  editarProducto,
  darDeBaja,
  registrarMovimiento,
  listarMovimientos,
  listarCategorias: db.listarCategorias
};
