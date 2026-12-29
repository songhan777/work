const {chromium}=require('playwright'),path=require('path'),{pathToFileURL}=require('url')
;(async()=>{
const b=await chromium.launch({channel:'chrome',headless:true})
try{
const p=await b.newPage({viewport:{width:1440,height:940},reducedMotion:'reduce',offline:true})
p.on('pageerror',e=>console.log(e))
p.on('console',m=>m.type()==='error'&&console.log(m.text()))
p.setDefaultTimeout(2400)
await p.goto(pathToFileURL(path.resolve('./ai-programmer-guide.html')).href)
const shot=async n=>{await p.waitForTimeout(90);await p.screenshot({path:'guide-parts/test-'+n+'.png'})}
console.log(await p.evaluate(()=>[document.querySelectorAll('.editor').length,document.querySelectorAll('.opt').length,typeof window.anime,typeof window.bootstrap,typeof Prism,document.body.scrollHeight]))
for(const width of [1440,390,768,320,1024,1280]){
 await p.setViewportSize({width,height:width===390?844:940})
 await shot('h'+width)
 console.log(width, await p.evaluate(()=>({overflow:document.body.scrollWidth>innerWidth, h:document.querySelector('h1').offsetHeight, full:document.body.offsetHeight,over:[...document.querySelectorAll('body *:not(svg *)')].filter(e=>e.clientWidth>0&&e.scrollWidth>e.clientWidth+2&&!['TR','THEAD','LI','SPAN'].includes(e.tagName)&&e.className!=='wrap hero-grid').map(x=>[x.nodeName,x.className,x.scrollWidth-x.clientWidth]).slice(0,10)})))
}
const see=async(s,n)=>{await p.locator(s).first().evaluate(el=>el.scrollIntoView({block:'center'}));await shot(n)}
await see('.atlas','atlas');await see('#ch3 .code-wrap:nth-of-type(2)'.split(':nth')[0],'csv')
await see('#ch3 .code-wrap:last-of-type'.split(':')[0]+' .token','code')
await see('.calc','cost')
await p.locator('#ch1 .quiz-toggle').click()
await p.locator('[data-q="0"] .opt').first().click()
await see('.question','quiz')
await p.click('#nav-fast');await shot('fast')
await p.click('#nav-bench');await shot('bench')
await p.click('.personal');await shot('hub');await p.keyboard.press('Escape')
await p.click('#nav-study')
await p.pdf({path:'guide-parts/preview-v2.pdf',format:'A4',printBackground:true,preferCSSPageSize:true})
}finally{await b.close()}
})()
