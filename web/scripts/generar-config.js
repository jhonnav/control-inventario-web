
'use strict';

const fs = require('node:fs');
const path = require('node:path');

const apiUrl = process.env.API_URL;

if (!apiUrl) {
  throw new Error('Falta configurar la variable API_URL.');
}

let url;

try {
  url = new URL(apiUrl);
} catch {
  throw new Error('API_URL no contiene una URL válida.');
}

if (url.protocol !== 'https:' || !url.pathname.replace(/\/+$/, '').endsWith('/api')) {
  throw new Error('API_URL debe utilizar HTTPS y terminar en /api.');
}

const contenido = `// Configuración generada para producción.
window.APP_CONFIG = {
  apiUrl: ${JSON.stringify(apiUrl.replace(/\/+$/, ''))}
};
`;

const destino = path.join(__dirname, '..', 'public', 'config.js');

fs.writeFileSync(destino, contenido, 'utf8');

console.log('Configuración del frontend generada correctamente.');
