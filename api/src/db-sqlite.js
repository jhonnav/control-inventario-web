
'use strict';

// Adaptador SQLite.
// Mantiene las consultas actuales, pero ofrece una interfaz asíncrona.
const { DatabaseSync } = require('node:sqlite');
const { dbArchivo } = require('./config');
const { migrar } = require('./migrar');

const conexion = new DatabaseSync(dbArchivo);

conexion.exec('PRAGMA foreign_keys = ON');
migrar(conexion);

// Construye las operaciones disponibles sobre una conexión SQLite.
function crearOperaciones(db) {
  const SELECT_PRODUCTO = `
    SELECT p.id, p.codigo, p.nombre, c.nombre AS categoria,
           p.cantidad, p.stock_minimo, p.precio
    FROM productos p
    JOIN categorias c ON c.id = p.categoria_id
    WHERE p.activo = 1
  `;

  return {
    listar: async () =>
      db.prepare(`${SELECT_PRODUCTO} ORDER BY p.nombre COLLATE NOCASE`).all(),

    obtener: async codigo =>
      db.prepare(`${SELECT_PRODUCTO} AND p.codigo = ?`).get(codigo),

    listarCategorias: async () =>
      db.prepare('SELECT id, nombre FROM categorias ORDER BY id').all(),

    obtenerCategoria: async nombre =>
      db.prepare('SELECT id FROM categorias WHERE nombre = ?').get(nombre),

    insertarProducto: async p =>
      Number(db.prepare(`
        INSERT INTO productos
          (codigo, nombre, categoria_id, cantidad, stock_minimo, precio)
        VALUES (?, ?, ?, ?, ?, ?)
      `).run(
        p.codigo, p.nombre, p.categoriaId,
        p.cantidad, p.stock_minimo, p.precio
      ).lastInsertRowid),

    actualizarProducto: async (id, p) =>
      db.prepare(`
        UPDATE productos
        SET codigo = ?, nombre = ?, categoria_id = ?,
            stock_minimo = ?, precio = ?
        WHERE id = ?
      `).run(
        p.codigo, p.nombre, p.categoriaId,
        p.stock_minimo, p.precio, id
      ),

    actualizarStock: async (id, cantidad) =>
      db.prepare(
        'UPDATE productos SET cantidad = ? WHERE id = ?'
      ).run(cantidad, id),

    desactivarProducto: async id =>
      db.prepare(
        'UPDATE productos SET activo = 0 WHERE id = ?'
      ).run(id),

    insertarMovimiento: async (productoId, m, stockResultante) =>
      db.prepare(`
        INSERT INTO movimientos
          (producto_id, tipo, cantidad, stock_resultante, motivo)
        VALUES (?, ?, ?, ?, ?)
      `).run(
        productoId, m.tipo, m.cantidad, stockResultante, m.motivo
      ),

    listarMovimientos: async productoId =>
      db.prepare(`
        SELECT id, tipo, cantidad, stock_resultante, motivo, fecha
        FROM movimientos
        WHERE producto_id = ?
        ORDER BY id DESC
      `).all(productoId)
  };
}

const operaciones = crearOperaciones(conexion);

// Las operaciones de una transacción utilizan la misma conexión.
async function transaccion(operacion) {
  conexion.exec('BEGIN IMMEDIATE');

  try {
    const resultado = await operacion(operaciones);
    conexion.exec('COMMIT');
    return resultado;
  } catch (error) {
    conexion.exec('ROLLBACK');
    throw error;
  }
}

module.exports = {
  ...operaciones,
  transaccion,
  cerrar: async () => conexion.close()
};
