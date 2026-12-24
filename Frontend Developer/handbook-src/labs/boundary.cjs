const {registry,output}=require('./assemble.cjs')
const {labs,trace}=registry()
const {chromium}=require('playwright')
const fs=require('node:fs'),{pathToFileURL}=require('node:url'),assert=require('node:assert/strict')
let valid=0,bad=0,inputs=0
for(const d of labs){
 for(let i=0;i<d.fields.length;i++){
  inputs++
  for(const test of ['',' ', '0', '-1', '0.1','1','2','1 1','<em>甲','😀','9'.repeat(300),'NaN']){
   const v=[...d.defaults]
   v[i]=test
   try {
    const a=trace(d,v)
    if(a.some(f=>f.html.includes('<em>甲')||f.html.includes('NaN"')||f.html.includes('undefined"')))throw Error('HTML leak')
    valid++
   } catch(e){
    if(e.name!=='Error'||/越界 |HTML leak|steps|^Cannot|[a-z] is not/.test(e.message))throw Error(d.id+' '+v.join(',')+' '+e.message)
    bad++
   }
  }
 }
}
console.log('输入校验',inputs,'字段，允许',valid,'拒绝',bad)
;(async()=>{
 const br=await chromium.launch({channel:'chrome',headless:true})
 try{
 const p=await br.newPage({viewport:{width:1366,height:768}})
 const errors=[]
 p.on('pageerror',e=>errors.push(e.message))
 await p.goto(pathToFileURL(output('前端算法技术手册.html')).href+'#lab/graph')
 const issues=await p.evaluate(({ids})=>{
   const errors=[], clipped=new Map(),jump=[],flat=[],empties=[]
   const q=id=>document.querySelector('#ar'+id)
   const set=i=>{q('Seek').value=i;q('Seek').dispatchEvent(new Event('input'))}
   for(const id of ids){
     history.replaceState(null,'','#lab/'+id)
     dispatchEvent(new HashChangeEvent('hashchange'))
     let count=0
     for(let round=0;round<2;round++){
       if(round)q('Alt').click()
       const steps=Number(q('Seek').max)
       let min=Infinity,max=-Infinity
       const code=new Set()
       if(steps<1)empties.push(id)
       q('Play').click()
       if(q('State').textContent!=='播放中')errors.push('start '+id)
       q('Play').click()
       for(const i of [...new Set([0,1,Math.floor(steps/2),steps-1,steps])]){
         set(i)
         const height=q('Next').getBoundingClientRect().top
         min=Math.min(min,height);max=Math.max(max,height)
         code.add(q('LineNo').textContent)
         const svg=q('Visual').querySelector('svg')
         if(svg){
           const box=svg.viewBox.baseVal
           for(let t of svg.querySelectorAll('text')){
             const bb=t.getBBox()
             if(!t.parentElement.closest('g')&&(bb.x+bb.width>box.width+4||bb.x< -4||bb.y< -4||bb.y+bb.height>box.height+4))clipped.set(id,[t.textContent,Math.round(bb.x),Math.round(bb.y),box.width,box.height])
           }
         }
         for(const el of q('Visual').querySelectorAll('input,button,script,iframe,object'))errors.push([id,el.tagName])
         count++
       }
       if(code.size<2)flat.push(id)
       if(max-min>40)jump.push(id+' '+Math.round(max-min))
     }
     q('Default').click()
   }
   return {errors,clipped:[...clipped],jump,flat,empties}
 },{ids:labs.map(d=>d.id)})
 console.log(JSON.stringify(issues))
 console.log('browser errors',errors)
 assert.deepEqual(issues.errors,[])
 assert.deepEqual(errors,[])
 }finally{await br.close()}
})().catch(e=>{console.error(e);process.exitCode=1})

