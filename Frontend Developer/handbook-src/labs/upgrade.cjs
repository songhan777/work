const fs=require('node:fs')
const {source,read,registry,output}=require('./assemble.cjs')
function build(base) {
 const name='前端算法技术手册'
 const orig=output(name+'-原交互版.html'),target=output(name+'.html')
 if(!fs.existsSync(orig)){
   const old=base||fs.readFileSync(target,'utf8')
   if(old.includes('id="studio"'))throw Error('无法将升级版作为原始版本')
   fs.writeFileSync(orig,old,{flag:'wx'})
 }
 const input=base||fs.readFileSync(orig,'utf8')
 const {labs,trace}=registry()
 let count=0
 for(const d of labs){
   if(!input.includes('id="s-'+d.sec.replace('.','-')+'"'))throw Error(d.id+' 未匹配章节')
   for(const v of [d.defaults,d.alt])count+=trace(d,v).length
 }
 const js=';(()=>{\n"use strict"\n'+source()+'\n'+read('studio.js')+'\n})()'
 if(/<\/script/i.test(js))throw Error('unsafe script closing tag')
 const page=input
   .replace('</style>',()=>'\n'+read('studio.css')+'\n</style>')
   .replace('<button id="print">','<a id="arBookTop" href="#lab/binary">算法实验室</a><button id="print">')
   .replace('<div class="jumps">','<a id="arHomeEntry" class="ar-enter" href="#lab/binary"><b>算法实验室 · '+labs.length+' 组</b><span>自定义输入、逐步演示与 TypeScript 对照</span><i>→</i></a><div class="jumps">')
   .replace('<b>交互演示</b>','<b>正文简版演示</b>')
   .replace("document.addEventListener('keydown',e=>{","document.addEventListener('keydown',e=>{\n    if (document.body.classList.contains('ar-mode')) return")
   .replace('</body>',()=>read('studio.html')+'\n<script>\n'+js+'\n</script></body>')
 if(!page.includes('id="arHomeEntry"'))throw Error('missing lab entrance')
 fs.writeFileSync(target,page)
 console.log(labs.length,'labs',count,'frames in presets',Buffer.byteLength(page),'bytes')
}
module.exports=build
if(require.main===module)build()

