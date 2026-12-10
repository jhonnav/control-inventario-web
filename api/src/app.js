
'use strict';

// Capa HTTP: define las rutas y delega las reglas en el servicio.
const express = require('express');
const cors = require('cors');
const { corsOrigenes } = require('./config');
const servicio = require('./servicio');

const app = express();

app.use(cors({ origin: corsOrigenes }));
app.use(express.json({ limit: '10kb' }));

// Ruta de salud.
app.get('/api/salud', (req, res) => {
  res.status(200).json({
    estado: 'ok',
    mensaje: 'API de StockPilot funcionando correctamente'
  });
});

// Categorías.
app.get('/api/categorias', async (req, res) => {
  res.json(await servicio.listarCategorias());
});

// Productos.
app.get('/api/productos', async (req, res) => {
  res.json(await servicio.listarProductos());
});

app.get('/api/productos/:codigo', async (req, res) => {
  res.json(await servicio.obtenerProducto(req.params.codigo));
});

app.post('/api/productos', async (req, res) => {
  res.status(201).json(await servicio.crearProducto(req.body));
});

app.put('/api/productos/:codigo', async (req, res) => {
  res.json(await servicio.editarProducto(req.params.codigo, req.body));
});

app.delete('/api/productos/:codigo', async (req, res) => {
  await servicio.darDeBaja(req.params.codigo);
  res.status(204).end();
});

// Movimientos.
app.get('/api/productos/:codigo/movimientos', async (req, res) => {
  res.json(await servicio.listarMovimientos(req.params.codigo));
});

app.post('/api/productos/:codigo/movimientos', async (req, res) => {
  res.status(201).json(
    await servicio.registrarMovimiento(req.params.codigo, req.body)
  );
});

// Ruta inexistente.
app.use((req, res) => {
  res.status(404).json({ errores: ['Ruta no encontrada.'] });
});

// Manejo centralizado de errores.
app.use((error, req, res, next) => {
  if (error instanceof servicio.ErrorNegocio) {
    return res.status(error.estado).json({
      errores: error.errores
    });
  }

  if (error.status >= 400 && error.status < 500) {
    return res.status(error.status).json({
      errores: ['La solicitud no tiene un formato JSON válido.']
    });
  }

  console.error(error);

  return res.status(500).json({
    errores: ['Error interno del servidor.']
  });
});

module.exports = app;

