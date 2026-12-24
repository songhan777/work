function esc(s) {
  return String(s).replace(/[&<>"']/g, c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]))
}
function check(ok,msg) { if (!ok) throw new Error(msg) }
function int(x,min,max,label='数值') {
  const s=String(x).trim(), n=Number(s)
  check(/^[+-]?\d+$/.test(s)&&Number.isSafeInteger(n)&&n>=min&&n<=max,
        label+'应为 '+min+' 到 '+max+' 之间的整数。')
  return n
}
function nums(x,maxLen=16,min=-99,max=99,allowEmpty=false) {
  const s=String(x).trim()
  if(!s&&allowEmpty)return []
  check(s.length,'请输入一组整数。')
  const a=s.split(/\s*[,，]\s*|\s+/)
  check(a.length<=maxLen,'请将输入限制在 '+maxLen+' 个数以内。')
  return a.map(n=>int(n,min,max))
}
function row(label,values,hot=[],done=[],dim=[],indexed=false) {
  return `<div class="ar-row">${label?'<div class="ar-label">'+esc(label)+'</div>':''}<div class="ar-list">${values.length?Array.from(values,(v,i)=>`<span class="ar-cell ${hot.includes(i)?'hot':done.includes(i)?'done':dim.includes(i)?'dim':''}">${indexed?'<small>'+i+'</small>':''}${esc(v??'·')}</span>`).join(''):'<span class="ar-empty">∅</span>'}</div></div>`
}
function grid(cols,rows,hot=[],done=[]) {
  const hit=(cells,i,j)=>cells.some(([a,b])=>a===i&&b===j)
  return '<div class="ar-grid"><table><thead><tr>'+cols.map(c=>'<th>'+esc(c)+'</th>').join('')+
  '</tr></thead><tbody>'+rows.map((r,i)=>'<tr>'+r.map((v,j)=>`<td class="${hit(hot,i,j)?'hot':hit(done,i,j)?'done':''}">${esc(v??'·')}</td>`).join('')+'</tr>').join('')+'</tbody></table></div>'
}
function svg(w,h,body,label='算法示意图') {
  return `<svg class="ar-svg" width="${w}" style="min-height:${Math.round(h*.80)}px" height="${h}" viewBox="0 0 ${w} ${h}" xmlns="http://www.w3.org/2000/svg" role="img" aria-label="${esc(label)}" fill="#163349" font-size="14" text-anchor="middle">${body}</svg>`
}
const labs=[]
function add(d){
  check(/^[a-zA-Z0-9-]+$/.test(d.id)&&!labs.some(x=>x.id===d.id),'演示 ID 冲突 '+d.id)
  d.code=d.code.trim()
  d.lines=d.code.split('\n')
  d.defaults=d.fields.map(f=>String(f[2]))
  labs.push(d)
}
function trace(d,values) {
  const frames=[]
  check(values.length===d.fields.length,'请填写全部参数。')
  const v=Object.fromEntries(d.fields.map(([k],i)=>[k,String(values[i])]))
  check(values.every(s=>String(s).length<=320),'每项请控制在 320 个字符以内。')
  d.run(v,(line,msg,stats,html)=>{
    const lines=[...new Set([line].flat())].sort((a,b)=>a-b)
    check(lines.length && lines.every(i=>Number.isInteger(i)&&i>=1&&i<=d.lines.length),'演示代码行号越界 '+d.id+' '+lines)
    check(frames.length<500,'本次展开超过 500 步，请缩短输入或减少任务数。')
    check(typeof html==='string'&&html.length&&msg,'没有可用步骤。')
    frames.push({lines,msg:String(msg),stats:Object.entries(stats).map(([k,s])=>[k,String(s)]),html})
  })
  check(frames.length>0,'此输入未产生可执行的步骤。')
  return frames
}

