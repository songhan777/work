;(()=>{
  'use strict'
  const root=document.getElementById('bench')
  if(!root||root.dataset.deskReady)return
  root.dataset.deskReady='true'
  const $=(s,r=root)=>r.querySelector(s), all=(s,r=root)=>Array.from(r.querySelectorAll(s))
  const paths={
    prompts:'M5 4h14a2 2 0 0 1 2 2v12a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V6a2 2 0 0 1 2-2ZM7 9l3 3-3 3m6 0h4',
    preflight:'M15 5h3a2 2 0 0 1 2 2v13H4V7a2 2 0 0 1 2-2h3m0-2h6v4H9zM8 13l3 3 5-6',
    snips:'M7 6 1.5 12 7 18m10-12 5.5 6-5.5 6M14 3l-4 18',
    gloss:'M3 6a10 10 0 0 1 9 0 10 10 0 0 1 9 0v13a10 10 0 0 0-9 0 10 10 0 0 0-9 0ZM12 6v13',
    refs:'M4 4v16M8 4v16M12 6v14m3-15 5 15',
    calc:'M5 3h14v18H5zM8 7h8M9 11h.4m5.2 0h.4M9 14h.4m5.2 0h.4M9 17h.4m5.2 0h.4',
    lab:'M8 3h8m-7 0v7L3 19a1.3 1.3 0 0 0 1.2 2h15.6a1.3 1.3 0 0 0 1.2-2l-6-9V3M7 14h10',
    atlas:'M3 9h6v6H3zm12-6h6v6h-6zm0 12h6v6h-6zM9 12h3V6h3m-3 6v6h3',
    radar:'m12 2 10 7-4 12H6L2 9zM2 9l10 3 10-3M6 21l6-9 6 9m-6-9V2',
    plan:'M3 6h18v15H3zM8 3v5m8-5v5M3 11h18M7 15h3m4 0h3',
    arrow:'M5 19 19 5M7 5h12v12',
    search:'M16.8 16.8 22 22M19 11a8 8 0 1 1-16 0 8 8 0 0 1 16 0',
    undo:'M3 10h5M3 10V5m0 5a9 9 0 1 1 1 7',
    edit:'M4 16 17 3l4 4L8 20l-5 1ZM14 6l4 4M12 21h9',
    prior:'M15 5l-7 7 7 7',
    next:'M9 5l7 7-7 7'
  }
  const icon=k=>'<svg class="dw-icon dw-'+(k==='search'?'magnifier':k)+'" viewBox="0 0 24 24" aria-hidden="true" stroke="currentColor" stroke-width="1.7" fill="none" stroke-linecap="round" stroke-linejoin="round"><path d="'+paths[k]+'"/></svg>'
  const title=$('.alt-head'),side=$('.shelf'),links=$('.bench-links'),list=$('#prompt-list')
  if(!title||!side||!list||!links)return
  $('h2',title).textContent='开发工具箱'
  $('.kicker',title).innerHTML='<i></i>实战工具 <span>/</span> DEVELOPER TOOLS'
  const blueprint='<svg aria-hidden="true" class="dw-blueprint" viewBox="0 0 352 140" fill="none" stroke="currentColor" stroke-width="1.15" stroke-linejoin="round" stroke-linecap="round">'+
  '<g opacity=".24" stroke-dasharray="3 4"><path d="m21 86 160-80 151 75-143 55zM53 32l192 96M108 123l205-103M170 0v137M60 112h245"/></g>'+
  '<path d="M14 68h60l22 11m9-56 23 12m138 61 19 10h48m-29-77-21 10h-16" opacity=".64"/>'+
  '<path d="m79 80 106-51 91 44v14l-106 49-91-43z" fill="var(--panel)"/>'+
  '<path d="m79 80 91 44 106-51v14l-106 49-91-43z" fill="var(--a20)"/>'+
  '<path d="M170 124v12m-79-46 17 8m5 2 5 3m76 13 65-31" stroke-width="2"/>'+
  '<path d="m79 60 106-51 91 44v10l-106 51-91-44z" fill="var(--panel)"/>'+
  '<path d="m79 60 91 44 106-51v10l-106 51-91-44z" fill="currentColor"/>'+
  '<g transform="matrix(1 .48 -1 .48 186 16)"><rect width="76" height="92" rx="3" fill="var(--a10)"/><path d="M0 12h76M6 6h2m5 0h2m5 0h2" stroke-width="2"/>'+
  '<path d="m27 26-9 8 9 8m20-16 9 8-9 8m-7-18-6 20" stroke-width="3.6"/>'+
  '<path d="M12 55h21m6 0h26M12 63h30m6 0h16M12 71h10m6 0h30M12 79h28" stroke-width="2.7" opacity=".79"/></g>'+
  '<path d="m37 97 17-8 17 8v17l-17 8-17-8z" fill="var(--panel)"/><path d="m37 97 17 8 17-8m-17 8v17"/><path d="m54 105 17-8v17l-17 8" fill="currentColor"/>'+
  '<g stroke="var(--dw-signal)"><path d="m253 22 17-8 17 8v17l-17 8-17-8z" fill="var(--panel)"/><path d="m253 22 17 8 17-8m-17 8v17"/><path d="m270 30 17-8v17l-17 8" fill="var(--dw-signal)"/><circle cx="14" cy="68" r="3" fill="var(--dw-signal)"/></g>'+
  '<path d="M64 29h12m-6-6v12m232 40h10m-5-5v10m-76 43h7m-3.5-3.5v7"/><circle cx="333" cy="106" r="3" fill="var(--panel)"/></svg>'
  title.insertAdjacentHTML('beforeend',blueprint)
  const access=document.createElement('div')
  access.className='dw-access'
  access.append(...side.children)
  $('h4',access).textContent='练习入口'
  all('a,button',access).forEach(el=>{
    el.insertAdjacentHTML('afterbegin',icon(el.dataset.deep||'plan'))
    el.insertAdjacentHTML('beforeend',icon('arrow'))
  })
  const tools=all('[data-tool]',links),sections=tools.map(b=>$('#'+b.dataset.tool))
  links.setAttribute('aria-label','工具索引')
  links.setAttribute('role','group')
  side.setAttribute('aria-label','工作台导航')
  for(const [i,b] of tools.entries()){
    b.insertAdjacentHTML('afterbegin',icon(b.dataset.tool))
    const h=$('h3',sections[i])
    h.insertAdjacentHTML('afterbegin','<span class="dw-order" aria-hidden="true">0'+(i+1)+'</span>')
  }
  side.append(links,access)
  let frame
  function locate(){
    frame=null
    if(!root.offsetHeight)return
    const top=Number.parseFloat(getComputedStyle(document.documentElement).getPropertyValue('--head'))||75
    let current=0
    sections.forEach((el,i)=>{if(el.getBoundingClientRect().top<top+100)current=i})
    if(window.scrollY+innerHeight>=document.documentElement.scrollHeight-2)current=tools.length-1
    tools.forEach((el,i)=>i===current?el.setAttribute('aria-current','location'):el.removeAttribute('aria-current'))
  }
  function track(){if(!frame)frame=requestAnimationFrame(locate)}
  document.addEventListener('shown.bs.tab',track)
  addEventListener('scroll',track,{passive:true})
  addEventListener('resize',track,{passive:true})
  track()
  for(const field of [$('#p-query'),$('#term-search')]){
    const outer=document.createElement('div')
    outer.className='dw-search'
    field.before(outer)
    outer.innerHTML=icon('search')
    outer.append(field)
  }
  const wide=matchMedia('(min-width:741px)')
  function metric(item){
    const area=$('textarea',item)
    const out=$('.dw-metric',item)
    if(area&&out)out.textContent=Array.from(area.value).length+' 字符'
  }
  function decorate(){
    const editors=all('.editor',list),entries=editors.filter(e=>e.open)
    if(!editors.length)return
    const active=entries.at(-1)||editors[0]
    editors.forEach((el,i)=>{
      if(wide.matches)el.open=el===active
      if(el.dataset.enhanced)return
      el.dataset.enhanced='1'
      const index=Number(el.id.slice(2)),summary=$('summary',el),editor=$('.edit-body',el),controls=$('.edit-controls',editor)
      const name=summary.firstChild.textContent
      const span=document.createElement('span')
      span.className='dw-label'
      span.textContent=name
      summary.firstChild.replaceWith(span)
      summary.insertAdjacentHTML('afterbegin','<span aria-hidden="true" class="dw-index">'+String(index+1).padStart(2,'0')+'</span>')
      const context=document.createElement('div')
      context.className='dw-context'
      const strong=document.createElement('strong')
      strong.textContent=name
      context.innerHTML=icon('edit')
      context.append(strong)
      context.insertAdjacentHTML('beforeend','<span class="dw-metric"></span>')
      editor.prepend(context)
      const nav=document.createElement('div')
      nav.className='dw-switch'
      if(editors.length>1){
        for(const [k,label,m] of [['prior','上一个模板',-1],['next','下一个模板',1]]){
          const button=document.createElement('button')
          button.type='button'
          button.title=label;button.setAttribute('aria-label',label)
          button.innerHTML=icon(k)
          button.onclick=()=>{
            const next=editors[(i+m+editors.length)%editors.length]
            next.open=true
            el.open=false
            $('textarea',next).focus({preventScroll:true})
            if(!wide.matches)next.scrollIntoView({block:'start',behavior:'instant'})
          }
          nav.append(button)
        }
      }
      context.append(nav)
      $('[data-undo]',controls).insertAdjacentHTML('afterbegin',icon('undo'))
      metric(el)
    })
  }
  window.deskV3Refresh=decorate
  decorate()
  wide.addEventListener('change',decorate)
  new MutationObserver(decorate).observe(list,{childList:true})
  list.addEventListener('click',e=>{
    const summary=e.target.closest('summary')
    if(!summary||!wide.matches)return
    e.preventDefault()
    const current=summary.closest('.editor')
    for(const entry of all('.editor',list))entry.open=entry===current
  })
  list.addEventListener('input',e=>{if(e.target.matches('textarea'))metric(e.target.closest('.editor'))})
  document.addEventListener('close',()=>{for(const editor of all('.editor',list))metric(editor)},true)
  const prep=$('#preflight-stat'),progress=document.createElement('progress')
  progress.setAttribute('aria-label','交付检查完成度')
  progress.className='dw-progress'
  const meter=()=>{progress.max=all('[data-prep]').length||6;progress.value=all('[data-prep]:checked').length}
  $('#checklist').before(progress)
  new MutationObserver(meter).observe(prep,{childList:true,characterData:true,subtree:true})
  meter()
  const refs=all('.source-links a')
  const titles={
    '读原论文':'GitHub Copilot 编程任务对照实验',
    '读研究报告':'METR 开源项目维护效率实验',
    '2026 年 2 月的后续说明':'METR 后续研究与样本偏差',
    '也会选中零点那笔订单':'PostgreSQL 区间比较与 BETWEEN',
    '参数绑定':'OWASP 参数化查询指南'
  }
  for(const a of refs){
    const label=a.firstChild
    if(label?.nodeType===Node.TEXT_NODE&&titles[label.textContent.trim()])label.textContent=titles[label.textContent.trim()]
  }
  const filter=document.createElement('div')
  filter.className='dw-search'
  filter.innerHTML=icon('search')+'<input type="search" aria-label="筛选参考资料" placeholder="搜索文档标题或来源域名">'
  $('.source-links').before(filter)
  const empty=document.createElement('p')
  empty.className='muted'
  empty.textContent='没有找到这份资料，请试试其他关键词。'
  empty.hidden=true;$('.source-links').after(empty)
  function searchRefs(q){
    const words=q.toLowerCase().trim().split(/\s+/)
    let count=0
    for(const a of refs){
      a.hidden=!words.every(w=>a.textContent.toLowerCase().includes(w))
      if(!a.hidden)count++
    }
    empty.hidden=!!count
  }
  const query=$('input',filter)
  query.oninput=()=>searchRefs(query.value)
  document.addEventListener('click',e=>{
    if(query.value&&e.target.closest('[data-hit]')){
      query.value=''
      searchRefs('')
    }
  },true)
})()
