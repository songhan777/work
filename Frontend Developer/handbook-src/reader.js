(() => {
  const $=s=>document.querySelector(s), all=s=>[...document.querySelectorAll(s)]
  const menu=$('#menu'), side=$('#side'), field=$('#search'), result=$('#result')
  const entries=all('h2[id],h3[id]').map(h=>{
    const contents=[h.textContent]
    let el=h.nextElementSibling
    while(el && !el.matches('h2,h3')){
      if (!el.matches('[data-lab]')) contents.push(el.textContent)
      el=el.nextElementSibling
    }
    return {h,txt:contents.join(' ').replace(/\s+/g,' '),link:$('nav a[href="#'+h.id+'"]')}
  })
  function show(on){
    menu.setAttribute('aria-expanded', String(on))
    side.classList.toggle('open',on)
  }
  menu.onclick=()=>show(!side.classList.contains('open'))
  side.addEventListener('click',ev=>{if(ev.target.closest('a'))show(false)})
  $('#print').onclick=()=>window.print()
  field.oninput=()=>{
    const term=field.value.trim().toLowerCase()
    result.replaceChildren()
    $('nav').hidden=Boolean(term)
    if(!term)return
    let n=0
    for(const e of entries){
      const i=e.txt.toLowerCase().indexOf(term)
      if(i<0)continue
      const a=document.createElement('a')
      a.href='#'+e.h.id
      const b=document.createElement('strong')
      b.textContent=e.h.innerText
      const s=document.createElement('div')
      s.textContent=(i>13?'…':'')+e.txt.slice(Math.max(0,i-13),i+term.length+29)+'…'
      a.append(b,s)
      result.append(a)
      n++
    }
    const p=document.createElement('p')
    p.textContent=n?'在 '+n+' 个小节中找到匹配':'没有匹配，试试更短的关键词'
    result.prepend(p)
  }
  document.addEventListener('keydown',e=>{
    if(e.key==='/' && document.activeElement!==field){
      e.preventDefault();show(true);field.focus();field.select()
    }else if(e.key==='Escape'){show(false);field.blur()}
  })
  all('.copy').forEach(button=>button.onclick=async()=>{
    const c=button.parentElement.nextElementSibling.querySelector('code')
    try{await navigator.clipboard.writeText(c.textContent);button.textContent='已复制'}
    catch{
      const range=document.createRange()
      range.selectNodeContents(c)
      getSelection().removeAllRanges()
      getSelection().addRange(range)
      button.textContent='已选中，请手动复制'
    }
    setTimeout(()=>button.textContent='复制代码',2200)
  })
  let current=null,waiting=false
  const update=()=>{
    waiting=false
    const v=scrollY/Math.max(1,document.documentElement.scrollHeight-innerHeight)
    $('header i').style.width=(v*100)+'%'
    const now=entries.findLast(e=>e.h.getBoundingClientRect().top<130)
    if(now!==current){
      current?.link?.classList.remove('active')
      current=now
      now?.link?.classList.add('active')
      if(now?.link&&!$('nav').hidden&&!side.matches(':hover')){
        const y=now.link.getBoundingClientRect().top-side.getBoundingClientRect().top
        if(y<80||y>side.clientHeight-50)side.scrollTop+=y-150
      }
    }
  }
  addEventListener('scroll',()=>{if(!waiting){waiting=true;requestAnimationFrame(update)}},{passive:true})
  update()
})()

