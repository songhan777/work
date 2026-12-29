function hubCounts(){
 return [['学完章节',count(S.done),10],['答对题目',totalRight(),20],['动手练习',count(S.practice),10],['行动计划',S.checks.length,12]].map(([name,n,max])=>`<div><span>${name}</span><strong>${n}<small> / ${max}</small></strong><progress value="${n}" max="${max}" aria-label="${name}"></progress></div>`).join('')
}
function refreshHubNumbers(){
 if(!$('#hubStats'))return
 $('#hubStats').innerHTML=hubCounts()
 $('#wrong-total').textContent=missing().length
}
function hub(tab='cards',selected=null){
 const ids={cards:'复习卡',wrong:'错题',notes:'笔记',saved:'收藏'}
 showDialog('我的学习',`<div class="hubStats" id="hubStats">${hubCounts()}</div>
 <div class="subtabs">${Object.keys(ids).map(k=>`<button aria-pressed="${tab===k}" data-hub="${k}">${ids[k]} <span ${k==='wrong'?'id="wrong-total"':''}>${{cards:due().length,wrong:missing().length,notes:S.notes.filter(s=>s.trim()).length,saved:count(S.saved)}[k]}</span></button>`).join('')}</div>
 <div id="hub-main"></div>
 <div class="backups"><span>${barMsg()}</span><div><button id="export">导出记录</button><button id="import">导入记录</button><button class="danger" id="reset">重置</button></div></div>`,'wide')
 $$('[data-hub]',body).forEach(b=>b.onclick=()=>hub(b.dataset.hub))
 const panel=$('#hub-main')
 if(tab==='cards')renderCard(selected)
 if(tab==='wrong'){
  const wrong=missing(),history=S.miss.map((x,i)=>x>0&&correct(i)?i:-1).filter(i=>i!==-1)
  panel.innerHTML=`<p class="muted">${wrong.length?'重新作答后会更新原章节的结果。':'暂无待订正题目。每章末尾都有两道自测题。'}</p>${wrong.map(id=>`<div class="q-review"><div class="question" data-q="${id}"></div><a href="#ch${Math.floor(id/2)+1}">回看本章 ↗</a></div>`).join('')}${history.length?'<h4>已订正</h4>':''}${history.map(id=>`<button class="archive" data-arch="${id}">${esc(questions[id].q)} <small>曾答错 ${S.miss[id]} 次 · 再练</small></button>`).join('')}`
  $$('.question',panel).forEach(el=>renderQ(el,+el.dataset.q,true))
  $$('[data-arch]',panel).forEach(b=>b.onclick=()=>{const div=document.createElement('div');div.className='question';b.replaceWith(div);renderQ(div,+b.dataset.arch,true)})
 }
 if(tab==='notes'||tab==='saved'){
  const list=headings.map((h,i)=>tab==='notes'?!S.notes[i].trim()?'':`<div class="record"><a href="#ch${i+1}">${num(i+1)}　${h[0]}</a><button class="lite" data-edit="${i}">编辑笔记</button><p>${esc(S.notes[i])}</p></div>`:!S.saved[i]?'':`<div class="record"><a href="#ch${i+1}">${num(i+1)}　${h[1]}</a><button class="lite" data-book="${i}">取消收藏</button><p>${esc(lessons[i].gist)}</p></div>`).join('')
  panel.innerHTML=list||`<p class="muted">在章节标题旁点击${tab==='notes'?'铅笔图标即可写笔记。':'书签图标即可收藏。'}</p>`
 }
 $('#export').onclick=download
 $('#import').onclick=()=>$('#import-study').click()
 $('#reset').onclick=()=>confirmAction('重置本指南的学习记录？','将清空章节完成状态、笔记、收藏、题目、复习、模板、勾选、自评和偏好设置，包括从原版读入的进度。可先取消并导出备份。',()=>applyData(defaults(),'学习记录已重置'),()=>hub(tab))
}
function renderCard(selected){
 const p=$('#hub-main'),list=due(),idx=selected??list[0],steps=[1,3,7,14,30]
 const picker=`<div class="card-nums">${lessons.map((l,i)=>`<button title="${esc(headings[i][0])}" data-card="${i}" aria-pressed="${idx===i}" class="${list.includes(i)?'due':''}">${num(i+1)}</button>`).join('')}</div>`
 if(idx===undefined){
  const first=Math.min(...S.reviews.map(r=>r.due))
  p.innerHTML=`<div class="recall"><h3>今天的复习已完成</h3><p>下次复习从 ${new Date(first).toLocaleDateString('zh-CN')} 开始。也可以点选下面的章节提前练习。</p></div>${picker}`
 }else{
  const [front,answer]=lessons[idx].card,entry=S.reviews[idx],delay=steps[Math.min(entry.stage,4)]
  p.innerHTML=`<div class="recall"><div class="eyeline">${num(idx+1)} / ${headings[idx][0]}　·　${list.includes(idx)?'待复习':'已安排 '+new Date(entry.due).toLocaleDateString('zh-CN')}</div><h3>${esc(front)}</h3>
  <button class="solid" id="flip">查看答案</button>
  <div id="answer" hidden><p>${esc(answer)}</p><div class="rates"><button class="lite" data-rate="0">再想想 · 10 分钟后</button><button class="solid" data-rate="1">记住了 · ${delay} 天后</button></div></div></div>${picker}<p class="muted">先回想，再翻看答案。答对后按 1、3、7、14、30 天的间隔复习。再次打开指南即可查看到期卡片。</p>`
  $('#flip').onclick=()=>{$('#flip').hidden=true;$('#answer').hidden=false;pulse($('#answer'));$('[data-rate]').focus({preventScroll:true})}
  $$('[data-rate]').forEach(b=>b.onclick=()=>{
   const good=b.dataset.rate==='1'
   S.reviews[idx]={stage:good?Math.min(5,entry.stage+1):0,due:Date.now()+(good?delay*86400000:600000)}
   persist();hub('cards')
  })
 }
 $$('[data-card]',p).forEach(b=>b.onclick=()=>renderCard(+b.dataset.card))
}
function download(){
 persist()
 const file=new Blob([JSON.stringify({product:'ai-programmer-guide',savedAt:new Date().toISOString(),study:S},null,2)],{type:'application/json'})
 const a=document.createElement('a')
 a.href=URL.createObjectURL(file);a.download='AI开发指南-学习记录-'+new Date().toISOString().slice(0,10)+'.json'
 document.body.append(a);a.click();a.remove();setTimeout(()=>URL.revokeObjectURL(a.href),5000)
}
function confirmAction(title,text,confirm,cancel=()=>dlg.close()){
 showDialog(title,`<p>${esc(text)}</p><div class="confirm"><button id="cancel" class="lite">取消</button><button id="approve" class="solid">确认操作</button></div>`,'narrow')
 $('#cancel').onclick=cancel;$('#approve').onclick=confirm;$('#cancel').focus()
}
$('#import-study').addEventListener('change',async e=>{
 const file=e.target.files[0];e.target.value=''
 if(!file)return
 try{
  ok(file.size<2000000);const d=JSON.parse(await file.text());ok(d.product==='ai-programmer-guide')
  const parsed=validate(d.study)
  confirmAction('用备份替换本地记录？','将恢复 '+count(parsed.done)+' 个已学章节、'+parsed.notes.filter(x=>x.trim()).length+' 份笔记和 '+parsed.checks.length+' 项行动记录，本地同类数据将被覆盖。',()=>applyData(parsed,'已恢复学习记录'),()=>hub())
 }catch{notify('文件无效。请使用从本指南导出的 JSON 备份。')}
})
function applyData(parsed,msg){
 S=parsed;clearTimeout(posTimer);persist();appearance();resetInputs();refreshChart(false);dlg.close()
 $('#p-query').value='';$('#p-category').value='';renderPrompts()
 const pos=S.pos
 setMode(S.mode);push('#'+S.mode)
 if(S.mode==='study'&&pos)restore(pos)
 else topPage()
 notify(msg)
}
function settings(){
 showDialog('阅读设置',`<div class="setting-row"><strong>正文字号</strong><div class="seg">${['小','标准','大','特大'].map((x,i)=>`<button data-fs="${i}" aria-pressed="${i===S.size}">${x}</button>`).join('')}</div></div>
 <label class="setting-row"><span>浅色主题</span><input type="checkbox" id="light" ${S.theme==='light'?'checked':''}></label>
 <label class="setting-row"><span>专注阅读 <small>系统学习时隐藏封面和侧边栏</small></span><input type="checkbox" id="focus" ${S.focus?'checked':''}></label>
 <label class="setting-row"><span>界面动效 <small>${prefers.matches?'系统已启用减少动态效果':'跟随系统的减少动态效果偏好'}</small></span><input type="checkbox" id="motion" ${S.motion?'checked':''}></label>
 <button class="setting-row" id="print-all">${ic('print')} 打印完整指南 / 另存为 PDF ${ic('arrow')}</button>
 <button class="setting-row" data-open="hub">${ic('learn')} 学习记录与备份 ${ic('arrow')}</button>
 <p class="muted">单文件离线版。记录仅保存在本机当前浏览器，移动文件、换用浏览器或清理数据前请先导出备份。模板和笔记请勿填写密钥或客户资料。</p>`,'narrow')
 function change(){
  const pos=getPos()
  appearance();persist()
  if(mode==='study'&&pos)restore(pos)
  else if(mode==='study')topPage()
 }
 $$('[data-fs]').forEach(b=>b.onclick=()=>{S.size=+b.dataset.fs;change();$$('[data-fs]').forEach(x=>x.setAttribute('aria-pressed',x===b))})
 $('#light').onchange=e=>{S.theme=e.target.checked?'light':'dark';change()}
 $('#focus').onchange=e=>{S.focus=e.target.checked;change()}
 $('#motion').onchange=e=>{S.motion=e.target.checked;change()}
 $('#print-all').onclick=()=>{dlg.close();printAll()}
}
const searchRows=[]
function indexText(){
 for(const [i,ch] of chapterEls.entries()){
  const recent=new Set()
  for(const el of $$('h2,h3,h4,.goal,p,li,tr,dt,dd,summary,.task,.at-step,pre,.question,.practice label,.further',ch)){
   if(el.closest('.question')||el.closest('.at-step')&&!el.matches('.at-step')||el.matches('.print-only')||el.closest('li')&&!el.matches('li'))continue
   const text=el.textContent.trim().replace(/\s+/g,' ')
   if(text.length<2||recent.has(text))continue
   recent.add(text);searchRows.push({i,el,text})
  }
  searchRows.push({i,el:$('.practice',ch),text:lessons[i].try})
  lessons[i].quiz.forEach((q,j)=>searchRows.push({i,el:questionsEls[2*i+j],text:q.q+' '+q.a.join(' ')+' '+q.why}))
  searchRows.push({i,el:$('#brief'+i),text:lessons[i].gist+' '+lessons[i].trap+' '+lessons[i].tip,view:'fast'})
  searchRows.push({i,el:null,text:lessons[i].card.join(' '),view:'cards'})
 }
 for(const el of $$('#bench #terms details,#preflight .task,#refs a,#snips pre'))searchRows.push({el,text:el.textContent,view:'bench'})
}
function search(){
 showDialog('全文搜索',`<input type="search" id="query" placeholder="搜索知识点、代码、术语和笔记" aria-label="搜索全文" autocomplete="off"><div id="results" aria-live="polite"></div>`,'wide')
 const input=$('#query'),out=$('#results')
 function run(){
  const val=input.value.trim().toLowerCase()
  if(!val){out.innerHTML='<p class="muted">常用关键词</p><div class="suggest">'+['零点','权限','Agent','MCP','上下文','代码审查','CI/CD','成本','90 天'].map(x=>'<button class="lite">'+x+'</button>').join('')+'</div>'
   $$('button',out).forEach(b=>b.onclick=()=>{input.value=b.textContent;run();input.focus()});return}
  const words=val.split(/\s+/).slice(0,8)
  const rows=[...searchRows,...S.notes.map((text,i)=>({text,i,view:'notes'})),...S.edits.map((text,i)=>({text:text||'',i,view:'edits'}))]
  const results=rows.filter(o=>words.every(w=>o.text.toLowerCase().includes(w)))
  out.innerHTML=`<p class="muted">${results.length?results.length+' 条结果':'没有匹配内容，试试缩短关键词。'}</p>`+results.map(({i,text,view},j)=>{
   const ix=text.toLowerCase().indexOf(words[0]),start=Math.max(0,ix-30)
   const name=({notes:'学习笔记',edits:'我的模板',cards:'复习卡',fast:'快速阅读',bench:'实战工具'})[view]||num(i+1)+' · '+headings[i][0]
   return `<button class="hit" data-hit="${j}"><small>${name}</small><span>${start?'…':''}${esc(text.slice(start,ix))}<mark>${esc(text.slice(ix,ix+words[0].length))}</mark>${esc(text.slice(ix+words[0].length,ix+88))}${text.length>ix+88?'…':''}</span></button>`
  }).join('')
  $$('[data-hit]',out).forEach(b=>b.onclick=()=>{
   const {el,i,view}=results[+b.dataset.hit]
   if(view==='notes')return notePanel(i)
   if(view==='cards')return hub('cards',i)
   if(view==='edits')return jumpPrompt(i)
   dlg.close()
   if(view==='bench')filterTerms('')
   reveal(el,view||'study')
  })
 }
 input.oninput=run
 input.onkeydown=e=>{if(e.key==='Enter'&&!e.isComposing)$('.hit',out)?.click()}
 run();input.focus()
}
function panel(which){
 if(which==='quizzes'){
  showDialog('章节自测','<p class="muted">每章 2 题。选择章节直接作答，已答错的题目可在“我的学习”中复习。</p>'+headings.map(([name],i)=>'<button class="setting-row go-quiz" data-chapter="'+i+'"><strong>'+num(i+1)+'　'+name+'</strong><span>答对 '+[2*i,2*i+1].filter(correct).length+' / 2</span></button>').join(''),'narrow')
  $$('.go-quiz').forEach(b=>b.onclick=()=>reveal(questionsEls[+b.dataset.chapter*2]))
 }
 if(which==='settings')settings()
 if(which==='toc')showDialog('章节目录',$('aside .toc-list').outerHTML+'<button class="lite" data-open="map">查看知识地图</button>','menu')
 if(which==='map')showDialog('知识地图','<p class="muted">点击章节进入正文，带勾的章节已经学完。</p>'+$('#map-template').innerHTML,'wide')
 if(which==='hub'||which==='cards')hub()
 if(which==='search')search()
 if(which==='credits')showDialog('开源组件与许可',$('#credits').innerHTML)
 $$('[data-route]').forEach(x=>x.classList.toggle('learned',S.done[+x.dataset.route]))
}

