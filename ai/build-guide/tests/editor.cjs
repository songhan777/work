const {chromium}=require('playwright'),path=require('path'),{pathToFileURL}=require('url'),fs=require('fs'),assert=require('node:assert/strict');
(async()=>{
const b=await chromium.launch({channel:'chrome',headless:true});
try{
const p=await b.newPage({viewport:{width:1420,height:840},acceptDownloads:true,reducedMotion:'reduce'}),errs=[];
p.setDefaultTimeout(15000);
p.on('pageerror',e=>{console.error(e);errs.push(e.message)});
await p.context().setOffline(true);
await p.goto(pathToFileURL(path.resolve('FDE/fde-production-guide.html')).toString());
await p.evaluate(()=>Object.defineProperty(navigator,'clipboard',{value:{writeText:async v=>window.verifiedCopy=v},configurable:true}));
const panel=p.locator('#fdeCode');
const click=x=>panel.locator('[data-ce="'+x+'"]').click();
console.log(await p.evaluate(()=>[document.querySelectorAll('.snippet').length, document.querySelectorAll('.ce-numbered').length,document.querySelectorAll('.ce-launch').length]));
for (const width of [320,390,600,965,1420]){
 await p.setViewportSize({width,height:840});
 const issues=await p.evaluate(()=>[...document.querySelectorAll('main .snippet, main .codebar, main .codebar > *')].filter(x=>x.clientWidth&&(x.scrollWidth>x.clientWidth+3||x.getBoundingClientRect().right>innerWidth+2)).map(x=>[x.className,x.scrollWidth,x.clientWidth]));
 console.log('inner',width,issues.length,issues.slice(0,2));
}
await p.evaluate(()=>window.openFdeCode());
await panel.waitFor();

assert.equal(await panel.locator('.ce-tree [data-key]').count(),78);
assert.equal(await panel.locator('.ce-filename').innerText(),'backend/api.py');
await click('copy');
assert((await p.evaluate(()=>window.verifiedCopy)).includes('FastAPI'));
const down=p.waitForEvent('download');await click('download');const file=await down;assert.equal(file.suggestedFilename(),'api.py');
assert.equal(fs.readFileSync(await file.path(),'utf8'),await p.evaluate(()=>window.verifiedCopy));
await click('compare');assert((await panel.locator('.ce-del').count())>2);
assert.equal(await panel.locator('.ce-partner').inputValue(),'src-app/api.py');
await click('next');await click('prior');await click('compare');
await click('increase');assert.equal(await panel.locator('.ce-screen').evaluate(el=>getComputedStyle(el).fontSize),'15px');
await click('decrease');
await p.keyboard.press('Control+f');
await panel.locator('.ce-browser-search').fill('def embed_cached');
await p.keyboard.press('Enter');
assert.equal(await panel.locator('.ce-filename').innerText(),'app/integrations.py');assert((await panel.locator('.ce-focus').innerText()).includes('embed_cached'));
assert.equal(await panel.locator('.ce-tab').count(),2);
await click('terminal');await panel.locator('.ce-replay').waitFor();assert.equal(await panel.locator('.ce-row:visible').count(),1);
await click('step');assert.equal(await panel.locator('.ce-row:visible').count(),2);
await click('again');await click('run');await p.waitForTimeout(1150);await click('run');assert.equal(await panel.locator('.ce-row:visible').count(),2);
await p.setViewportSize({width:320,height:680});
await click('find');await panel.locator('.ce-browser-search').fill('backend/rag.py');await p.keyboard.press('Enter');

assert.equal(await panel.locator('.ce-filename').innerText(),'backend/rag.py');
await click('compare');
console.log('mobile issues', await p.evaluate(()=>[...document.querySelectorAll('#fdeCode *')].filter(n=>n.clientWidth&&n.scrollWidth>n.clientWidth+1&& !n.closest('.ce-screen,.ce-tabs,.ce-link,select')).map(n=>[n.className,n.scrollWidth,n.clientWidth])));
await click('exit');
await p.setViewportSize({width:1350,height:820});
const sr=p.locator('[id="v3src-backend/api.py"]');
await sr.evaluate(n=>n.open=true);await sr.scrollIntoViewIfNeeded();
await sr.locator('pre').evaluate(n=>n.scrollIntoView({block:'center'}));
await sr.locator('[data-ce=fold]').click();assert(!(await sr.locator('pre').isVisible()));
await p.keyboard.press('Control+k');await p.fill('#q','def embed_cached');await p.keyboard.press('Enter');
await p.locator('details.source[open] .copy').first().click();
assert((await p.evaluate(()=>window.verifiedCopy)).includes('embed_cached'));
await p.evaluate(()=>window.openFdeCode('backend/api.py'));
await panel.locator('.ce-link select').selectOption('ch19');
assert((await p.url()).includes('#ch19'));
assert.deepEqual(errs,[]);
console.log('OK');
} finally{await b.close();}
})().catch(e=>{console.log(e);process.exitCode=1})
