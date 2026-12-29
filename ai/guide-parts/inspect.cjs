const {chromium}=require('playwright'),path=require('path'),{pathToFileURL}=require('url')
;(async()=>{
const b=await chromium.launch({channel:'chrome',headless:true})
try{
const p=await b.newPage({viewport:{width:1440,height:950},reducedMotion:'reduce',offline:true})
p.on('pageerror',e=>console.log(e))
await p.goto(pathToFileURL(path.resolve('./ai-programmer-guide.html')).href)
for (const [width,height] of [[1440,950],[390,844],[768,1000],[1280,810],[320,670],[1024,768],[741,920]]){
 await p.setViewportSize({width,height})
 await p.screenshot({path:'guide-parts/w'+width+'.png'})
 console.log(width, await p.evaluate(()=>({overflow:document.body.scrollWidth>innerWidth, h:document.querySelector('h1').offsetHeight, full:document.body.offsetHeight,over:[...document.querySelectorAll('body *:not(svg *)')].filter(e=>e.clientWidth>0&&e.scrollWidth>e.clientWidth+2&&e.tagName!=='THEAD').map(x=>[x.nodeName,x.className,x.scrollWidth-x.clientWidth]).slice(0,10)})))
}
await p.setViewportSize({width:1360,height:920})
for (const [k,sel] of Object.entries({case:'.flow',radar:'.radar',plan:'#ch10',lab:'.lab',code:'.prompt'})){
 await p.locator(sel).first().evaluate(e=>e.scrollIntoView())
 await p.waitForTimeout(80)
 await p.screenshot({path:'guide-parts/'+k+'.png'})
}
await p.pdf({path:'guide-parts/sample.pdf',format:'A4',preferCSSPageSize:true,printBackground:true,outline:true})
}finally{await b.close()}
})()
