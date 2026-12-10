
'use strict';

// Pruebas de integración con SQLite en memoria.
process.env.DB_TIPO = 'sqlite';
process.env.DB_ARCHIVO = ':memory:';

const { test, before, after } = require('node:test');
const assert = require('node:assert/strict');
const app = require('../src/app');
const db = require('../src/db');

let servidor;
let url;

// Iniciar la API en un puerto disponible.
before(async () => {
  await new Promise((resolver, rechazar) => {
    servidor = app.listen(0, '127.0.0.1', error => {
      if (error) rechazar(error);
      else resolver();
    });
  });

  url = `http://127.0.0.1:${servidor.address().port}/api/productos`;
});

// Cerrar el servidor y la base de datos.
after(async () => {
  await new Promise((resolver, rechazar) => {
    servidor.close(error =>
      error ? rechazar(error) : resolver()
    );
  });

  await db.cerrar();
});

const producto = {
  codigo: 'P001',
  nombre: 'Teclado',
  categoria: 'Electrónica',
  cantidad: 10,
  precio: 15.50
};

const { cantidad, ...edicion } = producto;

// Enviar solicitudes HTTP.
const enviar = (metodo, ruta, datos) => fetch(url + ruta, {
  method: metodo,
  headers: { 'Content-Type': 'application/json' },
  body: JSON.stringify(datos)
});

test('GET devuelve una lista vacía', async () => {
  const respuesta = await fetch(url);

  assert.equal(respuesta.status, 200);
  assert.deepEqual(await respuesta.json(), []);
});

test('POST registra un producto válido', async () => {
  const respuesta = await enviar('POST', '', producto);

  assert.equal(respuesta.status, 201);

  const datos = await respuesta.json();
  assert.equal(datos.codigo, 'P001');
  assert.equal(datos.nombre, 'Teclado');
});

test('POST rechaza datos inválidos', async () => {
  const respuesta = await enviar('POST', '', {
    codigo: '',
    nombre: '',
    categoria: 'No válida',
    cantidad: -5,
    precio: -10
  });

  assert.equal(respuesta.status, 400);

  const datos = await respuesta.json();
  assert.ok(datos.errores.length > 0);
});

test('POST rechaza un código duplicado', async () => {
  const respuesta = await enviar('POST', '', producto);

  assert.equal(respuesta.status, 409);
});

test('GET devuelve los productos registrados', async () => {
  const respuesta = await fetch(url);

  assert.equal(respuesta.status, 200);

  const productos = await respuesta.json();

  assert.equal(productos.length, 1);
  assert.equal(productos[0].codigo, 'P001');
});

test('PUT actualiza un producto', async () => {
  const respuesta = await enviar('PUT', '/P001', {
    ...edicion,
    precio: 18.50
  });

  assert.equal(respuesta.status, 200);

  const actualizado = await respuesta.json();

  assert.equal(actualizado.cantidad, 10);
  assert.equal(actualizado.precio, 18.50);
});

test('PUT devuelve 404 si no existe', async () => {
  const respuesta = await enviar('PUT', '/NOEXISTE', edicion);

  assert.equal(respuesta.status, 404);
});

test('GET consulta un producto por su código', async () => {
  const respuesta = await fetch(`${url}/P001`);

  assert.equal(respuesta.status, 200);
  assert.equal((await respuesta.json()).codigo, 'P001');
});

test('DELETE rechaza un producto con stock', async () => {
  const respuesta = await fetch(`${url}/P001`, {
    method: 'DELETE'
  });

  assert.equal(respuesta.status, 409);
});

test('POST de movimiento descuenta el stock', async () => {
  const respuesta = await enviar('POST', '/P001/movimientos', {
    tipo: 'SALIDA',
    cantidad: 10,
    motivo: 'Entrega'
  });

  assert.equal(respuesta.status, 201);
  assert.equal((await respuesta.json()).cantidad, 0);
});

test('POST rechaza JSON mal formado', async () => {
  const respuesta = await fetch(url, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: '{mal'
  });

  assert.equal(respuesta.status, 400);
});

test('DELETE elimina un producto', async () => {
  const respuesta = await fetch(`${url}/P001`, {
    method: 'DELETE'
  });

  assert.equal(respuesta.status, 204);
});

test('DELETE devuelve 404 si no existe', async () => {
  const respuesta = await fetch(`${url}/P001`, {
    method: 'DELETE'
  });

  assert.equal(respuesta.status, 404);
});
