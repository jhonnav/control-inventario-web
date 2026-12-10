'use strict';

const app = require('./app');
const db = require('./db');
const { host, puerto } = require('./config');

async function iniciarServidor() {
  try {
    // Esperar a que finalicen las migraciones de la base de datos.
    await db.preparar();

    const servidor = app.listen(puerto, host, () => {
      console.log(
        `API disponible en http://${host}:${puerto}/api/productos`
      );
    });

    servidor.on('error', error => {
      console.error('Error al iniciar el servidor:', error);
      process.exitCode = 1;
    });
  } catch (error) {
    console.error('No se pudo inicializar la API:', error);
    await db.cerrar().catch(() => { });
    process.exitCode = 1;
  }
}

iniciarServidor();
