/* Run from the folder containing FDE and build-guide. Use a fresh, offline profile. */
const {chromium}=require('playwright'),path=require('node:path'),{pathToFileURL}=require('node:url'),assert=require('node:assert/strict'),fs=require('node:fs');
(async()=>{
 const b=await chromium.launch({channel:'chrome',headless:true}),errors=[],network=[],checks=[];
 const url=pathToFileURL(path.resolve('FDE/fde-production-guide.html')).href;
 const done=s=>{checks.push(s);console.log('ok',s)};
 try{
 const p=await b.newPage({viewport:{width:1440,height:930},reducedMotion:'no-preference'});
 await p.context().setOffline(true);p.setDefaultTimeout(12000);
 p.on('pageerror',e=>errors.push(e.message));
 p.on('console',e=>{if(['warning','error'].includes(e.type()))errors.push(e.text().slice(0,180))});
 p.on('request',e=>{if(/^https?:/.test(e.url()))network.push(e.url())});
 await p.goto(url);await p.waitForTimeout(1350);
 const click=k=>p.locator(k).first().click(),key=k=>p.keyboard.press(k),esc=()=>key('Escape');
 const waitActive=ch=>p.waitForFunction(v=>document.querySelector('.nrow.active a')?.hash==='#'+v,ch);
 const visit=async(id)=>{await p.evaluate(x=>document.getElementById(x).scrollIntoView(),id);await waitActive(id)};
 const tilt=()=>p.locator('.eng-levitate').getAttribute('transform');
 assert.deepEqual(await p.evaluate(()=>[gsap.version,ScrollTrigger.version,typeof window.fdeCommands]),['3.13.0','3.13.0','function']);
 assert.equal(await p.locator('[data-count]').allTextContents().then(x=>x.join('/')),'33/38/8');
 await click('#anim31');await p.waitForTimeout(100);let t=await tilt();await p.waitForTimeout(270);assert.equal(t,await tilt());
 await click('#anim31');await p.waitForTimeout(265);assert.notEqual(t,await tilt());
 await click('.heroActions button');assert(await p.locator('#fde-lab31').isVisible());await esc();
 await visit('ch17');await p.waitForTimeout(300);t=await tilt();await p.waitForTimeout(335);assert.equal(t,await tilt());
 done('GSAP and ScrollTrigger, counters, pause, resume, experiment, offscreen pause');
 assert(await p.locator('#rail31').isVisible());
 await click('#rail31 .outlineList31 a:nth-child(2)');
 await p.waitForSelector('#rail31 a[href="#c17s1"].current31');
 await key('b');assert.equal(await p.getAttribute('#save31','aria-pressed'),'true');
 await p.waitForTimeout(720);
 await p.goto(url);await p.reload();
 assert.equal(await p.getAttribute('#start31','href'),'#c17s1');
 await click('#start31');await waitActive('ch17');await p.waitForSelector('#rail31 a[href="#c17s1"].current31');
 assert.equal(await p.getAttribute('#save31','aria-pressed'),'true');
 await click('#save31');assert.equal(await p.locator('#saved31').innerText(),'0');
 await key(']');await waitActive('ch18');await key('[');await waitActive('ch17');
 await click('#index31');await click('#drawerBody a[href="#c17s2"]');await p.waitForSelector('#rail31 a[href="#c17s2"].current31');
 done('reading resume, bookmarks, chapter shortcuts and right outline');
 await click('#panel31');assert(!await p.locator('#toc').isVisible());await click('#panel31');
 await key('f');assert(!await p.locator('#rail31').isVisible());await key('f');
 await click('#read31');
 await p.locator('#p31-size').fill('18');await p.selectOption('#p31-spacing','2.1');await p.selectOption('#p31-width','760');
 await p.selectOption('#p31-motion','off');await esc();
 assert.equal(await p.evaluate(()=>window.fdeMotion()),false);
 assert.deepEqual(await p.evaluate(()=>{const s=getComputedStyle(document.querySelector('#ch17'));return [s.fontSize,s.lineHeight,Math.round(parseFloat(s.width))]}),['18px','37.8px',760]);
 await p.reload();await p.waitForTimeout(440);
 assert(await p.evaluate(()=>!window.fdeMotion()&&getComputedStyle(document.querySelector('#ch1')).fontSize==='18px'));
 await click('#read31');await p.getByRole('button',{name:'恢复默认',exact:true}).click();await esc();
 await p.emulateMedia({reducedMotion:'reduce'});assert(!await p.evaluate(()=>window.fdeMotion()));await p.emulateMedia({reducedMotion:'no-preference'});
 done('focus, sidebar, typography and motion preferences persist and reset');
 await key('Control+k');await p.fill('#q','>项目源码');await key('Enter');await p.waitForSelector('#fdeCode[open]');await esc();
 await key('Control+k');await p.fill('#q','>书签');await key('Enter');await p.waitForSelector('#drawer31[open]');await esc();
 await key('Control+k');await p.fill('#q','审批');assert(await p.locator('#list mark').count()>12);await esc();
 done('command palette, keyboard commands and full text search');
 await visit('ch1');await click('#back');await waitActive('start');
 for(const width of [320,360,390,414,540,600,720,768,940,960,961,1024,1152,1280,1360,1440,1920,2560]){
   await p.setViewportSize({width,height:860});
   await p.waitForTimeout(220);
   const issues=await p.evaluate(()=>{
     const out=[];
     if(document.documentElement.scrollWidth>innerWidth)out.push('body');
     const r=el=>el.getBoundingClientRect();
     const els=Array.from(document.querySelectorAll('.mast,#crumb,.heroText,.heroStats,.heroTitle,.entry31,.heroActions,.entries31,.hero31,.entryLabel,.experiments31'));
     for(const e of els)if(e.clientWidth&&e.scrollWidth>e.clientWidth+2)out.push(e.className+' '+(e.scrollWidth-e.clientWidth));
     const title=document.querySelector('.heroTitle'),art=document.querySelector('.scene31');
     if(innerWidth>760&&r(title).top>=r(art).bottom)out.push('flow');
     return out;
   });
   assert.deepEqual(issues,[],width+': '+JSON.stringify(issues))
 }
 done('18 responsive viewports 320 to 2560');
 await p.setViewportSize({width:360,height:766});await click('#read31');await click('#drawerClose');
 await click('[data-dept=sales]');assert.match(await p.innerText('#demoans'),/无可用引用/);
 await click('#theme');await click('#menu');await click('nav a[href="#ch31"]');await waitActive('ch31');
 await click('#index31');await click('#drawerBody .outline31 a:first-child');await waitActive('ch30');
 done('mobile settings, night mode, authorization simulator and outline');
 const fallback=await b.newPage({viewport:{width:1120,height:800}});
 await fallback.context().setOffline(true);fallback.on('pageerror',e=>errors.push(e.message));
 const page=fs.readFileSync(path.resolve('FDE/fde-production-guide.html'),'utf8');
 await fallback.setContent(page.replace(/<script data-vendor="[^"]+">[\s\S]*?<\/script>/g,''));
 assert.equal(await fallback.evaluate(()=>window.fdeMotion()),false);
 await fallback.click('[data-dept=sales]');assert.match(await fallback.innerText('#demoans'),/无可用引用/);
 await fallback.locator('.dg-open').first().click();await fallback.click('.dg-next');assert.equal(await fallback.inputValue('.dg-progress'),'2');
 await fallback.keyboard.press('Escape');await fallback.click('.heroActions button');assert(await fallback.locator('#fde-lab31').isVisible());
 await fallback.close();done('vendor-free fallback still supports access, diagrams and experiments');
 assert.deepEqual(network,[]);assert.deepEqual(errors,[]);
 fs.writeFileSync('build-guide/reading-results.json',JSON.stringify({chrome:b.version(),checks,network,errors},null,2)+'\n');
 }finally{await b.close()}
})().catch(e=>{console.error(e);process.exitCode=1});
