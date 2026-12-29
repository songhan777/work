import {readFileSync,writeFileSync} from 'node:fs'
import {cover} from './art.mjs'
import {fileURLToPath} from 'node:url'
process.chdir(fileURLToPath(new URL('.',import.meta.url)))
const read=file=>readFileSync(file,'utf8').replace(/^\uFEFF/,'').trim()
const iconPaths={
 mark:'<path d="M12 2 2 7.5 12 13l10-5.5L12 2Z" fill="currentColor" stroke="none"/><path d="m2 12 10 5.4L22 12M2 16.5 12 22l10-5.5" stroke-width="2.2"/>',
 menu:'<path d="M4 5h16M4 12h16M4 19h16"/>',
 chapters:'<path d="M9 5h12M9 12h12M9 19h12M3.5 5h.5M3.5 12H4m-.5 7H4" stroke-width="2"/>',
 terminal:'<rect x="2" y="4" width="20" height="16" rx="3"/><path d="m6 9 3 3-3 3m6 .5h5"/>',
 sun:'<circle cx="12" cy="12" r="4"/><path d="M12 2v2m0 16v2M2 12h2m16 0h2M5 5l1.5 1.5m11 11L19 19M5 19l1.5-1.5m11-11L19 5"/>',
 moon:'<path d="M20.7 14A9 9 0 0 1 10 3.4 9 9 0 1 0 20.7 14Z"/>',
 print:'<path d="M6.5 8V3h11v5m-11 9H4a2 2 0 0 1-2-2v-5a2 2 0 0 1 2-2h16a2 2 0 0 1 2 2v5a2 2 0 0 1-2 2h-2.5M6.5 14h11v7h-11Zm11-3H19"/>',
 clock:'<circle cx="12" cy="12" r="9"/><path d="M12 6.8V12l3.5 2"/>',
 book:'<path d="M2 5q5-2.2 10 .5 5-2.7 10-.5v14q-5-2.3-10 .5Q7 16.7 2 19ZM12 5.5v14"/>',
 calendar:'<rect x="3" y="5" width="18" height="16" rx="3"/><path d="M7 3v4m10-4v4M3 10h18m-13 5 3 3 5-5"/>',
 arrow:'<path d="M4 12h15m-6-6 6 6-6 6"/>',down:'<path d="M12 4v16m-6-6 6 6 6-6"/>',up:'<path d="M12 20V4m-6 6 6-6 6 6"/>',
 close:'<path d="m5 5 14 14M5 19 19 5"/>',
 copy:'<rect x="8" y="8" width="13" height="13" rx="2.5"/><path d="M16 5a2 2 0 0 0-2-2H5a2 2 0 0 0-2 2v9a2 2 0 0 0 2 2"/>',
 check:'<path d="m5 12 4 4L19 6"/>',
 bulb:'<path d="M9 17c0-4-4-4.3-4-9a7 7 0 0 1 14 0c0 4.7-4 5-4 9zm1 4h4"/>',
 code:'<path d="m7 6-6 6 6 6m10-12 6 6-6 6M14 3l-4 18"/>',
 chart:'<path d="M4 20v-6m8 6V4m8 16V9"/>',pin:'<path d="M5 4a1 1 0 0 1 1-1h12a1 1 0 0 1 1 1v17l-7-5-7 5Z"/>',
}
const ic=name=>'<svg class="ic" width="20" height="20" aria-hidden="true" viewBox="0 0 24 24" stroke="currentColor" stroke-width="1.8" fill="none" stroke-linecap="round" stroke-linejoin="round">'+iconPaths[name]+'</svg>'
const num=n=>String(n).padStart(2,'0')
const headings=[
 ['工作方式的变化','AI 改变了开发的哪一步？'],
 ['程序员的角色','动手写代码前，先把任务说清楚'],
 ['订单导出实战','从一笔零点订单，到一次可靠交付'],
 ['一天的工作安排','程序员的一天可以怎么过？'],
 ['工具与提示词','为手头的任务选工具'],
 ['人机分工','哪些事可以放心交给 AI？'],
 ['核心能力自评','哪些能力值得长期练习？'],
 ['常见误区','合并代码前，再问五个问题'],
 ['职业发展','不同阶段，练习不同的判断'],
 ['90 天行动计划','90 天行动计划']]
