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
console.log('opens',await p.locator('.dg-open').count());const results=await p.evaluate(async()=>{
const qs=(s,el=document)=>el.querySelector(s);
const issues=[],records=[];
const modal=qs('#zoom');
for (const [ix,f] of Array.from(document.querySelectorAll('figure.schematic')).entries()){
const key=qs('svg.flow',f).dataset.dgId;
const tick=()=>new Promise(res=>requestAnimationFrame(res));
const expect=(x,t)=>{if(!x)issues.push([key,t])};
qs('.magnify',f).click();await tick();expect(modal.open,'not open');
const slider=qs('.dg-progress'),n=Number(slider.max);
const target=qs('.dg-file').hash.slice(1);
expect(target&&document.getElementById(target)&&!qs('.dg-file').hidden,'source');
expect(!document.querySelector('#zoom .dg-play[aria-label="暂停"]'),'magnification must not autoplay');
const set=new Set();
for(let j=0;j<n;j++){
slider.value=j+1;slider.dispatchEvent(new Event('input'));const headline=qs('.dg-locator strong').textContent;const note=qs('.dg-explain p').textContent;
set.add(note);
expect(headline&&note,'empty step '+j);
const active=qs('#plane .dg-current');
expect(active,'missing highlight '+j);
expect(qs('#plane [data-dg-node="'+j+'"]'),'missing click target '+j)
expect(Number(active.dataset.dgNode)===j,'mismatch '+j);
expect(Number(slider.value)===j+1,'mismatch progress '+j);
expect(modal.scrollWidth<=modal.clientWidth+1,'overflow modal '+j)
expect(window.innerWidth>=document.documentElement.scrollWidth,'overflow');
expect(qs('.dg-count').textContent.startsWith(String(j+1).padStart(2,'0')),'count');
}
expect(qs('.dg-next').disabled,'last step');
qs('.dg-prev').click();expect(Number(slider.value)===n-1,'prev');
qs('.dg-next').click();expect(Number(slider.value)===n,'next');
qs('.dg-reset').click();expect(Number(slider.value)===1,'restart');
expect(qs('.dg-prev').disabled,'first step');
qs('#zin').click();qs('#zout').click();qs('#fit').click();qs('.dg-full').click();qs('.dg-full').click();
qs('#plane [data-dg-node="2"]').dispatchEvent(new MouseEvent('click',{bubbles:true}));
expect(Number(slider.value)===3,'target choice');
await tick();expect(set.size===n,'duplicate notes');
records.push([key,n,target]);
const end=new Promise(res=>modal.addEventListener('close',res,{once:true}));modal.close();await end;await tick();expect(qs('#plane').children.length===0,'not cleaned');
}
return {issues,graphCount:records.length,steps:records.reduce((s,r)=>s+r[1],0),files:new Set(records.map(r=>r[2])).size};
});console.log('QA',results);
assert.deepEqual(results.issues,[]);
await p.evaluate(()=>document.querySelectorAll('figure.schematic')[27].querySelector('svg.flow text[data-dg-node="6"]').dispatchEvent(new MouseEvent('click',{bubbles:true})));
assert.equal(await p.locator('.dg-progress').inputValue(),'7');
await p.click('.dg-file');await p.waitForTimeout(300);
assert(await p.evaluate(()=>document.getElementById('v3src-backend/rag.py').open));
await p.evaluate(()=>document.querySelectorAll('figure.schematic')[24].querySelector('.dg-open').click());
assert.equal(await p.locator('.dg-play').getAttribute('aria-label'),'暂停');
await p.locator('.dg-speed').selectOption('2');
await p.waitForTimeout(2430);assert.equal(await p.locator('.dg-progress').inputValue(),'2');
await p.keyboard.press('ArrowRight');assert.equal(await p.locator('.dg-progress').inputValue(),'3');
await p.evaluate(()=>document.querySelector('.dg-next').click());
await p.click('#zin');await p.click('#zin');await p.click('#zin');await p.waitForTimeout(660);
const box=await p.locator('#plane').boundingBox();
const base=await p.locator('#plane').evaluate(e=>e.scrollLeft);
await p.mouse.move(box.x+400,box.y+70);
await p.mouse.down();await p.mouse.move(box.x+530,box.y+70,{steps:5});await p.mouse.up();
console.log('panning',base,await p.locator('#plane').evaluate(e=>e.scrollLeft));
await p.keyboard.press('Escape');
await p.emulateMedia({reducedMotion:'reduce'});
await p.evaluate(()=>document.querySelectorAll('figure.schematic')[24].querySelector('.dg-open').click());
assert.equal(await p.locator('.dg-play').getAttribute('aria-label'),'播放');
await p.keyboard.press('Escape');
console.log('all passed');assert.equal(seen.length,0)}finally{await b.close()}})().catch(e=>{console.error(e);process.exitCode=1})
