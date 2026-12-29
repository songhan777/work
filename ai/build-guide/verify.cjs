const {chromium}=require('playwright'),path=require('path'),{pathToFileURL}=require('url'),fs=require('fs'),assert=require('node:assert/strict');
(async()=>{
const b=await chromium.launch({channel:'chrome',headless:true}),record={chrome:b.version(),errors:[],overflows:[],svg:[],checks:[],downloads:[]};
try{
const p=await b.newPage({viewport:{width:1440,height:960},acceptDownloads:true});
p.setDefaultTimeout(20000);
p.setDefaultNavigationTimeout(60000);
await p.context().setOffline(true);
p.on('pageerror',e=>record.errors.push(String(e)));p.on('console',e=>{if(['warning','error'].includes(e.type()))record.errors.push(e.text().slice(0,150))});
p.on('request',r=>{if(/^https?:/.test(r.url()))record.downloads.push(r.url().slice(0,120))});
await p.goto(pathToFileURL(path.resolve('FDE/fde-production-guide.html')).toString());
record.stats=await p.evaluate(()=>{
const $=sel=>Array.from(document.querySelectorAll(sel));
const ids=$('[id]').map(e=>e.id);
return {bad:$('a[href^="#"],use[href^="#"]').filter(e=>!document.getElementById(e.getAttribute('href').slice(1))).map(e=>e.outerHTML.slice(0,100)),duplicated:ids.filter((id,i)=>ids.indexOf(id)!==i),svg:$('svg.flow').length,tables:$('table').length,steps:$('.ops-step').length,templates:$('.ops-template').length,sources:$('details.source').length,pre:$('pre').length,copy:$('.copy').length,headings:$('h3').length,refs:$('a[target="_blank"]').length,han:document.querySelector('main').innerText.replace(/[^\u4e00-\u9fff]/g,'').length,chars:document.querySelector('main').innerText.length,empty:$('button,a').filter(e=>!(e.ariaLabel||e.textContent.trim())).length}});
Object.assign(record.stats,await p.evaluate(()=>({
 sections:document.querySelectorAll('main section[id^="ch"]').length,
 v3Sources:document.querySelectorAll('details.v3-source').length,
 downloadLinks:document.querySelectorAll('a[download]').length
})));
console.log(record.stats);
assert.equal(record.stats.bad.length+record.stats.duplicated.length,0);
assert.equal(record.stats.empty,0);
assert.equal(record.stats.pre,record.stats.copy);
assert.equal(record.stats.sources,33);
assert.equal(record.stats.sections,34);
assert.equal(record.stats.svg,38);
assert(record.stats.v3Sources>0);
assert.equal(await p.locator('#ch5 details.source').count(),33);
assert.equal(await p.locator('figure.schematic').count(),record.stats.svg);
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
await p.click('#expand');assert.equal(await p.locator('.navsub:visible').count(),34);await p.click('#expand');
await p.click('.buttons a[href="#ch2"]');await p.waitForSelector('#sub2:visible');
await p.click('#sub2 a:nth-child(3)');await p.waitForSelector('#sub2 a.here:nth-child(3)');
record.checks.push('role switch, nav, scrollspy');
for(let n=1;n<=34;n++){
 const id='ch'+n;
 assert((await p.locator('#'+id+' > h2').innerText()).trim(),id+' missing title');
 const anchor=p.locator('nav .nrow > a[href="#'+id+'"]');
 assert.equal(await anchor.count(),1,id+' missing in chapter navigation');
 await p.locator('#'+id).evaluate(el=>el.scrollIntoView({block:'start'}));
 await p.waitForFunction(key=>document.querySelector('nav .nrow.active > a')?.hash==='#'+key,id);
 assert.equal((await p.innerText('#crumb')).trim(),(await anchor.locator('.ntitle').innerText()).trim(),id+' breadcrumb');
}
record.checks.push('all 33 chapters and reference section, navigation and breadcrumbs');
record.svg=await p.evaluate(()=>{
const issues=[];
for(const [i,g] of Array.from(document.querySelectorAll('.flow')).entries()){
const ts=Array.from(g.querySelectorAll('text')).map(e=>[e.getBBox(),e.textContent]);
for(const [j,[r,s]] of ts.entries()){
 if(r.x<0||r.y<0||r.x+r.width>g.viewBox.baseVal.width||r.y+r.height>g.viewBox.baseVal.height)issues.push([i,'out',s]);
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
assert.equal(await p.locator('#ch5 details.source[open]').count(),1);assert.match(await p.innerText('#ch5 details.source[open] summary'),/integrations/);
await p.screenshot({path:'build-guide/searchjump.png'});
const btn=p.locator('#ch5 details.source[open] .copy');
await p.evaluate(()=>{Object.defineProperty(navigator,'clipboard',{value:{writeText:async v=>window.verifiedCopy=v},configurable:true})});
await btn.click();assert.match(await p.evaluate(()=>window.verifiedCopy),/def embed_cached/);
await p.locator('#ch5 details.source[open] summary').click();
await p.locator('.ops-template .copy').first().click();assert((await p.evaluate(()=>window.verifiedCopy)).length>25);
record.checks.push('empty query, source search & jump, copy handler for code/template with mock clipboard');
const v3src=p.locator('details.v3-source[id="v3src-backend/api.py"]');
await p.locator('#ch19 a[href="#v3src-backend/api.py"]').first().click();
await v3src.locator('pre code').waitFor({state:'visible'});
assert(await v3src.evaluate(el=>el.open));
await v3src.locator('.copy').first().click();
assert.match(await p.evaluate(()=>window.verifiedCopy),/FastAPI/);
await v3src.locator('summary').first().click();
record.checks.push('V3 chapter 19 opens the API source, copies code and closes');
async function download(link,name){
 assert.equal(await link.getAttribute('download'),name);
 await link.evaluate(el=>{for(let d=el.closest('details');d;d=d.parentElement?.closest('details'))d.open=true});
 const [file]=await Promise.all([p.waitForEvent('download'),link.click()]);
 assert.equal(file.suggestedFilename(),name);
 assert.equal(await file.failure(),null,name);
 return file
}
for(const [selector,name,out] of [['#ch5 #download','legacy-v2.zip','from-legacy.zip'],
                                 ['#ch18 #download-v3','example-project.zip','from-html.zip']]){
 const file=await download(p.locator(selector),name);
 await file.saveAs(path.resolve('build-guide',out));
 assert.equal(fs.readFileSync(path.resolve('build-guide',out)).readUInt32LE(0),0x04034b50,name)
}
assert(!fs.readFileSync('build-guide/from-legacy.zip').equals(fs.readFileSync('build-guide/from-html.zip')));
record.checks.push('V2 legacy and V3 deployable archives are separate downloads');
const docs=p.locator('a[download]:not([download$=".zip"])');
const count=await docs.count();
record.verifiedDocuments=[];
for(let i=0;i<count;i++){
 const link=docs.nth(i),name=await link.getAttribute('download');
 assert(name && path.basename(name)===name && /\.(md|json)$/.test(name),'unexpected download name');
 const file=await download(link,name);
 if(name==='templates.md')await file.saveAs(path.resolve('build-guide/from-html.md'));
 assert(fs.readFileSync(await file.path()).equals(fs.readFileSync(path.resolve('FDE',name))),name);
 record.verifiedDocuments.push(name)
}
const required=['templates.md','github-projects.json','project-comparison.md','github-research.md','learning-roadmap.md','references.md'];
for(const name of required)assert(record.verifiedDocuments.includes(name),'missing download '+name);
assert(record.verifiedDocuments.some(name=>!required.includes(name)&&name.endsWith('.md')),'no V3 downloads');
record.checks.push(count+' downloaded documents verified byte for byte against FDE');
await p.click('.buttons a[href="#ch11"]');
await p.waitForSelector('#sub11:visible');
await p.locator('#c11s1').evaluate(el=>el.scrollIntoView());
await p.screenshot({path:'build-guide/library.png'});
const shown=()=>p.locator('#repos .repo:visible').count();
assert.equal(await shown(),36);
await p.selectOption('#repogroup','岗位与交付');assert.equal(await shown(),13);
await p.locator('[data-compare="0"]').check();
await p.selectOption('#repogroup','关联工程');assert.equal(await shown(),23);
await p.locator('[data-compare="14"]').check();
await p.click('#compare');assert.equal(await p.locator('#ctable thead th').count(),3);
assert.match(await p.innerText('#ctable'),/Azure-Samples/);
await p.click('#resetrepos');
for(const id of [2,3,4])await p.locator('[data-compare="'+id+'"]').click();
assert.equal(await p.locator('[data-compare]:checked').count(),4);
await p.click('#resetcomp');assert.equal(await p.locator('[data-compare]:checked').count(),0);
await p.selectOption('#repocat',{index:1});assert(await shown()>0&&await shown()<36);
await p.click('#resetrepos');
for(const [key,sign] of [['stars',-1],['tier',1],['level',1],['rank',1]]){
 await p.selectOption('#reposort',key);
 const arr=await p.locator('.repo').evaluateAll((els,k)=>els.map(x=>Number(x.dataset[k])),key);
 assert.deepEqual(arr,[...arr].sort((a,b)=>(a-b)*sign))
}
await p.fill('#repoquery','azure-search-openai-demo');assert.equal(await shown(),1);
await p.fill('#repoquery','ooooooo-none');assert.equal(await shown(),0);assert(await p.isVisible('#nohits'));
await p.keyboard.press('Control+k');await p.fill('#q','xdash/FDE-the-Guidance');await p.keyboard.press('Enter');
assert.equal(await shown(),36);
record.checks.push('36 cards, categories, sort, cross-filter comparison and limit, global search restores hidden result');
assert.equal(await p.locator('.study .note a[href^="#"]').count(),30);
await p.click('#study-5 a[href="#src-app/workflow.py"]');
assert.match(await p.innerText('details.source[open] summary'),/workflow.py/);
await p.locator('details.source[open] summary').click();
await p.click('#study-0 a[href="#template-15"]');
assert.match(await p.innerText('#template-15 h4'),/跟岗/);
record.checks.push('15 readings link to 30 local source files or templates, source auto-expands');
const tree=p.locator('.tree details').first();
await tree.evaluate(el=>{for(let d=el.closest('details');d;d=d.parentElement?.closest('details'))d.open=true});
assert(await tree.locator('summary').first().isVisible());
await p.evaluate(()=>document.querySelectorAll('details').forEach(el=>el.open=false));
for(const key of ['route30-01','release-1'])await p.locator('[data-task="'+key+'"]').check();
await p.reload();await p.waitForSelector('#taskstats progress');
assert.deepEqual(await p.locator('#taskstats progress').evaluateAll(es=>es.map(e=>e.value)),[1,0,0,1]);
for(const key of ['route30-01','release-1'])await p.locator('[data-task="'+key+'"]').uncheck();
record.checks.push('reading tree, local learning milestones and release checklist persist');
await p.click('#back');
await p.setViewportSize({width:360,height:780});
await p.click('#menu');await p.click('nav a[href="#ch10"]');await p.waitForFunction(()=>document.querySelector('#crumb').textContent.includes('模板'));
await p.click('#menu');await p.click('nav a[href="#ch26"]');
await p.waitForFunction(()=>document.querySelector('nav .nrow.active > a')?.hash==='#ch26');
assert.equal(await p.getAttribute('#menu','aria-expanded'),'false');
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
assert.equal(record.errors.length+record.overflows.length+record.svg.length+record.downloads.length,0);
}finally{await b.close();fs.writeFileSync('build-guide/results.json',JSON.stringify(record,null,2));console.log(JSON.stringify(record,null,2).slice(0,2500))}
})().catch(e=>{console.log(e.message.slice(0,900));process.exitCode=1})
