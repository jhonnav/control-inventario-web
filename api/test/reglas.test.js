
'use strict';

// Pruebas de las reglas de negocio con SQLite en memoria.
process.env.DB_ARCHIVO = ':memory:';

const { test } = require('node:test');
const assert = require('node:assert/strict');
process.env.DB_TIPO = 'sqlite';
process.env.DB_ARCHIVO = ':memory:';
const s = require('../src/servicio');

const base = {
  codigo: 'R001',
  nombre: 'Mouse',
  categoria: 'Electrónica',
  cantidad: 10,
  stock_minimo: 4,
  precio: 8.5
};

const falla = async (estado, accion) =>
  assert.rejects(accion(), error => error.estado === estado);

const mover = (tipo, cantidad) =>
  s.registrarMovimiento('R001', {
    tipo,
    cantidad,
    motivo: 'Prueba'
  });

test('crear un producto registra el saldo inicial', async () => {
  const producto = await s.crearProducto(base);

  assert.equal(producto.estado, 'Disponible');

  const movimientos = await s.listarMovimientos('R001');
  assert.equal(movimientos[0].motivo, 'Saldo inicial');
});

test('una salida descuenta stock y activa la alerta', async () => {
  const producto = await mover('SALIDA', 6);

  assert.equal(producto.cantidad, 4);
  assert.equal(producto.estado, 'Stock bajo');
});

test('no permite stock negativo ni altera el historial', async () => {
  await falla(409, () => mover('SALIDA', 5));

  const producto = await s.obtenerProducto('R001');
  const movimientos = await s.listarMovimientos('R001');

  assert.equal(producto.cantidad, 4);
  assert.equal(movimientos.length, 2);
});

test('no permite superar el stock máximo', async () => {
  await falla(409, () => mover('ENTRADA', 999999));
});

test('rechaza tipos de dato inválidos', async () => {
  await falla(400, () => s.crearProducto({
    ...base,
    codigo: {}
  }));

  await falla(400, () => s.crearProducto({
    ...base,
    codigo: 'R002',
    nombre: ['x']
  }));

  await falla(400, () => s.crearProducto({
    ...base,
    codigo: 'R002',
    cantidad: true
  }));

  await falla(400, () => s.crearProducto(null));
});

test('rechaza movimientos inválidos', async () => {
  for (const cantidad of [0, -1, 1.5, '']) {
    await falla(400, () => mover('ENTRADA', cantidad));
  }

  await falla(400, () => mover('AJUSTE', 1));
});

test('rechaza una categoría inexistente y un código duplicado', async () => {
  await falla(400, () => s.crearProducto({
    ...base,
    codigo: 'R002',
    categoria: 'X'
  }));

  await falla(409, () => s.crearProducto(base));
});

test('editar no permite cambiar la cantidad', async () => {
  await falla(400, () => s.editarProducto('R001', base));

  const { cantidad, ...sinCantidad } = base;

  const actualizado = await s.editarProducto('R001', {
    ...sinCantidad,
    nombre: 'Mouse USB'
  });

  assert.equal(actualizado.cantidad, 4);
});

test('solo da de baja un producto sin stock', async () => {
  await falla(409, () => s.darDeBaja('R001'));

  const agotado = await mover('SALIDA', 4);
  assert.equal(agotado.estado, 'Agotado');

  await s.darDeBaja('R001');

  await falla(404, () => s.obtenerProducto('R001'));
  await falla(409, () => s.crearProducto(base));
});
