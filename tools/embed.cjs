// Developer utility. Run with Node.js after replacing a bundled image or screen.css.
const fs = require('node:fs');
const path = require('node:path');
const root = path.resolve(__dirname, '..');
const read = file => fs.readFileSync(path.join(root, file));
const assets = {};
for (const name of ['black', 'cream', 'coast', 'avatar0', 'avatar1']) {
  const png = name === 'cream' || name === 'black';
  const bytes = read('assets/' + name + (png ? '.png' : '.jpg'));
  assets[name] = 'data:image/' + (png ? 'png' : 'jpeg') + ';base64,' + bytes.toString('base64');
}
const css = ['screen','conversations','attachments','home'].map(name => read('css/'+name+'.css').toString('utf8')).join('\n');
fs.writeFileSync(path.join(root, 'assets', 'embedded.js'),
  '// Local raster assets and CSS for offline PNG export.\n' +
  'window.offlineScreenCSS = ' + JSON.stringify(css) + ';\n' +
  'window.ChatImages = ' + JSON.stringify(assets) + ';\n');
