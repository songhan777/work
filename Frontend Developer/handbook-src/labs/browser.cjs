const fs=require('node:fs'),path=require('node:path'),{pathToFileURL}=require('node:url'),assert=require('node:assert/strict')
const {chromium}=require('playwright')
const {registry,output}=require('./assemble.cjs')
const {labs,trace}=registry()
const url=pathToFileURL(output('前端算法技术手册.html')).href
const dir=path.resolve('tmp/lab-check')
fs.mkdirSync(dir,{recursive:true})
;(async()=>{
 const browser=await chromium.launch({channel:'chrome',headless:true})
 try{
 const p=await browser.newPage({viewport:{width:1440,height:950}})
 p.setDefaultTimeout(3500)
 const errors=[]
 p.on('pageerror',e=>{errors.push(e.message);console.log('page error',e.message)})
 p.on('request',r=>{if(!r.url().startsWith('file:')) errors.push('外部请求 '+r.url())})
 const shot=async name=>p.screenshot({path:path.join(dir,name+'.png')})
 await p.goto(url)
 await p.waitForSelector('#arVisual:visible')
 await shot('desktop')
 console.log(await p.title(),await p.locator('#arList a').count(),await p.locator('.ar-inline').count())
 assert.equal(await p.locator('#arList a').count(),labs.length)
 await p.click('#arNext')
 await p.click('#arPrev')
 await p.click('#arPlay');await p.waitForFunction(()=>document.querySelector('#arStep').textContent.startsWith('2 '));await p.click('#arPlay')
 await p.click('#arLast')
 assert.ok(await p.isDisabled('#arNext'))
 await p.selectOption('#arSpeed','16')
 await p.click('#arPlay')
 await p.waitForFunction(()=>document.querySelector('#arState').textContent==='执行完成')
 await p.fill('#arFields input[name=a]','1 8 3')
 await p.click('#arForm button[type=submit]')
 assert.ok(await p.isVisible('#arError'))
 await p.fill('#arFields input[name=a]','2 3 5 8')
 await p.fill('#arFields input[name=x]','5');await p.press('#arFields input[name=x]','Enter')
 await p.click('#arLast')
 assert.match(await p.textContent('#arMsg'),/2.*5/)
 await p.click('#arDefault')
 await p.fill('#arSearch','拓扑')
 await p.click('#arList a[href="#lab/graph"]')
 await p.waitForURL('**#lab/graph')
 await p.click('#arAlt')
 await p.click('#arLast')
 assert.match(await p.textContent('#arMsg'),/受阻/)
 await shot('graph')
 await p.click('#arRead')
 await p.waitForSelector('#s-06-3:visible')
 await shot('book')
 await p.click('#s-06-3 + .ar-inline a[href="#lab/graph"]')
 await p.waitForSelector('#arVisual:visible')
 assert.match(await p.textContent('#arMsg'),/受阻/)
 await p.fill('#arSearch','')
 await p.click('#arDefault')
 const go=async id=>{await p.evaluate(id=>location.hash='#lab/'+id,id);await p.waitForFunction(title=>document.querySelector('#arTitle').textContent===title,labs.find(d=>d.id===id).title)}
 await p.setViewportSize({width:1280,height:800})
 await go('edit')
 await p.click('#arLast')
 await shot('edit')
 await p.setViewportSize({width:390,height:844})
 await go('binary')
 await shot('phone')
 await p.click('#arOpen');await p.fill('#arSearch','虚拟窗口');await p.click('#arList a[href="#lab/window"]')
 await p.waitForURL('**#lab/window')
 await p.click('#arLast');await shot('phone2')
 console.log('smoke tests pass')
 if(process.argv.includes('all')){
  const warnings=[]
  for(const width of [1440,1100,390]){
   await p.setViewportSize({width,height:900})
   const cases=labs.map(d=>({id:d.id,title:d.title,expected:[d.defaults,d.alt].map(values=>{const frames=trace(d,values);return frames.map(f=>[f.msg,f.lines.join('、')])})}))
   const report=await p.evaluate(async({cases,full})=>{
    const issues=[], el=x=>document.getElementById('ar'+x)
    function move(i){el('Seek').value=i;el('Seek').dispatchEvent(new Event('input'))}
    for(const d of cases){
      history.replaceState(null,'','#lab/'+d.id)
      dispatchEvent(new HashChangeEvent('hashchange'))
      const issue=(msg)=>issues.push([d.id,msg])
      if(el('Title').textContent!==d.title)issue('title')
      el('Default').click()
      for(let t=0;t<2;t++){
        if(t)el('Alt').click()
        const a=d.expected[t]
        if(el('Seek').max!=a.length-1||!el('Error').hidden)issue('length or input error '+t+' '+el('Error').textContent)
        for(const i of (full?a.map((_,i)=>i):[0,Math.floor(a.length/2),a.length-1])){
          move(i)
          if(el('Msg').textContent!==a[i][0]||[...el('Lines').querySelectorAll('.active')].map(x=>x.dataset.line).join('、')!==a[i][1])issue('trace mismatch '+i)
          if(i===0||i===a.length-1){
            if(document.documentElement.scrollWidth>innerWidth+1)issue('body overflow')
            if(el('Visual').scrollWidth>el('Visual').clientWidth+2)issue('visual overflow')
            if(el('Lines').scrollWidth>el('Lines').clientWidth+2)issue('code overflow')
            const l=el('Lines').querySelector('.active').getBoundingClientRect(),r=el('Lines').getBoundingClientRect()
            if(l.top<r.top-1||l.top>r.bottom)issue('line off screen')
          }
        }
      }
    }
    return [...new Set(issues.map(x=>x.join(' ')))]
   },{cases,full:width===1440})
   console.log(width,'issues',report.slice(0,25))
   warnings.push(...report)
  }
  assert.deepEqual(warnings,[])
 }
 assert.deepEqual(errors,[])
 }finally{await browser.close()}
})().catch(e=>{console.error(e);process.exitCode=1})

