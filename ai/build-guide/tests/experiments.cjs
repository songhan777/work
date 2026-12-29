const path = require('node:path'),{chromium}=require('playwright'),assert=require('node:assert/strict'),{pathToFileURL}=require('node:url');
(async()=>{
const browser=await chromium.launch({channel:'chrome',headless:true});
try {
const p=await browser.newPage({viewport:{width:1360,height:830}});
p.setDefaultTimeout(15000);
await p.context().setOffline(true);
let errors=[];
p.on('pageerror',e=>errors.push(e.message));p.on('console',e=>{if(e.type()==='error')errors.push(e.text().slice(0,100))});
await p.goto(pathToFileURL(path.resolve('FDE/fde-production-guide.html')).href);
const keys=['rag','cost','redis','vector','compose','api','agent','plan'];
const show=k=>p.evaluate(k=>window.openFdeLab(k),k);
const hit=k=>p.locator(`[data-lx=${k}]`).click();
const step=i=>p.locator(`[data-lx-step="${i}"]`).click();
const val=(k,v)=>p.selectOption('#lx-'+k,v);
const test=async s=>assert((await p.innerText('#lx-out')).includes(s),s+' -> '+await p.innerText('#lx-out'));
const clip=async(k,w)=> {
 const bad=await p.evaluate(()=>{
 const root=document.getElementById('fde-lab31');
 return [root,...root.querySelectorAll('div,label,span,button')].filter(el=>el.clientWidth&&el.scrollWidth>el.clientWidth+2).map(el=>[el.id||el.className||el.tagName,el.clientWidth,el.scrollWidth]);
 });if(bad.length)console.log('CLIP',k,w,bad.slice(0,8));
};
assert.equal(await p.locator('.lx-open').count(),8);
await p.click('[data-lx-open=rag]');await step(7);await test('发票');await val('dep','sales');await test('ABSTAIN');await hit('sale');await test('销售经理');await hit('none');await test('ABSTAIN');await step(0);await p.fill('#lx-ask','<img onerror=alert(0)>');await test('<img onerror');assert.equal(await p.locator('#lx-out img').count(),0);
await p.click('.lx-reset');await hit('next');await hit('prev');await hit('play');await p.waitForTimeout(2520);await test('财务部');await hit('play');await step(3);
await p.click('[data-lx-scene=cost]');await test('¥13.20');await p.fill('#lx-calls','0');await test('¥0.00');await p.fill('#lx-days','37');await test('请输入');
await show('redis');await hit('send');await test('MISS');await hit('time');await hit('send');await test('HIT');await test('240 秒');await val('dep','sales');await hit('send');await test('MISS');await hit('expire');await test('0 个有效键');
await show('vector');await p.focus('#lx-angle');await p.keyboard.press('Home');await p.focus('#lx-threshold');await p.keyboard.press('End');await test('0 / 3');
await show('compose');await val('fault','redis');await hit('up');await hit('up');await test('WAIT · REDIS');await hit('repair');await hit('up');await hit('up');await test('入口已就绪');
await val('fault','db');await hit('up');await test('阻断迁移');await val('fault','migrate');await hit('up');await hit('up');await test('STOP');await hit('repair');await test('迁移正常');
await show('api');await step(7);await test('使用最终回答');await val('scenario','auth');await step(2);await test('401');await val('scenario','abort');await step(7);await test('清空临时文本');
await show('agent');await hit('create');await hit('approve');await test('403');await val('who','outside');await hit('approve');await test('404');await val('who','peer');await hit('approve');await test('APPROVED');await hit('reject');await test('409');await hit('deliver');await test('TIMEOUT');await hit('deliver');await test('2 / 1');await p.click('.lx-reset');await hit('create');await val('who','peer');await hit('reject');await test('REJECTED');
await show('plan');await test('57,200');await test('4 周');await p.fill('#lx-people','1');await test('7 周');
console.log('functional pass');
await p.keyboard.press('Escape');await p.waitForTimeout(100);assert.equal(await p.locator('#fde-lab31[open]').count(),0);
await p.evaluate(()=>document.documentElement.dataset.mode='night');
await p.emulateMedia({reducedMotion:'reduce'});
for(const w of [1360,840,768,600,390,320]){
 await p.setViewportSize({width:w,height:w<500?700:830});
 for(const k of keys) {
   await show(k);await clip(k,w);


 }
}
await p.selectOption('.lx-mobile select','rag');await step(7);await test('发票');await p.click('.lx-x');assert.deepEqual(errors,[]);console.log('mobile and night pass; no errors')
} finally {await browser.close()}
})().catch(e=>{console.error(e);process.exit(1)});
