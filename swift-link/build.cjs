'use strict';
// Build the two V3.2 pages from this directory. Do not import any
// gameplay from the independently evolving main game.
const fs = require('node:fs');
const path = require('node:path');
const assert = require('node:assert/strict');
const offline = process.argv.includes('--offline');
const check = process.argv.includes('--check');
const root = __dirname;
const out = offline ? path.join(root, 'offline') : root;
const read = name => fs.readFileSync(path.join(root, 'src', name), 'utf8').replace(/\r\n/g, '\n');
const media = (name, mime) => {
  const data = fs.readFileSync(path.join(root, name), 'base64');
  return 'data:' + mime + ';base64,' + data;
};

function pack(name) {
  let html = read(name).replace(/<!-- bundle -->\n([\s\S]*?)\n<!-- \/bundle -->/g, (_, tags) => {
    const js = tags.split('\n').map(tag => {
      const match = /^<script src="([\w-]+\.js)"><\/script>$/.exec(tag);
      assert(match, 'Unexpected script in ' + name);
      return read(match[1]);
    }).join('\n');
    new Function(js);
    assert(!/<\/script/i.test(js));
    return '<script>\n' + js + '\n</script>';
  });
  if (name === 'index.html') {
    html = html.replaceAll('cover.webp', () => media('src/cover.webp', 'image/webp'));
    for (const img of ['peaks', 'objects', 'city', 'forest']) {
      const file = 'src/' + img + '.webp';
      html = html.replaceAll('../../' + file, () => media('../' + file, 'image/webp'));
    }
    // The GitHub Pages build reuses the repository's audio. A local
    // portable build can be played from just the two HTML files.
    for (const track of ['yang21', 'summit21', 'zhuxian', 'src/lobby']) {
      const file = '../' + track + '.mp3';
      assert(fs.existsSync(path.join(root, file)), 'Missing ' + file);
      assert(html.includes('../' + file), 'Missing audio reference ' + file);
      html = html.replaceAll('../' + file, () => offline ? media(file, 'audio/mpeg') : file);
    }
  }
  assert(!html.includes('<!-- bundle -->'));
  return html;
}

if (!check) fs.mkdirSync(out, {recursive: true});
for (const name of ['index.html', 'compare.html']) {
  const page = pack(name);
  const file = path.join(out, name);
  if (check) assert(fs.readFileSync(file, 'utf8') === page, 'Rebuild ' + file);
  else fs.writeFileSync(file, page);
  console.log(check ? 'Verified' : 'Built', name, Buffer.byteLength(page), 'bytes');
}
