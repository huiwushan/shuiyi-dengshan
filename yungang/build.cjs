'use strict';
const fs = require('node:fs');
process.chdir(__dirname);
const read = file => fs.readFileSync('src/' + file, 'utf8');
const html=read('index.html');
if (process.argv.includes('--check')) {
  if (fs.readFileSync('index.html', 'utf8') !== html) throw Error('Run node build.cjs first');
  console.log('OK: index.html matches src/');
} else {
  fs.writeFileSync('index.html', html);
  console.log('Built index.html');
}