const flow='<figure class="flow"><figcaption>从需求到上线 <span>每一步都留一份可检查的结果</span></figcaption><ol>'+[['澄清需求','确认样表'],['设计方案','接口约定'],['拆解任务','改动范围'],['编码实现','小步补丁'],['代码审查','差异清单'],['测试排错','回归用例'],['发布维护','监控与文档']].map(([title,desc],i)=>'<li><i>'+num(i+1)+'</i><b>'+title+'</b><span>'+desc+'</span></li>').join('')+'</ol></figure>'
const lab=`<div class="lab panel"><div class="panel-heading"><h4>${ic('code')}试一试 · 零点订单算哪天？</h4><span>本地演示</span></div>
<p>库里只有一笔订单，在 6 月 2 日 00:00 付款。<span class="screen-only">切换日期条件，看看分开导出的金额。</span></p>
<div class="switches" role="group" aria-label="时间上界"><button aria-pressed="true" data-mode="closed">含结束时间 ≤</button><button aria-pressed="false" data-mode="open">不含结束时间 &lt;</button></div>
<div class="lab-grid"><div>6 月 1 日<strong id="day-one"></strong></div><div>6 月 2 日<strong id="day-two"></strong></div><div>两份合计<strong id="total"></strong></div></div>
<p id="verdict" aria-live="polite"></p>
<p class="print-only">上界包含次日零点时，分天合计 2,198 分。排除上界后，分天合计 1,099 分，和一次导出两天的结果一致。</p></div>`
const skills=['编程基础','系统设计','业务理解','需求分析','工程实践','沟通表达','AI 协作']
const demo=[4,2,3,3,4,3,2],target=[4,4,5,4,5,4,4]
const pt=(i,r)=>[200+r*Math.sin(2*i*Math.PI/7),192-r*Math.cos(2*i*Math.PI/7)].map(n=>+n.toFixed(2))
const coords=r=>skills.map((_,i)=>pt(i,typeof r=='number'?r:25*r[i]).join(',')).join(' ')
const radar=`<div class="radar panel">
<div class="panel-heading"><h4>${ic('chart')}能力练习图</h4><button class="under" id="restore">恢复示例</button></div>
<div class="radar-body"><figure>
<svg viewBox="0 0 400 365" id="chart" role="img" aria-label="七项能力自评雷达图，数值见滑块">
${[125,100,75,50,25].map(r=>'<polygon points="'+coords(r)+'" stroke="var(--line2)" fill="none"/>').join('')}
${skills.map((name,i)=>'<path stroke="var(--line2)" d="M200 192L'+pt(i,125).join(' ')+'"/><text x="'+pt(i,162)[0]+'" y="'+(pt(i,160)[1]+5)+'" text-anchor="middle" fill="currentColor" font-size="15">'+name+'</text>').join('')}
<polygon points="${coords(target)}" stroke="var(--cyan)" stroke-dasharray="5 4" fill="var(--cyan)" fill-opacity=".055" stroke-width="2"/>
<polygon id="yours" points="${coords(demo)}" stroke="var(--accent)" fill="var(--accent)" fill-opacity=".28" stroke-width="2.5"/>
${skills.map((name,i)=>'<circle class="vertex" cx="'+pt(i,demo[i]*25)[0]+'" cy="'+pt(i,demo[i]*25)[1]+'" r="4.5" fill="var(--accent)" stroke="var(--panel)" stroke-width="1.4"/>').join('')}</svg>
<figcaption><span>当前自评</span><span>练习目标</span></figcaption></figure>
<div class="scores">${skills.map((name,i)=>'<label><span>'+name+'</span><input type="range" min="1" max="5" value="'+demo[i]+'" data-target="'+target[i]+'" aria-label="'+name+'自评"><output>'+demo[i]+'</output></label>').join('')}</div></div>
<p id="advice" aria-live="polite"></p><p class="note">初始分数和目标均为主观示意，供练习选题使用，不代表行业标准。数值仅保存在本机浏览器。</p></div>`
let caseText=read('case.html').replace('<p>以下是教学场景','<p>以下是教学场景').replace('先把一份样表谈清楚','先把一份样表谈清楚').replace('这两个问题能让财务和开发在写第一行代码前就看见同一个结果。</p>','这两个问题能让财务和开发在写第一行代码前就看见同一个结果。</p>'+flow)
.replace('这个条件也会选中零点那笔订单','这个条件<a href="https://www.postgresql.org/docs/current/functions-comparison.html">也会选中零点那笔订单</a>').replace('<p>修复时直接排除上界。',lab+'<p>修复时直接排除上界。')
.replace('调用方已完成授权','查询使用<a href="https://cheatsheetseries.owasp.org/cheatsheets/SQL_Injection_Prevention_Cheat_Sheet.html">参数绑定</a>。调用方已完成授权')
.replace('再逐步开放。','再逐步开放。记录导出次数、失败比例和响应时间，检查其他订单查询是否变慢。')
.replace('先关闭导出入口','通过预先验证的功能开关停用导出接口和入口')
const planStatus=`<div class="plan-status panel"><div class="panel-heading"><h4>${ic('calendar')}我的行动清单</h4><strong id="count">0 / 12</strong></div><progress aria-label="行动计划完成度" value="0" max="12"></progress><p class="note" id="save-tip">勾选后自动保存在本机浏览器，换浏览器或移动文件可能无法读取原进度。</p></div>`
const split=n=>read(n+'.html').split('<!-- split -->')
const raw=[...split('opening'),caseText,...split('work'),...split('skills'),read('career.html'),read('plan.html').replace('<div class="phase">',planStatus+'<div class="phase">')]
export { read, iconPaths, ic, num, headings, flow, lab, radar, raw }
