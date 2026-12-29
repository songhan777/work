const {chromium}=require('playwright'),path=require('path'),{pathToFileURL}=require('url'),assert=require('node:assert/strict'),fs=require('fs');
(async()=>{const b=await chromium.launch({channel:'chrome',headless:true});
try{const p=await b.newPage({viewport:{width:1420,height:880},acceptDownloads:true});
p.setDefaultTimeout(15000);
const seen=[];
p.on('pageerror',e=>{console.log(e);seen.push(e.message)});
p.on('console',m=>{if(['error','warning'].includes(m.type()))console.log('console',m.text())});
await p.context().setOffline(true);
await p.goto(pathToFileURL(path.resolve('FDE/fde-production-guide.html')).toString());
const player=p.locator('#zoom');
const mute=async()=>p.evaluate(()=>{document.querySelector('#zoom .dg-play[aria-label="暂停"]')?.click()});
const frame=i=>p.locator('figure.schematic').nth(i);
const click=async i=>{await frame(i).locator('.dg-open').click();await mute()};
console.log('opens',await p.locator('.dg-open').count());
const dimensions=[[320,600],[360,740],[390,844],[600,360],[621,675],[769,900],[820,980],[960,700],[1152,768],[2560,1440]];
const issues=[];
for(const [w,h] of dimensions){
 await p.setViewportSize({width:w,height:h});
 const warnings=await p.evaluate(async()=>{
 let out=[];
 const $=s=>document.querySelector(s), $$=s=>Array.from(document.querySelectorAll(s));
 const check=(flag,m)=>{if(!flag)out.push(m)};
 for(const el of $$('figure.schematic .figtop,.dg-actions,figure.schematic .figtop button'))check(el.clientWidth+2>=el.scrollWidth,[el.className,'from',el.clientWidth,'to',el.scrollWidth]);
 let k=0;
 for(const i of [0,3,6,8,20,22,23,35]){
  const fig=$$('figure.schematic')[i];fig.querySelector('.magnify').click();
  const el=$('#zoom'),stage=$('#plane'),sc=$('.dg-progress');
  const tick=()=>new Promise(res=>requestAnimationFrame(res));
  await tick();
  for(const v of [1,2,5,Number(sc.max)]){
   sc.value=v;sc.dispatchEvent(new Event('input'));
   const x=el.scrollWidth-el.clientWidth;
   check(x<=1,[i,'modal',x]);
   for(const n of $$('.dg-board,.dg-control,.dg-foot,.dg-locator,.dg-links,.dg-explain,.dg-legend,.modalbar'))check(n.clientWidth+2>=n.scrollWidth,[i,n.className,n.clientWidth,n.scrollWidth]);
   check(document.documentElement.scrollWidth<=innerWidth,'horizontal');
  }
  $('#fit').click();await tick();check(stage.scrollWidth-stage.clientWidth<=1,[i,'fit width',stage.scrollWidth-stage.clientWidth]);check(stage.scrollHeight-stage.clientHeight<=1,[i,'fit height',stage.scrollHeight-stage.clientHeight]);
  const end=new Promise(res=>el.addEventListener('close',res,{once:true}));el.close();await end;
 }
 return out;
 });issues.push([w,warnings]);
}
console.log('warnings',JSON.stringify(issues).slice(0,1300));
assert(issues.every(x=>x[1].length===0));
assert.equal(seen.length,0)}finally{await b.close()}})().catch(e=>{console.error(e);process.exitCode=1})
