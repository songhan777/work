const {chromium}=require('playwright'),path=require('path'),fs=require('fs'),assert=require('assert'),{pathToFileURL}=require('url')
const out='guide-parts/.qa-v3/', file=process.argv[2]||out+'preview.html'
;(async()=>{
 const b=await chromium.launch({channel:'chrome',headless:true})
 const errors=[],bad=[],external=[]
 try {
  const p=await b.newPage({viewport:{width:1440,height:900},offline:true,reducedMotion:'reduce'})
  p.on('pageerror',e=>errors.push(e.message))
  p.on('request',r=>{if(/^https?:/.test(r.url()))external.push(r.url().slice(0,50))})
  await p.goto(pathToFileURL(path.resolve(file)).href)
  await p.waitForTimeout(270)
  const shot=async n=>{await p.waitForTimeout(100);await p.screenshot({path:out+'check-'+n+'.png'})}
  await shot('cover')
  console.log(await p.evaluate(()=>({title:document.title,missing:document.body.innerText.includes('undefined'),invalid:[...document.querySelectorAll('path')].filter(e=>!e.getAttribute('d')||e.getAttribute('d')==='undefined').length,chapters:document.querySelectorAll('.chapter').length,art:document.querySelectorAll('.chapter-plate').length,main:document.querySelector('.studio img').naturalWidth})))
  await p.pdf({path:out+'print-check.pdf',format:'A4',preferCSSPageSize:true,printBackground:true})
  const align=async s=>p.locator(s).first().evaluate(e=>e.scrollIntoView({block:'start',behavior:'instant'}))
  for(const [n,s] of Object.entries({lab:'.lab',code:'#ch3 .code-wrap',ch6:'#ch6',ch8:'#ch8',ch9:'#ch9'})){
   await align(s);await shot(n)
  }
  for(const m of ['study','fast','bench']){
   await p.evaluate(m=>document.getElementById('nav-'+m).click(),m)
   for(const w of [320,350,360,375,390,391,414,430,540,640,740,741,768,820,825,826,900,980,981,1000,1024,1111,1250,1280,1366,1440,1600,1920]){
    await p.setViewportSize({width:w,height:820})
    await p.waitForTimeout(38)
    const r=await p.evaluate(m=>{
     let issues=[]
     const rect=(s,e=document)=>e.querySelector(s).getBoundingClientRect()
     const cross=(a,b,sel)=>{if(a.width&&b.width&&a.x<b.right&&a.right>b.x&&a.top<b.bottom&&a.bottom>b.y)issues.push(sel)}
     if(document.documentElement.scrollWidth>innerWidth)issues.push('width '+document.documentElement.scrollWidth)
     cross(rect('.brand'),rect('.mode-tabs'),'logo-mode')
     cross(rect('.actions'),rect('.mode-tabs'),'actions-mode')
     if(m==='study'){
       const desc=document.querySelector('.hero-copy p')
       if(desc.offsetHeight>parseFloat(getComputedStyle(desc).lineHeight)*2.2)issues.push('copy')
       for(const e of document.querySelectorAll('.chapter .ch-head')){
        const r=document.createRange();r.selectNodeContents(e.querySelector('.chapter-kicker'))
        cross(r.getBoundingClientRect(),rect('.utilities',e),e.querySelector('h2').id+'-buttons')
        cross(rect('h2',e),rect('.plate-space',e),e.querySelector('h2').id+'-image')
       }
     }
     return issues
    },m)
    if(r.length)bad.push([w,m,r.slice(0,3)])
    if(w===320||w===741||w===390){
      await p.evaluate(()=>window.scrollTo({top:0,behavior:'instant'}));await shot(m+w)
    }
   }
  }
  console.log('layout:',JSON.stringify(bad),'errors:',errors,'requests:',external)
  assert(!errors.length&&!external.length)
 } finally {await b.close()}
})()
