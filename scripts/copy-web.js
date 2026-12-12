// Copies the web app (index.html, js/, icons) into www/, which Capacitor packs into the Android app.
const fs = require('fs'), path = require('path');
const root = path.join(__dirname, '..'), out = path.join(root, 'www');
fs.rmSync(out, { recursive: true, force: true });
fs.mkdirSync(out);
for (const f of ['index.html', 'manifest.json', 'icon.svg', 'icon-192.png', 'icon-512.png', 'js'])
  fs.cpSync(path.join(root, f), path.join(out, f), { recursive: true });
console.log('Web app copied to www/');
