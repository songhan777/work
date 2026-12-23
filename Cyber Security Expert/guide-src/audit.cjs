'use strict';
const {chromium}=require('playwright'), path=require('node:path'), fs=require('node:fs'), vm=require('node:vm'), assert=require('node:assert/strict');
const file=path.resolve(__dirname,'..','network-security-expert-guide.html'),url=require('node:url').pathToFileURL(file).href;
const input=['examples.js','practice.js','plans.js','content.js','stability-cases.js','reliability-rules.js','security-reliability.js','stability.js'].map(n=>fs.readFileSync(path.join(__dirname,n),'utf8')).join('\n');
const data=JSON.parse(vm.runInNewContext(input+'\nJSON.stringify({examples,stages,tech,techLinks,cases,practiceRefs,projects,budgets,risks,forms,months,phases,metrics,glossary,sources,incidentCards,incidentTimeline,controlContinuity,replaySeries,stabilityRules})'));
const dims={examples:[15,10],stages:[21,11],tech:[14,7],techLinks:[14,2],cases:[10,8],incidentCards:[5,7],incidentTimeline:[10,4],controlContinuity:[7,5],replaySeries:[24,2],projects:[7,11],budgets:[10,5],risks:[8,5],forms:[14,3],months:[7,9],phases:[5,6],metrics:[12,9]};
for(const [k,[rows,n]] of Object.entries(dims)){
 assert.equal(data[k].length,rows,k);
 for(const r of data[k])assert.ok(r.length===n&&r.every(v=>String(v).trim()),k+' '+r[0])
}
assert.deepEqual([2,3,4].map(n=>data.budgets.reduce((s,r)=>s+r[n],0)),[346,420,541]);
assert.deepEqual(data.projects.flatMap(r=>Array.from({length:r[2]-r[1]+1},(_,j)=>r[1]+j)),Array.from({length:12},(_,j)=>1+j));
data.projects.forEach((r,j)=>r[3].forEach((s,i)=>assert.ok(s.startsWith((j+1)+'.'+(i+1)+' '))));
assert.equal(data.projects.flatMap(a=>a[3]).length,28);
assert.equal(data.glossary.length,new Set(data.glossary.map(a=>a[0])).size);
const norm=s=>s.replace(/\r\n?/g,'\n');
const frames=p=>p.evaluate(()=>new Promise(r=>requestAnimationFrame(()=>requestAnimationFrame(()=>r(true)))));
async function audit(executablePath,second=false){
 const browser=await chromium.launch({headless:true,executablePath,args:['--disable-background-networking']});
 try {
 const p=await browser.newPage({viewport:{width:1366,height:860},offline:true,reducedMotion:'reduce'});
 const errs=[];
 p.on('pageerror',e=>errs.push(e.message));p.on('console',m=>{if(m.type()==='error')errs.push(m.text())});
 p.on('request',r=>{if(/^https?:/.test(r.url()))errs.push(r.url())});
 p.setDefaultTimeout(3500);
 await p.addInitScript(()=>Object.defineProperty(navigator,'clipboard',{value:{writeText:async t=>window.clip=t}}));
 const goto=async id=>{await p.evaluate(id=>{location.hash=id},id);await frames(p)};
 await p.goto(url+'#step-18');await frames(p);
 const titleY=()=>p.locator('#step-18').evaluate(d=>d.getBoundingClientRect().top);
 assert.ok((await titleY())>=68,'anchor behind header');
 assert.ok(await p.locator('#step-18').evaluate(d=>d.open));
 await p.locator('.skip').evaluate(a=>a.click());await frames(p);
 assert.equal(await p.evaluate(()=>document.activeElement.id),'workflow');
 assert.ok((await p.evaluate(()=>scrollY))===0);
 const captures=JSON.parse(fs.readFileSync(path.join(__dirname,'linux-verification.json'),'utf8').replace(/^\uFEFF/,''));
 const structure=await p.evaluate(()=>{
  const $$=s=>[...document.querySelectorAll(s)],count=s=>$$(s).length;
  return {
   proof:$$('.lab-evidence').map(e=>[e.closest('details').id,e.dataset.sample,e.dataset.sha256,e.querySelector('samp').textContent]),
   results:$$('#sample-tests tbody tr td:first-child a').map(a=>a.hash),
   allowed:$$('#code-8 tbody td').filter(t=>t.textContent==='允许').length,
   blocked:$$('#code-8 tbody td').filter(t=>t.textContent==='拒绝').length,
   chapters:count('.chapter'),stages:count('#workflow details.entry'),figures:count('figure'),
   steps:$$('#workflow details.entry').map(el=>[el.querySelectorAll('ol li').length,el.querySelectorAll('figure').length,el.querySelector('.related a[href^="#code-"]').hash,el.querySelectorAll('.related a[href^="#form-"]').length]),
   examples:$$('#code pre code').map(c=>c.textContent),forms:$$('#forms pre code').map(c=>c.textContent),
   metrics:$$('.metric').map(el=>[el.querySelector('strong').textContent,el.classList.contains('miss')]),
   plots:$$('figure svg[role=img]').map(el=>el.getAttribute('aria-label')),
   actions:$$('#metricdefs .entry').map(d=>d.querySelector('dl>div:last-child dd').textContent),
   stagesList:$$('#workflow details.entry summary h3').map(el=>el.textContent),
   tasks:count('.tasks input'),external:[...new Set($$('a[target]').map(a=>a.href))],
   badLinks:$$('a[href^="#"]').filter(a=>!document.getElementById(a.hash.slice(1))).map(a=>a.hash),
   brokenMarkers:$$('[marker-end]').filter(a=>!document.getElementById(a.getAttribute('marker-end').slice(5,-1))).length
  }
 });
 assert.deepEqual(structure.results,data.examples.map((_,i)=>'#code-'+(i+1)));
 assert.equal(structure.allowed,1);assert.equal(structure.blocked,7);
 assert.equal(structure.proof.length,11);
 assert.deepEqual(structure.proof.map(r=>+r[1]),[3,5,6,7,8,9,10,12,13,14,15]);
 for(const [id,n,digest,output]of structure.proof){
   assert.equal(id,'code-'+n);assert.equal(output,captures[n].observations.join('\n'));
   assert.equal(digest,captures[n].sha256);
   assert.equal(digest,require('node:crypto').createHash('sha256').update(structure.examples[Number(n)-1]).digest('hex'))
 }
 console.log('Linux proof PASS, 11 sample digests, excerpts, names and network matrix');
 assert.equal(structure.chapters,13);assert.equal(structure.stages,21);assert.equal(structure.figures,38);
 assert.deepEqual(structure.stagesList,data.stages.map(x=>x[0]));
 data.stages.forEach((r,i)=>assert.deepEqual(structure.steps[i],[r[4].length,1,'#code-'+r[10],1]));
 assert.deepEqual(structure.examples,data.examples.map(r=>norm(r[4])));assert.deepEqual(structure.forms,data.forms.map(r=>norm(r[2])));
 assert.deepEqual(structure.actions,data.metrics.map(r=>r[8]));
 assert.deepEqual(structure.metrics,data.metrics.map(([, , ,a,b,u,v,d])=>{let x=+(a/b*(u==='%'?100:1)).toFixed(2);return [x+u,(x-v)*d<0]}));
 assert.equal(structure.metrics.filter(x=>x[1]).length,3);assert.equal(structure.tasks,36);
 assert.equal(structure.brokenMarkers,0);assert.deepEqual(structure.badLinks,[]);
 assert.ok(structure.external.every(h=>new URL(h).protocol==='https:'));
 assert.equal(new Set(structure.plots).size,38);
 console.log('Content PASS, unique HTTPS links',structure.external.length,'glossary',data.glossary.length);
 for(const [q,id]of [['夜间轮值','metric-6'],['把未关闭的问题排进','phase-4'],['3.4 ','work-3'],['按名称授权读取单个配置对象','code-9']]){
  await p.click('#searchOpen');await p.fill('#query',q);
  const ids=await p.locator('#results a').evaluateAll(a=>a.map(el=>el.hash));
  const idx=ids.indexOf('#'+id);assert.ok(idx>=0,q+' '+ids);
  if(q==='夜间轮值')assert.deepEqual(ids,['#metric-6']);
  if(idx===0)await p.keyboard.press('Enter');else await p.locator('#results a').nth(idx).click();
  await frames(p);assert.equal(await p.locator('#finder').evaluate(d=>d.open),false);
  assert.ok(await p.locator('#'+id).evaluate(el=>el.matches('details')?el.open:el.offsetWidth>0));
 }
 await goto('year');
 await p.locator('#moment-5 summary').click();
 const anchor=p.locator('#moment-5 a[href="#step-16"]');await anchor.scrollIntoViewIfNeeded();await frames(p);
 const before=await p.evaluate(()=>scrollY);await anchor.click();await frames(p);
 await p.goBack();await frames(p);assert.ok(Math.abs((await p.evaluate(()=>scrollY))-before)<3,'history restore');
 await goto('code');await p.locator('#code-8 summary').click();
 await p.locator('#code-8').evaluate(el=>el.scrollIntoView());await frames(p);
 const old=await p.evaluate(()=>[scrollY,localStorage.getItem('ccguide1.position')]);
 await p.reload();await frames(p);await frames(p);
 const fresh=await p.evaluate(()=>[scrollY,localStorage.getItem('ccguide1.position')]);
 console.log('reload',old,fresh);assert.ok(Math.abs(fresh[0]-old[0])<4);assert.equal(fresh[1],old[1]);
 assert.ok(await p.locator('#code-8').evaluate(d=>d.open));
 console.log('Navigation and full-text search PASS');
 await goto('home');await p.click('a.reliability-btn');await frames(p);
 assert.ok(await p.locator('#stability').isVisible());
 const replay=await p.evaluate(()=>{
  const slider=document.querySelector('#ops-range');
  return Array.from({length:24},(_,minute)=>{
   slider.value=minute;slider.dispatchEvent(new Event('input'));
   return ['#ops-time','#ops-count','#ops-rate','#ops-alert','#ops-action'].map(k=>document.querySelector(k).textContent)
  })
 });
 for(const [minute,[time,count,rate,state,note]]of replay.entries()){
  const n=500+100*Math.min(5,minute),e=8*Math.max(0,Math.min(8,minute)-Math.max(0,minute-5));
  assert.equal(time,'10:'+String(minute).padStart(2,'0'));assert.ok(note.length>20);
  assert.equal(count,e+' / '+n.toLocaleString('en-US'));
  assert.equal(rate,(100*e/n).toFixed(2)+'%');
  assert.equal(state,minute===0?'观察基线':minute<6?'等待中':minute<12?'告警中':minute===12?'告警解除':minute<23?'恢复观察':'业务签收');
 }
 await p.click('button[data-minute="6"]');
 assert.equal(await p.locator('#ops-time').textContent(),'10:06');
 await p.locator('#ops-range').focus();await p.keyboard.press('ArrowLeft');
 assert.equal(await p.locator('#ops-alert').textContent(),'等待中');
 const budget=await p.evaluate(()=>{
  const slider=document.querySelector('#ops-fail');
  return Array.from({length:1501},(_,f)=>f).map(f=>{
   slider.value=f;slider.dispatchEvent(new Event('input'));
   return [f,document.querySelector('#ops-availability').textContent,document.querySelector('#ops-left').textContent,document.querySelector('#ops-budget-action').textContent]
  })
 });
 for(const [f,availability,left,action]of budget){
  assert.ok(Math.abs(parseFloat(availability.replace('成功率 ',''))-(100-f/10000))<1e-7);
  assert.ok(action.includes(f>=1000?'暂停普通':f>=800?'收紧非必要':'按计划发布'));
  assert.ok(left.includes(f>1000?'超出':f===1000?'用尽':'还可容纳'))
 }
 console.log('Stability chapter PASS: 24 rolling windows, 1501 error-budget cases, presets and keyboard');

 await p.setViewportSize({width:390,height:844});await goto('workflow');
 await p.click('#menubtn');assert.ok(await p.evaluate(()=>document.activeElement.closest('#sidebar')!==null));
 await p.keyboard.press('Tab');assert.ok(await p.evaluate(()=>document.activeElement.closest('#sidebar')!==null));
 await p.keyboard.press('Escape');assert.equal(await p.evaluate(()=>document.activeElement.id),'menubtn');
 await p.selectOption('#workflow .toc-select','step-18');await frames(p);assert.ok(await titleY()>=58);
 await p.setViewportSize({width:844,height:390});await p.click('#step-18 button.zoom');
 const size=await p.locator('#viewer').evaluate(el=>[el.clientHeight,el.scrollHeight]);assert.ok(size[1]<=size[0]+1,'viewer '+size);
 await p.click('#zplus');await p.keyboard.press('ArrowRight');
 assert.ok((await p.locator('#canvas svg').evaluate(el=>el.style.transform)).includes('-45px'));
 await p.keyboard.press('Escape');
 for(const w of [320,375,541,740,768,960,961,1024,1131,1280,1440,1920]){
  await p.setViewportSize({width:w,height:850});
  const bad=await p.evaluate(()=>{
   document.querySelectorAll('.entry').forEach(e=>e.open=true);
   const articles=[...document.querySelectorAll('.chapter')],prior=articles.find(a=>a.classList.contains('active')),issues=[];
   for(const a of articles){
    articles.forEach(c=>c.classList.toggle('active',a===c));
    if(document.documentElement.scrollWidth>innerWidth+1)issues.push(a.id);
    a.querySelectorAll('figure svg[role=img]').forEach(f=>{
     const rect=f.viewBox.baseVal;
     for(const t of f.querySelectorAll('text')){
      const box=t.getBBox(),r=t.parentNode.matches('g')?t.parentNode.querySelector('rect'):null;
      if(box.x<0||box.y<0||box.x+box.width>rect.width||box.y+box.height>rect.height||r&&box.width>r.width.baseVal.value-4)issues.push(t.textContent)
     }
    })
   }
   articles.forEach(c=>c.classList.toggle('active',c===prior));
   return issues
  });
  assert.deepEqual(bad,[],w+'px: '+bad.join(' '))
 }
 console.log('12 widths, all SVG labels, mobile navigation and pan PASS');
 if(!second){
  for(const id of ['code','forms','stability']){
   await goto(id);const buttons=await p.locator('#'+id+' [data-copy]').all();
   assert.equal(buttons.length,({code:15,forms:14,stability:4})[id]);
   for(const [i,b]of buttons.entries()){
    const expect=id==='stability'?[norm(data.stabilityRules.rules),norm(data.stabilityRules.tests),await p.locator('#stability pre code').nth(2).textContent(),norm(data.stabilityRules.auditTests)][i]:norm((id==='code'?data.examples[i][4]:data.forms[i][2]));
    await b.click();assert.equal(await p.evaluate(()=>window.clip),expect);
    // Exercise individual user downloads at human cadence, separate from clipboard checks.
    await p.waitForTimeout(240);
    const [d]=await Promise.all([p.waitForEvent('download',{timeout:5500}),p.locator('#'+id+' [data-download]').nth(i).click()]);
    if(id==='stability')assert.equal(d.suggestedFilename(),['orders.rules.yml','orders.test.yml','orders-p95.txt','audit.test.yml'][i]);
    if(id==='code'&&i===10)assert.equal(d.suggestedFilename(),'audit.rules.yml');
    const result=fs.readFileSync(await d.path(),'utf8');assert.equal(result,expect);
   }
  }
  console.log('All 33 copy payloads and 33 download files identical to sources');
 }
 await p.goto(url+'#refs');await frames(p);
 const clean=await browser.newPage({offline:true});
 await clean.goto(url+'#refs');await frames(clean);assert.ok(parseInt(await clean.locator('#pct').textContent())<10);
 await clean.close();
 assert.deepEqual(errs,[]);console.log('PASS',executablePath);
 }finally{await browser.close()}
}
(async()=>{
 if(!process.argv.includes('--edge-only'))await audit('C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe');
 const edge='C:\\Program Files (x86)\\Microsoft\\Edge\\Application\\msedge.exe';if(!process.argv.includes('--chrome-only')&&fs.existsSync(edge))await audit(edge,true);
})().catch(e=>{console.error(e);process.exitCode=1})
