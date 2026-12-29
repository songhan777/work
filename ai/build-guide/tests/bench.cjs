/* A short rendering sample, not a synthetic device rating. */
const { chromium }=require('playwright'),{pathToFileURL}=require('node:url'),path=require('node:path'),fs=require('node:fs'),assert=require('node:assert/strict');
(async()=>{
 const b=await chromium.launch({channel:'chrome',headless:true});
 try{
 const p=await b.newPage({viewport:{width:1440,height:930},reducedMotion:'no-preference'});
 await p.context().setOffline(true);
 const errors=[];p.on('pageerror',e=>errors.push(e.message));
 const file=path.resolve('FDE/fde-production-guide.html');
 await p.goto(pathToFileURL(file).href);
 await p.waitForTimeout(1650);
 const inspect=()=>p.evaluate(async()=>{
   const notches=[];
   await new Promise(resolve=>{const tick=t=>{notches.push(t);if(t-notches[0]>3800)resolve();else requestAnimationFrame(tick)};requestAnimationFrame(tick)});
   const diff=notches.slice(1).map((t,i)=>t-notches[i]).sort((a,b)=>a-b);
   return {samples:diff.length,meanHz:+(1000*diff.length/(notches.at(-1)-notches[0])).toFixed(1),medianMs:+diff[Math.floor(diff.length/2)].toFixed(1),p95Ms:+diff[Math.ceil(diff.length*.95)-1].toFixed(1),over50ms:diff.filter(t=>t>50).length}
 });
 const s=await p.evaluate(()=>{
   const n=performance.getEntriesByType('navigation')[0],search=document.querySelector('#q');
   return {domReadyMs:Math.round(n.domContentLoadedEventEnd),loadMs:Math.round(n.loadEventEnd),startMotion:window.fdeMotion(),paintMs:Math.round(performance.getEntriesByName('first-contentful-paint')[0]?.startTime||0)}
 });
 const hero=await inspect();
 await p.locator('#anim31').click();
 const paused=await inspect();
 const extra=await p.evaluate(()=>{
   const start=performance.now();openSearch();
   document.querySelector('#q').value='数据';results();const indexed=performance.now();
   document.querySelector('#q').value='引用';results();const end=performance.now();
   return {searchFirstMs:+(indexed-start).toFixed(1),searchAgainMs:+(end-indexed).toFixed(1)}
 });
 await p.keyboard.press('Escape');
 const count=await p.evaluate(async()=>{
   const count=()=>[document.querySelectorAll('*').length,document.querySelectorAll('dialog').length,document.querySelectorAll('svg.flow').length];
   let a;
   for(let i=0;i<11;i++){
     window.openFdeLab('rag');document.getElementById('fde-lab31').close();
     window.openFdeCode('backend/api.py');document.getElementById('fdeCode').close();
     document.querySelector('.magnify').click();document.getElementById('zoom').close();
     await new Promise(resolve=>setTimeout(resolve,100));if(i===0)a=count()
   }
   return {nodesAfterOne:a,nodesAfterEleven:count()}
 });
 assert.deepEqual(errors,[]);
 const result={browser:b.version(),bytes:fs.statSync(file).size,...s,hero,paused,...extra,...count};
 console.log(result);fs.writeFileSync('build-guide/bench.json',JSON.stringify(result,null,2)+'\n')
 }finally{await b.close()}
})().catch(e=>{console.error(e);process.exitCode=1});
