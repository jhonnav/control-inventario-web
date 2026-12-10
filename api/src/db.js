
'use strict';

// Selecciona el motor de base de datos según la configuración.
const { tipoDB } = require('./config');

const adaptador = tipoDB === 'postgres'
  ? require('./db-postgres')
  : require('./db-sqlite');

// PostgreSQL debe completar sus migraciones antes de aceptar consultas.
const inicializacion = tipoDB === 'postgres'
  ? adaptador.migrar()
  : Promise.resolve();

function ejecutar(nombre) {
  return (...argumentos) =>
    inicializacion.then(() => adaptador[nombre](...argumentos));
}

module.exports = {
  preparar: () => inicializacion,
  listar: ejecutar('listar'),
  obtener: ejecutar('obtener'),
  listarCategorias: ejecutar('listarCategorias'),
  obtenerCategoria: ejecutar('obtenerCategoria'),
  insertarProducto: ejecutar('insertarProducto'),
  actualizarProducto: ejecutar('actualizarProducto'),
  actualizarStock: ejecutar('actualizarStock'),
  desactivarProducto: ejecutar('desactivarProducto'),
  insertarMovimiento: ejecutar('insertarMovimiento'),
  listarMovimientos: ejecutar('listarMovimientos'),

  transaccion: operacion =>
    inicializacion.then(() => adaptador.transaccion(operacion)),

  cerrar: () =>
    inicializacion.then(() => adaptador.cerrar())
};

