'use strict';
const fs = require('node:fs');
process.chdir(__dirname);
const read = file => fs.readFileSync('src/' + file, 'utf8');
let html = read('index.html')
  .replace('<link rel="stylesheet" href="style.css">', () => '<style>' + read('style.css') + '</style>')
  .replace(/<script src="([\w.-]+\.js)"><\/script>/g, (_, file) => {
    const code = read(file).replaceAll('../reward.mp4', 'reward.mp4').replace("const audioRoot='../';","const audioRoot='';");
    new Function(code);
    return '<script>\n' + code + '\n</script>';
  });
for (const file of ['cover.webp', 'voice.mp3','lobby.mp3', 'peaks.webp','city.webp','forest.webp', 'objects.webp']) {
  if (!html.includes(file)) throw Error('Missing reference to ' + file);
  const mime = file.endsWith('.mp3') ? 'audio/mpeg' : 'image/webp';
  html = html.replaceAll(file, 'data:' + mime + ';base64,' + fs.readFileSync('src/' + file, 'base64'));
}
if (!fs.existsSync('reward.mp4') || !html.includes("'reward.mp4'")) throw Error('Check reward.mp4');
for(const clip of ['yang21','summit21','zhuxian'])if(!fs.existsSync(clip+'.mp3'))throw Error('Missing '+clip);
if (process.argv.includes('--check')) {
  if (fs.readFileSync('index.html', 'utf8') !== html) throw Error('Run node build.cjs first');
  console.log('OK: index.html matches src/');
} else {
  fs.writeFileSync('index.html', html);
  console.log('Built index.html');
}
