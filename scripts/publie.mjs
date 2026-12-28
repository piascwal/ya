// Recopie la page construite à la racine du dépôt, là où GitHub Pages la sert.
import { copyFileSync, readFileSync, writeFileSync } from 'node:fs';

const { version } = JSON.parse(readFileSync('package.json', 'utf8'));
const infos = `${JSON.stringify({ version })}\n`;
copyFileSync('dist/index.html', 'index.html');
writeFileSync('dist/version.json', infos);
writeFileSync('version.json', infos);
console.log(`YA ${version} publié dans index.html`);
