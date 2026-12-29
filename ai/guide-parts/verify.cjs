const {chromium}=require('playwright'), assert=require('node:assert/strict'),path=require('path'),{pathToFileURL}=require('url')
const url=pathToFileURL(path.resolve('./ai-programmer-guide.html')).href
;(async()=>{
 const b=await chromium.launch({channel:'chrome',headless:true})
 const check=(label,test)=>{assert(test,label);console.log('ok',label)}
 const errors=[],requests=[]
 try{
 for(const [width,height] of [[1366,900],[390,844],[768,1024],[320,690]]){
 console.log('viewport',width)
 const p=await b.newPage({viewport:{width,height},reducedMotion:'reduce',offline:true})
 p.setDefaultTimeout(3500)
 p.on('pageerror',e=>errors.push(e.message))
 p.on('request',r=>{if(r.url().startsWith('http'))requests.push(r.url())})
 await p.addInitScript(()=>{
   Object.defineProperty(navigator,'clipboard',{configurable:true,value:{writeText:async s=>window.testCopy=s}})
   window.print=()=>{window.testPrint=document.querySelectorAll('details[open]').length}
 })
 const press=async s=>{const r=await p.locator(s).boundingBox();await p.mouse.click(r.x+r.width/2,r.y+r.height/2)};await p.goto(url)
 const exist=await p.evaluate(()=>{const ids=Array.from(document.querySelectorAll('[id]')).map(el=>el.id)
 return [ids.length===new Set(ids).size,[...document.querySelectorAll('a[href^="#"]')].every(a=>document.querySelector(a.hash)),document.querySelectorAll('.chapter').length===10,document.querySelectorAll('.takeaway').length===10,document.querySelectorAll('.prompt').length===6,document.querySelectorAll('.task').length===12,document.documentElement.scrollWidth===innerWidth]})
 check('IDs / anchors / layout / counts',exist.every(Boolean))
 await p.click('.primary')
 await p.waitForTimeout(70)
 check('read',p.url().endsWith('#ch1')&&await p.locator('#ch1 h2').evaluate(e=>e.getBoundingClientRect().top>60))
 await press('#theme')
 await p.click('#back')
 await p.waitForTimeout(55)
 check('top',await p.evaluate(()=>scrollY<1))
 if(width>1100||width===390)await p.screenshot({path:'guide-parts/light'+width+'.png'})
 await p.click('.secondary')
 await p.waitForTimeout(70)
 await p.check('[data-task="choose-ticket"]')
 check('task',await p.locator('#count').textContent()==='1 / 12')
 await p.locator('.scores input').nth(1).press('End')
 check('score',await p.locator('.scores output').nth(1).textContent()==='5')
 await p.reload()
 await p.waitForTimeout(120)
 check('persistence',await p.evaluate(()=> document.querySelector('#count').textContent==='1 / 12'&&document.documentElement.dataset.theme==='light'&&document.querySelectorAll('.scores output')[1].value==='5'))
 await p.click('#restore')
 check('score reset',await p.locator('.scores output').nth(1).textContent()==='2')
 await press('#theme')
 const jump=async i=>{
 if(width<=980){await press('#toc-open');await p.click('dialog a[href="#ch'+i+'"]')}
 else await p.click('aside a[href="#ch'+i+'"]')
 await p.waitForTimeout(100)
 check('jump '+i,await p.evaluate(i=>document.querySelector('aside a[aria-current]').hash==='#ch'+i&&document.querySelector('#ch'+i+' h2').getBoundingClientRect().top>=56&&document.querySelector('#ch'+i+' h2').getBoundingClientRect().top<=180,i))
 }
 await jump(3)
 await p.click('[data-mode=open]')
 check('case after',await p.locator('#total').textContent()==='1,099 分'&&await p.locator('#day-one').textContent()==='0 分')
 await p.click('[data-mode=closed]')
 check('case before',await p.locator('#total').textContent()==='2,198 分')
 await jump(9)
 await p.locator('#ch9 details summary').nth(3).click()
 await press('#print')
 check('print expand and recover',await p.evaluate(()=>window.testPrint===10&&document.querySelectorAll('details[open]').length===3))
 await press('#library')
 check('prompt library',await p.locator('dialog .copy').count()===6)
 for(let k=0;k<6;k++){
   await p.locator('dialog .copy').nth(k).click()
   assert(await p.evaluate(k=>window.testCopy===document.querySelectorAll('article .prompt code')[k].textContent,k))
 }
 await p.keyboard.press('Escape')
 check('close dialog',!await p.locator('dialog').isVisible())
 await p.locator('article .copy').first().click()
 check('copy article',await p.evaluate(()=>window.testCopy===document.querySelector('article .prompt code').textContent))
 await jump(10)
 for(const el of await p.locator('[data-task]').all())await el.check()
 check('all tasks',await p.evaluate(()=>document.querySelector('#count').textContent==='12 / 12'&&[...document.querySelectorAll('progress')].every(e=>e.value===12)&&[...document.querySelectorAll('.phase small')].every(e=>e.textContent==='4 / 4')))
 await p.evaluate(()=>scrollTo(0,document.body.scrollHeight))
 await p.waitForTimeout(140)
 check('reading progress',await p.evaluate(()=>document.querySelector('#track i').style.transform==='scaleX(1)'))
 if(width===390){
  for(const [k,selector] of Object.entries({mobileplan:'#ch10',mobileradar:'.radar',mobileflow:'.flow',mobiletable:'.tools',mobilecode:'article .prompt',mobilelab:'.lab'})){
   await p.locator(selector).first().evaluate(el=>el.scrollIntoView());await p.waitForTimeout(70)
   await p.screenshot({path:'guide-parts/'+k+'.png'})
  }
 }
 await p.close()
 }
 const blocked=await b.newPage({viewport:{width:420,height:800},offline:true,reducedMotion:'reduce'})
 await blocked.addInitScript(()=>{Object.defineProperty(window,'localStorage',{get(){throw Error('blocked')}})})
 await blocked.goto(url);await blocked.check('[data-task="trace-bug"]')
 check('local storage unavailable',await blocked.evaluate(()=>document.querySelector('#save-tip').textContent.includes('未允许保存')&&document.querySelector('#count').textContent==='1 / 12'))
 check('no external requests',!requests.length)
 check('no runtime errors',!errors.length)
 }finally{console.log('errors',errors,requests); await b.close()}
})()

