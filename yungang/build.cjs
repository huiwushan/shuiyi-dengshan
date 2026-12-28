'use strict';
const fs = require('node:fs');
process.chdir(__dirname);
const read = file => fs.readFileSync('src/' + file, 'utf8');
const localTracks = ['summit','yang','thanos'].filter(name => fs.existsSync(name + '.mp3'));
if (!localTracks.includes('summit')) throw Error('Missing summit.mp3');
let html = read('index.html')
  .replace(/<link rel="stylesheet" href="([\w.-]+\.css)">/g, (_, file) => '<style>' + read(file) + '</style>')
  .replace(/<script src="([\w.-]+\.js)"><\/script>/g, (_, file) => {
    const code = read(file).replaceAll('../reward.mp4', 'reward.mp4').replace("const audioRoot='../';","const audioRoot='';");
    const ready = code.replace("const localTracks=['summit'];","const localTracks="+JSON.stringify(localTracks)+";");
    new Function(ready);
    return '<script>\n' + ready + '\n</script>';
  });
for (const file of ['cover.webp', 'voice.mp3', 'peaks.webp','city.webp','forest.webp', 'objects.webp']) {
  if (!html.includes(file)) throw Error('Missing reference to ' + file);
  const mime = file.endsWith('.mp3') ? 'audio/mpeg' : 'image/webp';
  html = html.replaceAll(file, 'data:' + mime + ';base64,' + fs.readFileSync('src/' + file, 'base64'));
}
if (!fs.existsSync('reward.mp4') || !html.includes("'reward.mp4'")) throw Error('Check reward.mp4');
if (/<script src=|<link rel="stylesheet"/.test(html)) throw Error('Unbundled script or CSS');
if (process.argv.includes('--check')) {
  if (fs.readFileSync('index.html', 'utf8') !== html) throw Error('Run node build.cjs first');
  console.log('OK: index.html matches src/');
} else {
  fs.writeFileSync('index.html', html);
  console.log('Built index.html');
}
