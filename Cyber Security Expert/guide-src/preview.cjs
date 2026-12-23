const {chromium}=require('playwright'),path=require('node:path'),{pathToFileURL}=require('node:url'),fs=require('node:fs');
(async()=>{
const browser=await chromium.launch({headless:true,executablePath:'C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe'});
const p=await browser.newPage({viewport:{width:1440,height:990},offline:true,reducedMotion:'reduce'});
const base=pathToFileURL(path.resolve('network-security-expert-guide.html')).href;
await p.goto(base);
const tmp=process.env.TEMP;
console.log('tmp',tmp);
async function shot(name,id,x,y,dark=false){
 await p.setViewportSize({width:x,height:y});
 await p.evaluate(([id,dark])=>{location.hash=id;document.documentElement.dataset.theme=dark?'dark':'light'},[id,dark]);
 await p.waitForTimeout(180);
 await p.screenshot({path:path.join(tmp,'ns-'+name+'.png')});
}
await shot('desktop','home',1440,990);
await shot('mobile','home',390,890);
await shot('small','home',320,720);
await shot('arch','arch',1366,1000);
await shot('stability','stability',1440,1100);
await shot('ops-mobile','stability',390,960);
await shot('ops-small','stability',320,850);
await shot('protect','resilience',1340,980);
await shot('monitor','ops-monitor',1280,920,true);
await shot('budget','service-objectives',1366,1100);
await shot('dark','step-18',1280,920,true);
await shot('code','code',1366,900);
await shot('checks','sample-tests',1366,990);
await shot('proof','code-8',390,844,true);
await p.locator('#code-8 .lab-evidence').evaluate(el=>el.scrollIntoView({block:'center',behavior:'instant'}));
await p.screenshot({path:path.join(tmp,'ns-evidence.png')});
await shot('gantt','plan',1366,900);
await shot('kpi','metrics',1366,980);
console.log(await p.evaluate(()=>{
const figs=[...document.querySelectorAll('figure svg[viewBox^="0 0 840"]')];
document.querySelectorAll('details').forEach(d=>d.open=true);document.querySelectorAll('article').forEach(a=>a.style.display='block');
return figs.flatMap(f=>[...f.querySelectorAll('text')].filter(t=>{const box=t.getBBox(),rect=t.parentElement.querySelector(':scope>rect');return box.x<0||box.x+box.width>840||rect&&box.width>Number(rect.getAttribute('width'))-4}).map(t=>[t.textContent,t.getBBox().width]));
}));
await p.reload();await p.waitForTimeout(120);
const pdf=await p.pdf({format:'A4',printBackground:true,preferCSSPageSize:true});
const doc=await require('pdf-lib').PDFDocument.load(pdf);console.log('print',doc.getPageCount(),'pages',pdf.length,'bytes');
fs.writeFileSync(path.join(tmp,'ns-preview.pdf'),pdf);
await browser.close();
})().catch(e=>{console.error(e);process.exit(1)})
