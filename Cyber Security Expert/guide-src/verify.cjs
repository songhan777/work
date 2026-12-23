'use strict';
// Run with NODE_PATH pointing to Playwright and an installed Chrome.
// No report, screenshot, browser profile or download is saved in the project.
const fs = require('node:fs');
const path = require('node:path');
const {pathToFileURL} = require('node:url');
const assert = require('node:assert/strict');
const {chromium} = require('playwright');

const file = path.resolve(__dirname, '..', 'network-security-expert-guide.html');
const url = pathToFileURL(file).href;
const chrome = [
  process.env.CHROME_EXE,
  ...[process.env.ProgramFiles,process.env['ProgramFiles(x86)'],process.env.LOCALAPPDATA]
    .filter(Boolean).map(x => path.join(x,'Google','Chrome','Application','chrome.exe'))
].find(x => x && fs.existsSync(x));
const chapters = 'home role year arch stability workflow tools cases code plan metrics forms refs'.split(' ');
const failures = [];
const frames = page => page.evaluate(() => new Promise(done => requestAnimationFrame(() => requestAnimationFrame(() => done(true)))));

async function visit(page,id) {
  await page.evaluate(hash => {location.hash=hash}, id);
  await page.waitForFunction(hash=>{
    const target = document.getElementById(hash);
    const chapter = target?.closest('article.chapter') || target?.querySelector('article.chapter');
    return document.querySelectorAll('article.chapter.active').length===1 &&
      chapter?.classList.contains('active') && chapter.getBoundingClientRect().width>0;
  },id);
  await frames(page);
}

