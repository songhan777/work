// A self-contained distribution. Inline script tags in sample HTML must remain literal.
const fs = require('node:fs');
const path = require('node:path');
const file=name=>path.join(__dirname,'..',name);
const read=name=>fs.readFileSync(file(name),'utf8');
const page=read('index.html')
 .replace(/<link rel="stylesheet" href="([^"]+)">/g, (_,src)=>'<style>\n'+read(src)+'\n</style>')
 .replace(/<script src="([^"]+)"><\/script>/g, (_,src)=>'<script>\n'+read(src).replace(/<\/script/gi,'<\\/script')+'\n</script>');
fs.writeFileSync(file('NetLab.html'),page);
console.log('Built NetLab.html ('+Buffer.byteLength(page)+' bytes)');
