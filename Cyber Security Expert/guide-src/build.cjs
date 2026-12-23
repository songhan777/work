const fs = require('node:fs'), path = require('node:path'), vm = require('node:vm');
const read = file => fs.readFileSync(path.join(__dirname,file),'utf8').replace(/^\uFEFF/,'');
const write = (file,s) => fs.writeFileSync(path.join(__dirname,'..',file),s);
const data = ['practice.js','examples.js','plans.js','content.js','figures.js','reliability-rules.js','security-reliability.js','stability-cases.js','stability.js','validation.js','render.js'].map(read).join('\n');
vm.runInNewContext(data, {read,write,console,sha256:text=>require('node:crypto').createHash('sha256').update(text).digest('hex')},{filename:'guide.bundle'});

