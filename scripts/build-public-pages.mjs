import { readFile, writeFile } from 'node:fs/promises';
import { PUBLIC_META, PRIVATE_META, SITE_URL } from '../client/src/public-meta.js';

const directory = new URL('../client/dist/', import.meta.url);
const template = await readFile(new URL('index.html', directory), 'utf8');
const escape = s => s.replaceAll('&', '&amp;').replaceAll('<', '&lt;').replaceAll('"', '&quot;');

function documentFor(path, meta) {
  const title = '<title>' + escape(meta.title) + '</title>';
  const head = '<meta name="description" content="' + escape(meta.description) + '">' +
    '<meta name="robots" content="' + (meta.index ? 'index, follow' : 'noindex, nofollow') + '">' +
    (meta.index ? '<link rel="canonical" href="' + SITE_URL + path + '">' : '');
  return template.replace(/<title>.*?<\/title>/, title + head);
}

for (const [path, meta] of Object.entries(PUBLIC_META)) {
  const name = path === '/' ? 'index.html' : path.slice(1).replaceAll('/', '-') + '.html';
  await writeFile(new URL(name, directory), documentFor(path, meta));
}
await writeFile(new URL('app-shell.html', directory), documentFor('', PRIVATE_META));
