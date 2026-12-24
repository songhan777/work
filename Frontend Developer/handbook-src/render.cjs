const {chromium}=require('playwright')
const {pathToFileURL}=require('url')
const fs=require('node:fs')
const name='前端算法技术手册'
;(async()=>{
 const b=await chromium.launch({channel:'chrome',headless:true})
 try {
 const p=await b.newPage({viewport:{width:1380,height:960},deviceScaleFactor:1})
 p.setDefaultTimeout(5000)
 const errors=[]
 p.on('pageerror',e=>errors.push(String(e)))
 await p.goto(pathToFileURL('output/'+name+'.html').href+'#top')
 await p.evaluate(()=>document.fonts.ready)
 console.log(await p.evaluate(()=>({
  chapters:document.querySelectorAll('section').length, nav:document.querySelectorAll('aside nav a').length, out:new Set([...document.querySelectorAll('section a')].map(x=>x.href)).size,
  dead:[...document.querySelectorAll('a[href^="#"]')].filter(x=>!document.querySelector(x.hash)).map(x=>x.href),
  markdown:[...document.querySelectorAll('p,li,td')].filter(x=>x.textContent.match(/\]\(https|(\*\*)/)).map(x=>x.innerText.slice(0,80)),
  overflow:[...document.querySelectorAll('pre')].filter(e=>e.scrollWidth>e.clientWidth+1).length,
  tables:[...document.querySelectorAll('table')].filter(e=>[...e.rows].some(r=>r.cells.length!==e.rows[0].cells.length)).length,
  lab:document.querySelectorAll('[data-lab]').length, copy:document.querySelectorAll('.copy').length
 })))
 const shot=ID=>p.screenshot({path:'tmp/pdfs/'+ID+'.png'})
 await shot('desktop')
 await p.fill('#search','重算')
 console.log('search',await p.locator('#result a').count())
 await p.fill('#search','')
 await p.locator('#demo-binary [data-act=end]').click()
 await p.locator('#demo-graph input').check()
 await p.locator('#demo-graph [data-act=end]').click()
 console.log(await p.locator('.fa-message').allTextContents(),errors)
 await p.locator('#demo-graph').screenshot({path:'tmp/pdfs/g.png'})
 await p.setViewportSize({width:390,height:844})
 await p.locator('#menu').click()
 await p.fill('#search','树状数组')
 console.log('mobile-search',await p.locator('#result a').count())
 await p.locator('#result a').first().click()
 console.log('mobile-doc',await p.evaluate(()=>[document.body.scrollWidth,innerWidth,location.hash]))
 await p.locator('#demo-window').screenshot({path:'tmp/pdfs/m.png'})
 await p.setViewportSize({width:1180,height:940})
 await p.emulateMedia({media:'print'})
 await p.evaluate((pages)=>{
  document.querySelectorAll('[data-page]').forEach((x,i)=>x.textContent=pages[i]||'')
  document.querySelectorAll('.fa-head span').forEach((x,i)=>x.textContent='图解 0'+(i+1))
  window.scrollTo(0,0)
 },JSON.parse(process.argv[2]||'[]'))
 const dest=process.argv[2]?'output/pdf/'+name+'.pdf':'tmp/pdfs/pass.pdf'
 const common='font-family:Microsoft YaHei,sans-serif;font-size:9px;box-sizing:border-box;display:flex;width:100%;margin:0 17mm;justify-content:space-between;align-items:center;color:#506c7a;'
 await p.pdf({path:dest,format:'A4',printBackground:true,displayHeaderFooter:true,outline:true,tagged:true,
   margin:{top:'17mm',right:'17mm',bottom:'17mm',left:'17mm'},
   headerTemplate:'<div style="'+common+'padding-top:4mm"><span>前端算法技术手册</span><span>FRONTEND ALGORITHMS</span></div>',
   footerTemplate:'<div style="'+common+'padding-bottom:3.2mm"><span>2026.12　　工程实践版</span><span><span class="pageNumber"></span>　/　<span class="totalPages"></span></span></div>'})
 console.log(dest,fs.statSync(dest).size,errors)
 }finally{await b.close()}
})().catch(e=>{console.error(e);process.exitCode=1})

