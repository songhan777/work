/** Run in the workspace. An optional argument points to the unpacked legacy HTML. */
const {chromium}=require('playwright'),{pathToFileURL}=require('node:url'),path=require('node:path'),fs=require('node:fs');
(async()=>{
 const b=await chromium.launch({channel:'chrome',headless:true});
 const out='FDE/previews/';fs.mkdirSync(out,{recursive:true});
 try{
  for(const [key,file] of [['v30',process.argv[2]],['v31','FDE/fde-production-guide.html']]){
   if(!file) continue;
   const p=await b.newPage({viewport:{width:1440,height:930},reducedMotion:'no-preference'});
   p.setDefaultTimeout(20000);await p.context().setOffline(true);
   await p.goto(pathToFileURL(path.resolve(file)).href);
   const shot=async(name,delay=510)=>{await p.waitForTimeout(delay);await p.screenshot({path:out+key+'-'+name+'.png'})};
   await shot('desktop',1600);
   await p.setViewportSize({width:390,height:844});await shot('mobile',950);
   if(key==='v31'){
     await p.setViewportSize({width:1440,height:930});await p.waitForTimeout(500);
     await p.click('#theme');await shot('night');await p.click('#theme');
     await p.click('.heroActions button');await p.click('[data-lx-step="3"]');await shot('rag');
     await p.keyboard.press('Escape');
     await p.click('nav a[href="#ch17"]');await p.waitForSelector('#rail31:not([hidden])');
     await shot('chapter');
     await p.locator('#ch17 .magnify').first().click();await p.click('#fit');await p.click('.dg-next');await shot('diagram',960);
     await p.keyboard.press('Escape');await p.evaluate(()=>openFdeCode('backend/api.py'));await shot('code');
   }
   await p.close()
  }
 }finally{await b.close()}
})().catch(e=>{console.error(e);process.exitCode=1});
