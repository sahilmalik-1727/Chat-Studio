/* Bundle all local assets, styles and code into a single portable HTML file. */
const fs = require('node:fs'), path = require('node:path');
require('./embed.cjs');
const root = path.resolve(__dirname,'..');
const read = file => fs.readFileSync(path.join(root,file.split('?')[0]),'utf8');
const mark = 'data:image/svg+xml;base64,'+Buffer.from(read('assets/mark.svg')).toString('base64');
const scripts=[];
const html=read('index.html').replaceAll('assets/mark.svg',mark)
  .replace(/<link rel="stylesheet" href="([^"]+)"(.*?)>/g,(_,file,extra)=>'<style'+extra+'>\n'+read(file)+'\n</style>')
  .replace(/<script defer src="([^"]+)"><\/script>/g,(_,file)=>{
    scripts.push('<script>\n'+read(file)+'\n</script>');
    return '';
  })
  .replace('</body>',()=>'\n'+scripts.join('\n')+'\n</body>')
  .replace('</html>',()=>'\n<!--\n'+read('assets/lucide-license.txt')+'\n-->\n</html>');
fs.writeFileSync(path.join(root,'Chat-Studio.html'),html);
