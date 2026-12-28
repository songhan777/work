const {chromium}=require('playwright'),path=require('path'),{pathToFileURL}=require('url');
(async()=>{const b=await chromium.launch({channel:'chrome',headless:true});try{
const p=await b.newPage({viewport:{width:1440,height:930}});p.on('pageerror',e=>console.error(e));p.on('console',m=>console.log(m.type(),m.text().slice(0,200)));
await p.goto(pathToFileURL(path.resolve('FDE/fde-production-guide.html')).toString());await p.screenshot({path:'build-guide/desktop.png'});
console.log(await p.evaluate(()=>[document.body.scrollHeight,document.querySelectorAll('.ops-template').length, document.querySelectorAll('.source').length,document.querySelectorAll('a[target="_blank"]').length,...Array.from(document.querySelectorAll('main h3')).map(e=>e.textContent)]));
await p.setViewportSize({width:390,height:844});await p.screenshot({path:'build-guide/mobile.png'});await p.setViewportSize({width:1340,height:940});await p.click('a[href="#ch3"]');await p.screenshot({path:'build-guide/ch3.png'});
}finally{await b.close()}})()
