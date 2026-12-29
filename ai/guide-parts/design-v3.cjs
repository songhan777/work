const {chromium}=require('playwright'),path=require('path'),fs=require('fs'),{pathToFileURL}=require('url')
const folder=path.resolve('guide-parts/.qa-v3')
const round=process.argv[2]||'r1'
const sizes=[[1920,1080],[1440,900],[1366,768],[1024,768],[768,1024],[390,844],[375,812]]
const url=pathToFileURL(path.join(folder,'preview.html')).href
const outputs=[]
;(async()=>{
 const b=await chromium.launch({channel:'chrome',headless:true})
 try{
 const p=await b.newPage({viewport:{width:1440,height:900},offline:true,reducedMotion:'reduce'})
 p.on('pageerror',e=>console.log('PAGEERROR',e.message));p.on('console',m=>m.type()==='error'&&console.log(m.text()))
 p.setDefaultTimeout(3500)
 await p.goto(url)
 const shot=async(name)=>{await p.waitForTimeout(95);await p.screenshot({path:path.resolve(folder,round+'-'+name+'.png')})}
 const align=async (s,center=false)=>{await p.locator(s).first().evaluate((e,c)=>e.scrollIntoView({block:c?'center':'start',behavior:'instant'}),center);await p.waitForTimeout(75)}
 if(round==='r1'){
 await p.evaluate(()=>document.documentElement.setAttribute('data-theme','dark'));await shot('alpha')
 await p.evaluate(()=>document.documentElement.setAttribute('data-theme','light'));await shot('beta')
 const gamma=await p.addStyleTag({content:'.hero{background:#f4f6fa!important}.hero:before,.hero:after{display:none}.hero .hero-grid{min-height:0;padding:34px 0;justify-content:space-between;gap:30px;align-items:stretch}.hero-copy{padding:46px 36px;width:57%;background:var(--surface);border-radius:21px;box-shadow:var(--shallow);border:1px solid var(--line)}.hero h1{font-size:46px}.hero-copy p{font-size:16px}.visual{position:relative;right:0;width:43%;background:#e3edff;border-radius:20px;padding:20px}.studio img{transform:scale(.96)}.hero h1 em svg{display:none}.meta{margin:14px 0 0}.soft-floor{opacity:.6}.layout>article{background:white;padding:25px;border-radius:22px}.layout{margin-top:8px}.construction{opacity:.3}body{background:#f4f6fa}'})
 await shot('gamma');await gamma.evaluate(e=>e.remove())
 }
 for (const [width,height] of sizes) {
  await p.setViewportSize({width,height})
  await p.evaluate(()=>{document.documentElement.dataset.theme='light';window.scrollTo({top:0,behavior:'instant'})})
  await shot('cover'+width)
  const check=await p.evaluate(()=>{const rect=s=>{const r=document.querySelector(s).getBoundingClientRect();return [r.x,r.y,r.right,r.bottom].map(Math.round)}
   return {w:innerWidth,full:document.body.scrollWidth,hero:rect('.hero'),h:rect('h1'),img:rect('.visual img'),over:[...document.querySelectorAll('body *:not(svg *)')].filter(e=>e.clientWidth>0&&e.scrollWidth>e.clientWidth+3&&!['TR','THEAD','LI','SPAN'].includes(e.tagName)&&!['wrap hero-grid','studio'].includes(e.className)).map(x=>[x.nodeName,x.className,x.scrollWidth-x.clientWidth]).slice(0,20)}})
  outputs.push(check)
  if(round!=='r1'||(width===390||width===1440)){
   for(const [key,sel] of Object.entries({opening:'#ch1',chart:'.radar',flow:'.flow',calc:'.calc',daily:'.timeline',atlas:'.atlas',plan:'#ch10',read:'#ch2',code:'#ch3 .code-wrap:last-of-type~p',prompt:'#ch3 .prompt'})){
    if(key==='code'&&!(await p.locator(sel).count()))continue
    if(round==='r1'&&!['opening','read'].includes(key))continue
    await align(sel);await shot(key+width)
   }
   await p.evaluate(()=>window.scrollTo({top:0,behavior:'instant'}))
   await p.evaluate(()=>document.querySelector('.personal').click());await shot('study'+width);await p.keyboard.press('Escape')
   await p.evaluate(()=>document.querySelector('#nav-fast').click());await shot('fast'+width)
   await p.evaluate(()=>document.querySelector('#nav-bench').click());await shot('desk'+width)
   await p.evaluate(()=>{document.documentElement.setAttribute('data-theme','dark');document.querySelector('#nav-study').click();window.scrollTo({top:0,behavior:'instant'})})
   await shot('dark'+width)
   if(round==='r3'){
    for(const [key,sel] of Object.entries({dopen:'#ch1',dgraph:'.atlas',dplan:'#ch10'})){await align(sel);await shot(key+width)}
    await p.evaluate(()=>document.querySelector('.settings').click());await shot('setting'+width);await p.keyboard.press('Escape')
    await p.evaluate(()=>document.querySelector('#nav-fast').click());await shot('dfast'+width)
    await p.evaluate(()=>document.querySelector('#nav-bench').click());await shot('ddesk'+width)
    await p.evaluate(()=>document.querySelector('#nav-study').click())
   }
  }
 }
 console.log(JSON.stringify(outputs))
 }finally{await b.close()}
})()