async function test(browser,width,height) {
  const context=await browser.newContext({
    viewport:{width,height}, isMobile:width<600, hasTouch:width<600,
    offline:true, serviceWorkers:'block', reducedMotion:'reduce', acceptDownloads:false
  });
  const tag=width+'px';
  const problems=new Set();
  const issue=x=>problems.add(String(x));
  const external = x=>/^(?:https?|wss?|ftp):/i.test(x);
  await context.route('**/*',route=>{
    if(external(route.request().url())) {
      issue('external request '+route.request().url());
      return route.abort();
    }
    return route.continue();
  });
  context.on('request',r=>{if(external(r.url())) issue('external request '+r.url())});
  const page=await context.newPage();
  page.setDefaultTimeout(3500);
  page.on('console',m=>{if(m.type()==='error')issue('console '+m.text())});
  page.on('pageerror',e=>issue('page error '+e.stack));
  page.on('websocket',ws=>issue('WebSocket '+ws.url()));
  // Capture the exact clipboard payload without overwriting a user's clipboard.
  await page.addInitScript(()=>{
    window.__testCopied=null;
    if(navigator.clipboard) Object.defineProperty(navigator.clipboard,'writeText',{
      configurable:true,value:async text=>{window.__testCopied=String(text)}
    });
    const native=document.execCommand.bind(document);
    document.execCommand=function(command,...args) {
      if(command.toLowerCase()!=='copy')return native(command,...args);
      const el=document.activeElement;
      window.__testCopied=el && 'selectionStart' in el ?
        el.value.slice(el.selectionStart,el.selectionEnd) : String(getSelection());
      return true;
    };
  });
  const check=async (title,run)=>{
    try{await run();console.log('PASS',tag,title)}
    catch(e){issue(title+' — '+e.message.slice(0,900));console.error('FAIL',tag,title);
      await page.keyboard.press('Escape').catch(()=>{});
    }
  };
  const first=s=>page.locator(s).first();
  const active='article.chapter.active ';
  try{
    await page.goto(url+'#home',{waitUntil:'load',timeout:15000});
    await page.evaluate(()=>document.fonts.ready);
    await check('offline content and anchors',async()=>{
      const s=await page.evaluate(()=>{
        const ids=new Set(),dup=new Set(),missing=new Set();
        for(const el of document.querySelectorAll('[id]')){
          if(ids.has(el.id))dup.add(el.id);
          ids.add(el.id);
        }
        const links=[...document.querySelectorAll('a[href^="#"]')];
        for(const a of links){
          const hash=decodeURIComponent(a.getAttribute('href').slice(1));
          if(hash&&!ids.has(hash))missing.add(hash);
        }
        const count=s=>document.querySelectorAll(s).length;
        return {duplicates:[...dup],missing:[...missing],links:links.length,
          chapters:count('article.chapter'),plots:count('figure .plot svg'),
          examples:count('#code .source code'),monitoring:count('#stability .source code'),templates:count('#forms .source code'),
          tables:count('.table table'),width:innerWidth,offline:!navigator.onLine};
      });
      console.log(tag,JSON.stringify(s));
      assert.deepEqual(s.duplicates,[]);assert.deepEqual(s.missing,[]);
      assert.equal(s.chapters,chapters.length);assert.equal(s.offline,true);
      assert.equal(s.width,width);assert.equal(s.examples,15);assert.equal(s.monitoring,4);assert.equal(s.templates,14);
      assert.ok(s.plots>=15);assert.ok(s.links>0);
    });
    for(const id of chapters)await check('#'+id+' normal and expanded widths',async()=>{
      await visit(page,id);
      const result=await page.evaluate(async()=>{
        const main=document.querySelector('article.chapter.active');
        const root=document.documentElement;
        const probe=()=>{
          const total=Math.max(root.scrollWidth,document.body.scrollWidth);
          const bad=total>root.clientWidth+1 ? [...main.querySelectorAll('*')]
            .filter(el=>el.getBoundingClientRect().right>root.clientWidth+1&&!el.closest('.scroller, .plot, pre'))
            .slice(0,6).map(el=>el.tagName+'.'+el.className+'#'+el.id) : [];
          return {client:root.clientWidth,total,bad};
        };
        const regular=probe();
        const closed=[...main.querySelectorAll('details.entry:not([open])')];
        closed.forEach(el=>{el.open=true});
        await new Promise(r=>requestAnimationFrame(()=>requestAnimationFrame(()=>r())));
        const expanded=probe();
        closed.forEach(el=>{el.open=false});
        return {regular,expanded};
      });
      for(const r of Object.values(result))assert.ok(r.total<=r.client+1,JSON.stringify(result));
    });
    await check('workflow phase selector',async()=>{
      await visit(page,'home');
      const choices=page.locator('[data-phase]');
      const n=await choices.count();assert.ok(n>1);
      for(const i of [n-1,0]){
        await choices.nth(i).click();
        assert.equal(await choices.nth(i).getAttribute('aria-pressed'),'true');
        assert.equal(await page.locator('.phasebody:visible').count(),1);
        assert.ok(await page.locator('.phasebody').nth(i).isVisible());
      }
    });
    await check('theme toggle',async()=>{
      const theme=()=>page.locator('html').getAttribute('data-theme');
      const before=await theme();await page.locator('#theme').click();
      const after=await theme();assert.ok(after && after!==before);
      await page.locator('#theme').click();
      if(before)assert.equal(await theme(),before);
    });
    await check('search and result navigation',async()=>{
      await page.locator('#searchOpen').click();
      await page.locator('#query').fill('回滚');
      const hit=first('#results a');await hit.waitFor({state:'visible'});
      const id=await hit.evaluate(a=>decodeURIComponent(a.hash.slice(1)));
      assert.ok(id);await hit.click();
      await page.waitForFunction(id=>{
        const el=document.getElementById(id);
        return !!(el?.closest('article.chapter.active') && el.getClientRects().length);
      },id);
      await page.locator('#query').waitFor({state:'hidden'});
    });
    await check('entry disclosure and exact code copy payload',async()=>{
      await visit(page,'code');
      const report=first(active+'#sample-tests');
      await report.locator('summary').click();
      assert.equal(await report.locator('tbody tr').count(),15);
      const filter=report.locator('input[type=search]');
      await filter.fill('K3s');
      assert.equal(await report.locator('tbody tr:visible').count(),2);
      await filter.fill('');
      assert.equal(await report.locator('tbody tr:visible').count(),15);
      await report.locator('summary').click();
      const entry=first(active+'details#code-1');
      const isOpen=()=>entry.evaluate(d=>d.open);
      const open=await isOpen();
      await entry.locator('summary').first().click();
      assert.notEqual(await isOpen(),open);
      if(!await isOpen())await entry.locator('summary').first().click();
      const expected=await entry.locator('pre code').first().textContent();
      await entry.locator('[data-copy]').first().click();
      await page.waitForFunction(()=>window.__testCopied!==null);
      assert.equal((await page.evaluate(()=>window.__testCopied)).trim(),expected.trim());
    });
    await check('figure viewer and zoom',async()=>{
      await visit(page,'role');
      await first(active+'figure .zoom:visible').click();
      const dialog=page.locator('dialog#viewer[open]');
      await dialog.waitFor({state:'visible'});
      const size=()=>dialog.evaluate(el=>Math.max(0,...[...el.querySelectorAll('svg,img,canvas')].map(x=>x.getBoundingClientRect().width)));
      const before=await size();assert.ok(before>0);
      await page.locator('#zplus').click();
      await page.waitForFunction(w=>[...document.querySelectorAll('#viewer svg,#viewer img,#viewer canvas')].some(el=>el.getBoundingClientRect().width>w+1),before);
      await page.keyboard.press('Escape');
      await dialog.waitFor({state:'hidden'});
    });
    await check('table filter, clear and sort',async()=>{
      await visit(page,'role');
      const box=first(active+'.table:visible'),filter=box.locator('input').first();
      const rows=box.locator('tbody tr:visible');
      const count=await rows.count();assert.ok(count>=2);
      const keyword=(await rows.first().locator('td').first().innerText()).trim();
      const waitCount=n=>page.waitForFunction(n=>{
        const b=[...document.querySelectorAll('article.active .table')].find(e=>e.getClientRects().length);
        return [...b.querySelectorAll('tbody tr')].filter(r=>r.getClientRects().length).length===n;
      },n);
      await filter.fill('zzNoSuchRow000');await waitCount(0);
      await filter.fill(keyword);await waitCount(1);
      await filter.fill('');await waitCount(count);
      const sort=box.locator('th button').first();
      await sort.click();await frames(page);
      const a=await rows.allInnerTexts();
      await sort.click();await frames(page);
      const b=await rows.allInnerTexts();
      assert.deepEqual(a.slice().reverse(),b);assert.notDeepEqual(a,b);
    });
    await check('checklist persistence on reload',async()=>{
      await visit(page,'role');
      const cb=first(active+'.tasks input');
      const prev=await cb.isChecked();
      await cb.setChecked(!prev);
      await page.reload({waitUntil:'load'});
      await visit(page,'role');
      assert.equal(await cb.isChecked(),!prev);
      await cb.setChecked(prev);
    });
    if(width>600)await check('print chapter coverage',async()=>{
      await page.emulateMedia({media:'print'});await frames(page);
      assert.equal(await page.locator('article.chapter:visible').count(),chapters.length);
    });
  }finally{
    await context.close();
    for(const m of problems)failures.push(tag+' '+m);
  }
}

(async()=>{
  assert.ok(chrome,'Set CHROME_EXE to the local Chrome executable.');
  assert.ok(fs.existsSync(file),'Build the HTML file first: '+file);
  const browser=await chromium.launch({headless:true,executablePath:chrome,args:['--disable-background-networking']});
  try{
    for(const [w,h] of [[1440,960],[390,844]])await test(browser,w,h);
  }finally{await browser.close()}
  if(failures.length){
    console.error(failures.join('\n'));process.exitCode=1;
  }else console.log('Offline browser checks passed at both viewport sizes.');
})().catch(e=>{console.error(e);process.exitCode=1});
