const {chromium}=require('playwright'),path=require('path'),{pathToFileURL}=require('url'),fs=require('fs'),assert=require('node:assert/strict');
(async()=>{
const b=await chromium.launch({channel:'chrome',headless:true}),record={chrome:b.version(),errors:[],overflows:[],svg:[],checks:[],downloads:[]};
try{
const p=await b.newPage({viewport:{width:1440,height:960},acceptDownloads:true});
p.setDefaultTimeout(5500);
await p.context().setOffline(true);
p.on('pageerror',e=>record.errors.push(String(e)));p.on('console',e=>{if(['warning','error'].includes(e.type()))record.errors.push(e.text().slice(0,150))});
p.on('request',r=>{if(/^https?:/.test(r.url()))record.downloads.push(r.url().slice(0,120))});
await p.goto(pathToFileURL(path.resolve('FDE/fde-production-guide.html')).toString());
record.stats=await p.evaluate(()=>{
const $=sel=>Array.from(document.querySelectorAll(sel));
const ids=$('[id]').map(e=>e.id);
return {bad:$('a[href^="#"],use[href^="#"]').filter(e=>!document.getElementById(e.getAttribute('href').slice(1))).map(e=>e.outerHTML.slice(0,100)),duplicated:ids.filter((id,i)=>ids.indexOf(id)!==i),svg:$('svg.flow').length,tables:$('table').length,steps:$('.ops-step').length,templates:$('.ops-template').length,sources:$('details.source').length,pre:$('pre').length,copy:$('.copy').length,headings:$('h3').length,refs:$('a[target="_blank"]').length,han:document.querySelector('main').innerText.replace(/[^\u4e00-\u9fff]/g,'').length,chars:document.querySelector('main').innerText.length,empty:$('button,a').filter(e=>!(e.ariaLabel||e.textContent.trim())).length}});
console.log(record.stats);
assert.equal(record.stats.bad.length+record.stats.duplicated.length,0);
assert.equal(record.stats.pre,record.stats.copy);
assert.equal(record.stats.sources,26);
record.checks.push('internal links & unique IDs');
for(let w of [320,360,390,600,768,940,961,1024,1190,1440,1920]){
 await p.setViewportSize({width:w,height:900});
 const issues=await p.evaluate(()=>{
 const overflow=[];
 if(document.documentElement.scrollWidth>innerWidth)overflow.push('page width '+document.documentElement.scrollWidth);
 for(const el of document.querySelectorAll('main *,aside,nav,.mast')){
  if(el.closest('svg,.tablewrap,.flowframe,pre,details:not([open])')||el.clientWidth===0)continue;
  if(el.scrollWidth-el.clientWidth>3||el.getBoundingClientRect().right>innerWidth+2)overflow.push([el.tagName,el.className,el.scrollWidth,el.clientWidth,el.textContent.slice(0,20)]);
 }
 return overflow.slice(0,6);
 });
 if(issues.length)record.overflows.push([w,issues]);
}
await p.setViewportSize({width:1420,height:930});
await p.click('[data-dept=sales]');assert.match(await p.innerText('#demoans'),/无可用引用/);
await p.click('[data-dept=fin]');assert.match(await p.innerText('#demoans'),/差旅报销办法/);
await p.click('#expand');assert.equal(await p.locator('.navsub:visible').count(),11);await p.click('#expand');
await p.click('.buttons a');await p.waitForSelector('#sub2:visible');
await p.click('#sub2 a:nth-child(3)');await p.waitForSelector('#sub2 a.here:nth-child(3)');
record.checks.push('role switch, nav, scrollspy');
record.svg=await p.evaluate(()=>{
const issues=[];
for(const [i,g] of Array.from(document.querySelectorAll('.flow')).entries()){
const ts=Array.from(g.querySelectorAll('text')).map(e=>[e.getBBox(),e.textContent]);
for(const [j,[r,s]] of ts.entries()){
 if(r.x<0||r.y<0||r.x+r.width>940||r.y+r.height>g.viewBox.baseVal.height)issues.push([i,'out',s]);
 for(let u=j+1;u<ts.length;u++){const [b,t]=ts[u];if(r.x<b.x+b.width&&r.x+r.width>b.x&&r.y<b.y+b.height&&r.y+r.height>b.y)issues.push([i,s,t])}
}
}
return issues
});
for(let i=0;i<record.stats.svg;i++){
 const fig=p.locator('figure.schematic').nth(i);
 await fig.locator('.magnify').click();
 assert(await p.isVisible('#zoom'));
 await p.click('#zin');await p.click('#zout');await p.click('#fit');await p.keyboard.press('Escape');
 if(!process.argv.includes('--quick'))await fig.screenshot({path:'build-guide/d'+i+'.png'})
}
record.checks.push('all diagrams zoom/fit/close');
await p.click('#theme');await p.reload();
assert.equal(await p.getAttribute('html','data-mode'),'night');
await p.click('nav a[href="#ch6"]');await p.screenshot({path:'build-guide/night.png'});
await p.click('#theme');
await p.click('nav a[href="#ch4"]');assert.match(await p.innerText('#result'),/8\.1/);
await p.fill('#volume','0');assert.match(await p.innerText('#result'),/无法回收/);
await p.fill('#solve','130');assert.match(await p.innerText('#result'),/非负/);await p.click('#restore');
assert.match(await p.innerText('#result'),/46,000/);
record.checks.push('night mode saved, budget inputs and reset');
await p.keyboard.press('Control+k');await p.fill('#q','绝无此段492');assert.match(await p.innerText('#found'),/没有找到/);
await p.fill('#q','def embed_cached');await p.keyboard.press('Enter');
assert.equal(await p.locator('details[open]').count(),1);assert.match(await p.innerText('details[open] summary'),/integrations/);
await p.screenshot({path:'build-guide/searchjump.png'});
const btn=p.locator('details[open] .copy');
await p.evaluate(()=>{Object.defineProperty(navigator,'clipboard',{value:{writeText:async v=>window.verifiedCopy=v},configurable:true})});
await btn.click();assert.match(await p.evaluate(()=>window.verifiedCopy),/def embed_cached/);
await p.locator('details[open] summary').click();
await p.locator('.ops-template .copy').first().click();assert((await p.evaluate(()=>window.verifiedCopy)).length>25);
record.checks.push('empty query, source search & jump, copy handler for code/template with mock clipboard');
const wait=p.waitForEvent('download');await p.click('#download');const d=await wait;await d.saveAs(path.resolve('build-guide/from-html.zip'));
record.checks.push('project download');
const wait2=p.waitForEvent('download');await p.click('a[download="templates.md"]');const d2=await wait2;
await d2.saveAs(path.resolve('build-guide/from-html.md'));
assert(fs.readFileSync('build-guide/from-html.md').equals(fs.readFileSync('FDE/templates.md')));
record.checks.push('templates download and byte equivalence');
await p.click('#back');
await p.setViewportSize({width:360,height:780});
await p.click('#menu');await p.click('nav a[href="#ch10"]');await p.waitForFunction(()=>document.querySelector('#crumb').textContent.includes('模板'));
await p.click('.mast button[data-search]');await p.fill('#q','回滚');assert((await p.locator('#list button').count())>4);
await p.keyboard.press('Enter');await p.click('#back');
await p.click('#theme');await p.screenshot({path:'build-guide/mobile-night.png'});await p.click('#theme');
await p.setViewportSize({width:1400,height:900});record.checks.push('mobile menu, search, back to top');
if(!process.argv.includes('--quick')){
 await p.pdf({path:'build-guide/print-check.pdf',preferCSSPageSize:true,printBackground:true,outline:true});
 assert.equal(await p.locator('details[open]').count(),0);record.checks.push('A4 PDF & restoration')
}
await p.evaluate(()=>window.scrollTo(0,document.documentElement.scrollHeight));await p.waitForFunction(()=>document.querySelector('#pct').textContent==='100%');
record.checks.push('progress 100%');
}finally{await b.close();fs.writeFileSync('build-guide/results.json',JSON.stringify(record,null,2));console.log(JSON.stringify(record,null,2).slice(0,2500))}
})().catch(e=>{console.log(e.message.slice(0,900));process.exitCode=1})
