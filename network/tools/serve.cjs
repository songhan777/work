// Local preview only. Never serve keys, examples or arbitrary workspace files.
const http = require('node:http');
const fs = require('node:fs');
const path = require('node:path');
const base = path.resolve(__dirname, '..');
const files = new Set(['index.html','NetLab.html','lab.js','lab.css','styles.css','app.js','reference.js','icons.js','art.js','practice.js','lessons.js']);
const mime = {'.html':'text/html','.js':'text/javascript','.css':'text/css'};
const server=http.createServer((req,res)=>{
  const name=req.url.split('?')[0].slice(1)||'index.html';
  if(!files.has(name)||!fs.existsSync(path.join(base,name))){res.writeHead(404).end();return}
  res.writeHead(200,{'Content-Type':mime[path.extname(name)]+'; charset=utf-8','Cache-Control':'no-store'});
  fs.createReadStream(path.join(base,name)).pipe(res);
});
server.listen(Number(process.argv[2]||4173),'127.0.0.1',()=>console.log('http://127.0.0.1:'+server.address().port+'/'));
