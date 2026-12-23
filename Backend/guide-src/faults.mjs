import runtime from './fault-runtime.mjs'
import data from './fault-data.mjs'
import queue from './fault-queue.mjs'
import { cases } from './case-meta.mjs'
import { ico } from './fig.mjs'
import assert from 'node:assert/strict'

const sections=[...runtime,...data,...queue]
assert.equal(sections.length,cases.length)
sections.forEach(({blocks},i)=>{
 const v=cases[i]
 assert.equal(blocks.filter(b=>b.type==='fig').length,1)
 assert.equal(blocks.find(b=>b.type==='fig').id,v.id)
 assert.ok(blocks.filter(b=>b.type==='code').length>=2,'排查步骤不完整 '+v.name)
 assert.ok(blocks.some(b=>b.type==='table'),'缺少复测数据 '+v.name)
})
export default [{
 id:17,title:'生产故障实战案例',
 lead:'先从现象选择案例，再沿图中的证据逐项排除。六次故障与对比数字均为模拟，演练脚本可在隔离环境验证对应机制。故障仍在影响用户时，先按[事件分级](#s16-4)止损，保留时间线和关键证据。',
 sections
}]
export function caseHome(){
 return '<div class="casegrid">'+cases.map((v,i)=>
   '<a href="#s17-'+(i+1)+'">'+ico(v.icon,21)+'<div><strong>'+v.name+'</strong><span>'+v.hint+'</span></div>'+ico('arrow',15)+'</a>'
 ).join('')+'</div><p class="caseprep">命令以 Linux 与 Node.js 24 为主。执行前核对集群、命名空间、实例和时间范围。只读查询也可能增加负载。采样与压力实验请使用隔离副本，日志和诊断文件须脱敏。离线排查单见示例包的 <code>examples/runbooks/</code>。</p>'
}
export function renderCase(s,i,render,firstSample){
 const v=cases[i], last=s.blocks.findLast(b=>b.type==='table')
 const jump='<div class="caselinks"><a href="#ch17">全部案例</a><a href="#fig-'+v.id+'">排查流程</a><a href="#example-'+firstSample+'">排查命令</a><a href="#result-'+v.id+'">优化对比</a></div>'
 const max=v.max??Math.max(v.before,v.after)
 const chart='<div class="casechart" id="result-'+v.id+'"><div><strong>'+v.metric+'</strong><small>模拟对照 · '+v.scope+'</small></div>'+
   [v.before,v.after].map((n,j)=>'<div class="casebar"><span>'+(j?'优化后':'优化前')+'</span><div aria-hidden="true"><i style="width:'+(n/max*100).toFixed(2)+'%"></i></div><b>'+n+v.unit+'</b></div>').join('')+'</div>'
 return jump+s.blocks.map(b=>(b===last?chart:'')+render(b)).join('')+
  '<div class="casenext"><a href="#ch17">返回案例目录 ↑</a>'+(i<5?'<a href="#s17-'+(i+2)+'">下一例 · '+cases[i+1].name+' →</a>':'<a href="#s16-6">复盘记录模板 →</a>')+'</div>'
}
// 值班时可在终端打开单份 Markdown，保留前提、分支和回退条件。
export function addRunbooks(add){
 const cell=x=>String(x).replaceAll('|','\\|').replaceAll('\n',' ')
 const line=row=>'| '+row.map(cell).join(' | ')+' |'
 for(const [i,{title,blocks}] of sections.entries()){
   const v=cases[i]
   const labels=['止损','判断一','若否','若是，继续判断','若否','若是，执行修复','复测','未通过','通过']
   const parts=['# '+title,'第 17.'+(i+1)+' 节 · 模拟案例。执行前核对目标与权限，采样实验只在隔离环境进行。文内章节号对应 Node.js 后端生产指南。']
   for(const b of blocks){
     if(typeof b==='string')parts.push(b)
     else if(b.type==='fig')parts.push('## 排查流程\n\n'+v.flow.map(([a,d],j)=>'- **'+labels[j]+'**　'+a+'。'+d+'。').join('\n'))
     else if(b.type==='code')parts.push('### '+b.file+'\n\n```'+b.lang+'\n'+b.text.trimEnd()+'\n```')
     else if(b.type==='table')parts.push([b.heads,b.heads.map(()=>'---'),...b.rows].map(line).join('\n'))
     else if(b.type==='note')parts.push('> **'+b.title+'**　'+b.text)
     else if(b.type==='list'||b.type==='check')parts.push(b.items.map(t=>'- '+t).join('\n'))
     else if(b.type==='flow')parts.push(b.items.join(' → '))
     else throw Error('无法导出排查单 '+b.type)
   }
   add('examples/runbooks/0'+(i+1)+'-'+v.id.slice(4)+'.md',parts.join('\n\n').replace(/\[([^\]]+)\]\(#[^)]+\)/g,'$1')+'\n')
 }
}
