
'use strict';

// Adaptador PostgreSQL para producción.
const { Pool } = require('pg');
const fs = require('node:fs');
const path = require('node:path');
const { databaseUrl } = require('./config');

if (!databaseUrl) {
  throw new Error(
    'Falta configurar DATABASE_URL para utilizar PostgreSQL.'
  );
}

const pool = new Pool({
  connectionString: databaseUrl,
  ssl: process.env.PGSSL === 'true'
    ? { rejectUnauthorized: false }
    : undefined
});

const CARPETA_MIGRACIONES = path.join(
  __dirname, '..', 'migrations-postgres'
);

// Ejecuta las migraciones pendientes.
async function migrar() {
  await pool.query(`
    CREATE TABLE IF NOT EXISTS migraciones (
      nombre TEXT PRIMARY KEY,
      fecha TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP
    )
  `);

  const archivos = fs.readdirSync(CARPETA_MIGRACIONES)
    .filter(nombre => nombre.endsWith('.sql'))
    .sort();

  for (const nombre of archivos) {
    const cliente = await pool.connect();

    try {
      await cliente.query('BEGIN');

      // Evita aplicar dos veces una migración.
      const aplicada = await cliente.query(
        'SELECT 1 FROM migraciones WHERE nombre = $1',
        [nombre]
      );

      if (aplicada.rowCount > 0) {
        await cliente.query('COMMIT');
        continue;
      }

      const contenido = fs.readFileSync(
        path.join(CARPETA_MIGRACIONES, nombre),
        'utf8'
      );

      await cliente.query(contenido);

      await cliente.query(
        'INSERT INTO migraciones (nombre) VALUES ($1)',
        [nombre]
      );

      await cliente.query('COMMIT');
      console.log(`Migración PostgreSQL aplicada: ${nombre}`);
    } catch (error) {
      await cliente.query('ROLLBACK');
      throw error;
    } finally {
      cliente.release();
    }
  }
}

// Construye las operaciones utilizando una conexión o cliente.
function crearOperaciones(conexion, bloquearProductos = false) {
  const ejecutar = (sql, parametros = []) =>
    conexion.query(sql, parametros);

  const SELECT_PRODUCTO = `
    SELECT p.id, p.codigo, p.nombre, c.nombre AS categoria,
           p.cantidad, p.stock_minimo, p.precio
    FROM productos p
    JOIN categorias c ON c.id = p.categoria_id
    WHERE p.activo = TRUE
  `;

  return {
    listar: async () => {
      const resultado = await ejecutar(
        `${SELECT_PRODUCTO} ORDER BY LOWER(p.nombre)`
      );
      return resultado.rows;
    },

    obtener: async codigo => {
      const bloqueo = bloquearProductos ? ' FOR UPDATE OF p' : '';

      const resultado = await ejecutar(
        `${SELECT_PRODUCTO} AND p.codigo = $1${bloqueo}`,
        [codigo]
      );

      return resultado.rows[0];
    },

    listarCategorias: async () => {
      const resultado = await ejecutar(
        'SELECT id, nombre FROM categorias ORDER BY id'
      );
      return resultado.rows;
    },

    obtenerCategoria: async nombre => {
      const resultado = await ejecutar(
        'SELECT id FROM categorias WHERE nombre = $1',
        [nombre]
      );
      return resultado.rows[0];
    },

    insertarProducto: async p => {
      const resultado = await ejecutar(`
        INSERT INTO productos
          (codigo, nombre, categoria_id, cantidad, stock_minimo, precio)
        VALUES ($1, $2, $3, $4, $5, $6)
        RETURNING id
      `, [
        p.codigo, p.nombre, p.categoriaId,
        p.cantidad, p.stock_minimo, p.precio
      ]);

      return resultado.rows[0].id;
    },

    actualizarProducto: async (id, p) =>
      ejecutar(`
        UPDATE productos
        SET codigo = $1, nombre = $2, categoria_id = $3,
            stock_minimo = $4, precio = $5
        WHERE id = $6
      `, [
        p.codigo, p.nombre, p.categoriaId,
        p.stock_minimo, p.precio, id
      ]),

    actualizarStock: async (id, cantidad) =>
      ejecutar(
        'UPDATE productos SET cantidad = $1 WHERE id = $2',
        [cantidad, id]
      ),

    desactivarProducto: async id =>
      ejecutar(
        'UPDATE productos SET activo = FALSE WHERE id = $1',
        [id]
      ),

    insertarMovimiento: async (productoId, m, stockResultante) =>
      ejecutar(`
        INSERT INTO movimientos
          (producto_id, tipo, cantidad, stock_resultante, motivo)
        VALUES ($1, $2, $3, $4, $5)
      `, [
        productoId, m.tipo, m.cantidad, stockResultante, m.motivo
      ]),

    listarMovimientos: async productoId => {
      const resultado = await ejecutar(`
        SELECT id, tipo, cantidad, stock_resultante, motivo, fecha
        FROM movimientos
        WHERE producto_id = $1
        ORDER BY id DESC
      `, [productoId]);

      return resultado.rows;
    }
  };
}

// Operaciones normales: utilizan el pool.
const operaciones = crearOperaciones(pool);

// Transacciones: todas las consultas utilizan el mismo cliente.
async function transaccion(operacion) {
  const cliente = await pool.connect();

  try {
    await cliente.query('BEGIN');

    const resultado = await operacion(
      crearOperaciones(cliente, true)
    );

    await cliente.query('COMMIT');
    return resultado;
  } catch (error) {
    await cliente.query('ROLLBACK');
    throw error;
  } finally {
    cliente.release();
  }
}

module.exports = {
  ...operaciones,
  migrar,
  transaccion,
  cerrar: () => pool.end()
};
