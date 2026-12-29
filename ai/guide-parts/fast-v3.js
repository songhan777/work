;(()=>{
"use strict";
const view=document.querySelector('#fast');
if(!view || view.dataset.digest==='v3')return;
const all=(s,r=view)=>Array.from(r.querySelectorAll(s)),one=(s,r=view)=>r.querySelector(s);
const cover=one('.alt-head'),nav=one('.route'),sections=all('.quick'),anchors=all('a[data-route]',nav);
if(!cover || !nav || sections.length!==10 || anchors.length!==10)return;
view.dataset.digest='v3';
const symbol=shape=>'<svg class="fq-ic" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="'+shape+'"/></svg>';
const marker=['M10 7a3 3 0 1 0-6 0 3 3 0 0 0 6 0Zm-8 12v-2a5 5 0 0 1 10 0v2M14 6h7v7h-7zM15 17h5','M3 7l9-5 9 5v10l-9 5-9-5V7Zm0 0 9 5 9-5m-9 5v10M7 5l9 5','m3 7 5 1-1-5M4 7a9 9 0 1 1-1 9M8 12l3 3 5-6','M3 19l7-8 4 4L22 5m-7 0h7v7'];
const tags=['交付效率','需求澄清','边界验证','日程安排','工具选择','人机分工','能力自评','风险复核','职业发展','行动计划'];
const highlights=['相同标准验收','输入输出、已有约束、暂不改动的范围与完成条件','含起点、排除终点','下班前留下未测路径和下一步','独立编写验收样例','访问权限、业务规则和发布','一份别人能重现的测试','转成可重复的检查','把一次疏漏变成团队检查','把常用规则和检查留在项目里'];
const wrapText=(el,s,tag)=>{
 const node=Array.from(el.childNodes).find(n=>n.nodeType===3&&n.textContent.includes(s));
 if(!node)return;
 const t=node.splitText(node.textContent.indexOf(s));t.splitText(s.length);
 const w=document.createElement(tag);t.replaceWith(w);w.append(t);
};
const mast=one('h2',cover);
wrapText(mast,'十个关键判断','span');
wrapText(one('p',cover),'遇到不确定的地方，可以随时回到对应章节做练习。','span');
cover.insertAdjacentHTML('beforeend',`<svg aria-hidden="true" class="fq-print" viewBox="0 0 520 265" fill="none">
 <defs>
  <linearGradient id="fq-paper" x1=".12" y1="0" x2=".79" y2=".81"><stop stop-color="#f7fcff"/><stop offset=".45" stop-color="#e2ecff"/><stop offset="1" stop-color="#adcafe"/></linearGradient>
  <linearGradient id="fq-wing" x1=".3" y1="1" x2=".5" y2="0"><stop stop-color="#e0efff"/><stop offset=".48" stop-color="white"/><stop offset="1" stop-color="#ecf3ff"/></linearGradient>
  <linearGradient id="fq-channel" x2="1" y2=".7"><stop stop-color="#4462c9"/><stop offset=".4" stop-color="#718ddc"/><stop offset="1" stop-color="#d4e5ff"/></linearGradient>
  <linearGradient id="fq-fold" x2=".3" y2=".9"><stop stop-color="#c6e1ff"/><stop offset="1" stop-color="#728fd9"/></linearGradient>
  <pattern id="fq-checker" width="30" height="30" patternUnits="userSpaceOnUse"><path stroke="#ecfaff" stroke-opacity=".19" stroke-width=".8" d="M0 .5H30M.5 0v30"/><path stroke="#f2f8ff" stroke-opacity=".6" d="M0 0h2M0 0v2"/></pattern>
  <linearGradient id="fq-sky"><stop stop-color="white" stop-opacity="0"/><stop offset=".62" stop-color="white" stop-opacity=".8"/><stop offset="1" stop-color="white" stop-opacity=".1"/></linearGradient>
  <mask id="fq-gridfade"><rect x="0" y="-80" width="620" height="460" fill="url(#fq-sky)"/></mask>
  <filter id="fq-shadow" x="-40%" y="-60%" width="180%" height="230%"><feGaussianBlur stdDeviation="12"/></filter>
 </defs>
 <rect y="-80" width="620" height="460" fill="url(#fq-checker)" mask="url(#fq-gridfade)"/>
 <g stroke="#aacbff" stroke-width="1" opacity=".5">
  <ellipse cx="311" cy="135" rx="139" ry="138" stroke-dasharray="3 8"/>
  <circle cx="311" cy="135" r="103" opacity=".6"/>
  <path d="M129 137H505M311-16v308M130 223 481 20M311 23v20M302 32h18M454 107h13m-6-7v14M204 53h10m-5-5v10"/>
 </g>
 <path class="fq-trace" d="M-35 264C16 197 125 253 130 179s-118 8-42 23c32 6 97-24 163-65" stroke="#fff" stroke-opacity=".81" stroke-width="1.85" stroke-dasharray="5 7" stroke-linecap="round"/>
 <circle cx="121" cy="207" r="4" fill="#ff9440"/><circle cx="121" cy="207" r="8.5" stroke="#ffc69a" stroke-width="1" opacity=".76"/>
 <g class="fq-flight">
  <path fill="#0a236d" opacity=".5" filter="url(#fq-shadow)" transform="translate(0 26)" d="M131 86 449 36 315 214 252 151 211 175 209 122Z"/>
  <path fill="#344d9b" d="M131 88 449 37 315 216 251 156 212 180 209 125Z"/>
  <path fill="url(#fq-channel)" d="M209 122 212 177 449 35Z"/>
  <path fill="url(#fq-paper)" d="M131 86 449 35 209 122Z"/>
  <path fill="url(#fq-fold)" d="M212 177 449 35 228 131Z"/>
  <path fill="url(#fq-wing)" d="M228 131 449 35 315 214Z"/>
  <path d="M131 86 449 35 209 122M228 131 449 35 315 214" stroke="white" stroke-width="1.65" stroke-linejoin="round"/>
  <path d="M228 131 315 214" stroke="#88a7eb" stroke-width="1"/>
  <path d="M171 104 189 113 291 61 265 65Z" fill="#ff781d"/>
  <path d="M272 173 285 185 407 92 421 72Z" fill="#ff7824"/>
  <path d="m317 136-12 13 16-4m16-23 16-6-11 13m-17 13 5-23" transform="translate(-9 -10)" stroke="#3157c9" stroke-width="3" stroke-linecap="round" stroke-linejoin="round"/>
 </g>
 <path d="M435 210h12m-6-6v12M130 65h-10m5-5v10M469 22v16m-8-8h16" stroke="#bbd6ff" stroke-width="1.5"/>
 <path d="M188 148h-33m57 48-38 19m85-32-45 34" stroke="#badbff" opacity=".73" stroke-linecap="round" stroke-width="1.8"/>
 <circle cx="398" cy="223" r="2.7" fill="#fff"/><circle cx="176" cy="53" r="2.4" fill="#ff933e"/>
</svg>`);
nav.setAttribute('role','navigation');nav.setAttribute('aria-label','十个关键判断');
all(':scope > div > b',nav).forEach((b,i)=>{
 b.textContent=b.textContent.split('·').at(-1).trim();
 b.insertAdjacentHTML('afterbegin',symbol(marker[i]));
});
sections.forEach((s,i)=>{
 const head=one('.ch-head',s),h=one('h3',head),title=one('span',h),p=one(':scope > p',s);
 const rub=document.createElement('div');rub.className='fq-section';
 rub.append(title);
 rub.insertAdjacentHTML('beforeend','<small>'+tags[i]+'</small>');
 head.prepend(rub);h.id='fq-name-'+i;s.setAttribute('aria-labelledby',h.id);
 wrapText(p,highlights[i],'strong');
 all('dt',s).forEach((t,j)=>t.insertAdjacentHTML('afterbegin',symbol(j?'m5 12 4 4 10-10':'M12 4v10m0 4v1')));
 const link=one('.quick-links a',s),review=one('.quick-links button',s);
 link.setAttribute('aria-label','读完整章节，'+tags[i]);
 review.setAttribute('aria-label','回忆一下，'+tags[i]);
});
const strips=[
 [3,[['09:30','核对样表'],['10:30','复现问题'],['15:00','交叉审查'],['17:30','留下记录']]],
 [6,[['1 分','需要指导'],['3 分','独立完成'],['5 分','指导同事']]],
 [9,[['第 1–30 天','记录投入'],['第 31–60 天','验证模板'],['第 61–90 天','自动检查']]]
];
for(const [i,nodes] of strips){
 const el=one(':scope>p',sections[i]);
 el.insertAdjacentHTML('afterend','<ol class="fq-steps" aria-label="'+tags[i]+'示例">'+nodes.map(([x,y],j)=>'<li><span>'+x+'</span><b>'+y+'</b></li>').join('')+'</ol>');
}
const cardBtn=one('.quick-body>.primary');
if(cardBtn){
 const tail=document.createElement('div');
 tail.className='fq-last';tail.innerHTML='<strong>合上笔记，还记得几条？</strong>';
 cardBtn.before(tail);tail.append(cardBtn);
}
const siteHeader=document.querySelector('#topbar');
let frame=0,current=-1;
function sync(){
 frame=0;
 if(!view.classList.contains('active'))return;
 const line=(siteHeader?.offsetHeight||0)+Math.min(160,innerHeight*.22);
 let id=0;
 for(const [k,sec] of sections.entries())if(sec.getBoundingClientRect().top<=line)id=k;
 if(innerHeight+scrollY>=document.documentElement.scrollHeight-2)id=9;
 if(id===current)return;
 current=id;
 anchors.forEach((a,k)=>k===id?a.setAttribute('aria-current','location'):a.removeAttribute('aria-current'));
 const n=nav.getBoundingClientRect(),a=anchors[id].getBoundingClientRect();
 if(nav.scrollHeight>nav.clientHeight+1&&(a.top<n.top||a.bottom>n.bottom))nav.scrollTop+=a.top-n.top-nav.clientHeight*.42;
}
function request(){if(!frame&&view.classList.contains('active'))frame=requestAnimationFrame(sync)}
window.addEventListener('scroll',request,{passive:true});window.addEventListener('resize',request,{passive:true});
function refresh(){
 anchors.forEach((a,i)=>a.classList.toggle('learned',!!document.querySelector('#study aside [data-nav="'+i+'"].learned')));
 current=-1;request()
}
document.querySelector('#nav-fast')?.addEventListener('shown.bs.tab',refresh);
refresh();
})();
