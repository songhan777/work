const paths={
 shield:'M12 2 3.5 5.5V11q0 7 8.5 11Q20.5 18 20.5 11V5.5Z M8.5 11.8l2.4 2.4 5-5.1',
 home:'M3 10 12 3l9 7v10H3Z M9.5 20v-7h5v7',
 book:'M3 4q5-1.3 9 1.8Q16 2.7 21 4v15q-5-1.3-9 1.5Q8 17.7 3 19Z M12 6v14',
 search:'M17.2 10.4a6.9 6.9 0 1 1-13.8 0 6.9 6.9 0 0 1 13.8 0ZM16 16l5 5',
 moon:'M20.8 14.2A9.1 9.1 0 0 1 9.8 3.1a9.1 9.1 0 1 0 11 11.1Z',
 sun:'M17 12a5 5 0 1 1-10 0 5 5 0 1 1 10 0M12 2v2m0 16v2M2 12h2m16 0h2M5 5l1.4 1.4m11.2 11.2L19 19M5 19l1.4-1.4M17.6 6.4 19 5',
 print:'M6 9V3h12v6 M6 17H3V9h18v8h-3 M6 14h12v7H6Z M17 11.5h1',
 arrow:'M4 12h15m-6-6 6 6-6 6',next:'M9 6l6 6-6 6',down:'M6 9l6 6 6-6',up:'M5 12l7-7 7 7m-7-7v15',link:'M6 18 18 6M7 6h11v11',
 menu:'M3 6h18M3 12h18M3 18h18',list:'M8 6h13M8 12h13M8 18h13M3 6h.4M3 12h.4M3 18h.4',
 clock:'M21 12a9 9 0 1 1-18 0 9 9 0 0 1 18 0M12 6v6l4 2',
 people:'M13.5 8A3.5 3.5 0 1 1 6.5 8 3.5 3.5 0 1 1 13.5 8ZM3 20v-1q0-4 7-4t7 4v1M17 5q5 2.8 0 6m2 4q3 1.2 3 4',
 layers:'M2 7 12 2l10 5-10 5L2 7Zm0 5 10 5 10-5M2 17l10 5 10-5',
 flow:'M3 3h7v6H3ZM14 15h7v6h-7ZM6.5 9v7q0 2 2 2H14M17 5v5m-2.5-2.5h5',
 tree:'M9 3h6v5H9ZM2 16h6v5H2ZM16 16h6v5h-6ZM12 8v4m-7 4v-4h14v4',
 box:'M3 7 12 2l9 5v10l-9 5-9-5ZM3 7l9 5 9-5M12 12v10M7 5l9 5',
 tool:'M14 6a5 5 0 0 0-1 5L4 18a2 2 0 0 0 3 3l7.5-9a5.2 5.2 0 0 0 6.6-6.2l-3.3 3-3-3L18 2.9Q15 3 14 6Z',
 case:'M3 6h18v14H3ZM8 6V3h8v3M3 11q9 4 18 0m-9 1v3',
 code:'M7 7l-5 5 5 5M17 7l5 5-5 5M14 4l-4 16',
 calendar:'M3 5h18v16H3ZM3 10h18M7 3v4M17 3v4M7 14h3m3 0h4M7 17h4',
 chart:'M4 3v18h17M8 16v-5m5 5V5m5 11V8',
 file:'M5 3h9l5 5v13H5ZM14 3v6h5M9 13h6m-6 4h5',
 clipboard:'M8 5H5v16h14V5h-3M8 3h8v4H8Z M8 12h8m-8 4h5',
 pulse:'M2 13h5l3-9 4 16 3-10 2 3h3',
 cycle:'M4 10a8 8 0 0 1 14-3l2 3m0-6v6h-6M20 14a8 8 0 0 1-14 3l-2-3m0 6v-6h6',
 close:'M5 5l14 14m0-14L5 19',plus:'M4 12h16m-8-8v16',minus:'M4 12h16',
 expand:'M3 9V3h6m6 0h6v6M3 15v6h6m6 0h6v-6',
 copy:'M9 9h11v12H9ZM15 6V3H4v12h2',
 check:'M4 12l5 5L20 6',download:'M12 3v12m-5-5 5 5 5-5M4 16v5h16v-5',
 grid:'M3 3h7v7H3ZM14 3h7v7h-7ZM3 14h7v7H3ZM14 14h7v7h-7Z',
 panel:'M3 4h18v16H3ZM9 4v16',flag:'M5 22V3c5-4 9 4 15 0v10c-6 4-10-4-15 0'};
const icon=(id,size=18)=>`<svg class="icon" width="${size}" height="${size}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="${paths[id]}"/></svg>`;
const logo=`<svg width="34" height="38" viewBox="0 0 34 38" fill="none" aria-hidden="true"><path fill="#2365ee" d="M17 1 32 7v10Q32 29 17 37 2 29 2 17V7Z"/><path d="M17 1 32 7v10Q32 29 17 37Z" fill="#154cd1"/><path d="m9 18 5 5 11-12" stroke="white" stroke-width="3.2" stroke-linecap="round" stroke-linejoin="round"/></svg>`;
function heroArt(){
const platform=(y,top,left,right)=>`<g transform="translate(0 ${y})"><path d="M119 186V201Q119 205 128 209L250 265Q260 270 270 265L392 209Q401 205 401 201V186Z" fill="${left}"/><path d="M260 256V267Q265 268 270 265L392 209Q401 205 401 201V186Z" fill="${right}"/><path d="M128 179 250 123Q260 118 270 123L392 179Q409 186 392 194L270 250Q260 255 250 250L128 194Q111 186 128 179Z" fill="${top}" stroke="#f5ffff" stroke-width="1.6"/><path d="M305 242l47-21m6-3 5-2m6-3 5-2" stroke="#7ffbff" stroke-width="2.8" stroke-linecap="round"/></g>`;
const chip=(x,y,s,n)=>`<g transform="translate(${x} ${y}) scale(${s})">${Array.from({length:n},(_,j)=>`<g transform="translate(0 ${-j*17})"><path fill="url(#srv)" d="m-33 0 33 15L33 0v14L0 30l-33-16Z"/><path fill="#4c8def" d="M0 15 33 0v14L0 30Z"/><path fill="url(#chip)" stroke="#f7ffff" d="M-33 0 0-15 33 0 0 15Z"/><path d="m-27 10 3 1.4m3 1.4 3 1.4m3 1.4 3 1.4" stroke="#fff" stroke-width="2"/><path d="m10 17 17-8" stroke="#1b55bc" stroke-width="2"/></g>`).join('')}</g>`;
const shield='M0-100Q33-77 83-71V-18C83 37 56 72 0 103C-56 72-83 37-83-18V-71Q-33-77 0-100Z';
return `<svg class="art" viewBox="0 0 520 340" aria-hidden="true">
<defs>${[['plate','#fff','#99caff'],['chip','#fff','#bedbff'],['srv','#afddff','#729ef8'],['shield','#69dcff','#2c83ff','#1044de'],['edge','#bff6ff','#437bff','#0c36a9'],['base','#689fff','#225ae1']].map(([id,...colors])=>`<linearGradient id="${id}" x1="0" y1="0" x2=".85" y2="1">${colors.map((col,j)=>`<stop offset="${j/(colors.length-1)}" stop-color="${col}"/>`).join('')}</linearGradient>`).join('')}
<filter id="blur"><feGaussianBlur stdDeviation="9"/></filter>
<pattern id="dots" width="18" height="18" patternUnits="userSpaceOnUse"><circle cx="2" cy="2" r=".95" fill="#5997f2" opacity=".36"/></pattern>
<linearGradient id="fade"><stop stop-color="white" stop-opacity="0"/><stop offset=".3" stop-color="white"/><stop offset=".9" stop-color="white"/><stop offset="1" stop-color="white" stop-opacity="0"/></linearGradient><mask id="fadeM"><rect width="520" height="340" fill="url(#fade)"/></mask></defs>
<g mask="url(#fadeM)"><rect width="520" height="340" fill="url(#dots)"/><g fill="none" stroke="#689bfa" opacity=".58" stroke-width="1.3">
${['M-10 76 152 150H197L260 182','M56 54 141 93H179L243 123','M47 148 118 181 100 190 5 147','M28 273 132 225H165L238 191','M39 311 173 250H227','M471 305 362 254H330L270 220','M546 258 407 195H375','M527 153 445 191 380 160','M528 61 407 116H365L310 141','M465 49 361 97H324','M258 300 366 350','M66 216 15 240'].map(d=>`<path d="${d}"/>`).join('')}</g>
${[[56,54],[141,93],[47,148],[132,225],[173,250],[362,254],[407,195],[445,191],[407,116],[465,49],[66,216]].map(([x,y])=>`<circle cx="${x}" cy="${y}" r="3.5" fill="#edf6ff" stroke="#74a8ff" stroke-width="1.8"/>`).join('')}</g>
<path d="m116 230 144-62 146 62-146 77Z" fill="#3478f3" opacity=".32" filter="url(#blur)"/>
${platform(36,'url(#base)','#729dfa','#3679f4')}${platform(17,'url(#chip)','#aecfff','#73a8ff')}${platform(-4,'url(#plate)','#e9f6ff','#bcdbff')}
<g fill="none" stroke="#5d9df6" stroke-width="1.3"><path d="m151 183 109-50 109 50-109 50Z" stroke-dasharray="4 4"/><ellipse cx="259" cy="190" rx="73" ry="29" stroke="#fff" stroke-width="3"/><ellipse cx="259" cy="190" rx="58" ry="22"/></g>
<ellipse cx="260" cy="190" rx="49" ry="16" fill="#3376eb" filter="url(#blur)"/>
${chip(93,121,.91,2)}${chip(425,119,.97,3)}${chip(415,248,.71,1)}${chip(98,257,.64,1)}
<g transform="translate(253 116) skewY(-7) scale(.92 .95)">
<path d="${shield}" transform="translate(14 5)" fill="url(#edge)" stroke="#89c5ff" stroke-width="2"/>
<path d="${shield}" transform="translate(7 3)" fill="url(#edge)"/>
<path d="${shield}" fill="url(#shield)" stroke="#e0f5ff" stroke-width="3"/><path d="${shield}" transform="scale(.89)" fill="none" stroke="#9ae8ff" stroke-width="1.8" />
<path d="M0-98Q-33-76-81-70V-18C-81 36-56 70 0 101Z" fill="white" opacity=".14"/>
<path d="m-35-3 24 24 49-51" transform="translate(2 5)" fill="none" stroke="#154bcc" stroke-linecap="round" stroke-linejoin="round" stroke-width="15"/>
<path d="m-35-3 24 24 49-51" fill="none" stroke="white" stroke-linecap="round" stroke-linejoin="round" stroke-width="15"/></g>
<path d="M130 41h14m-7-7v14m240 140h14m-7-7v14M63 205h10m-5-5v10m314 88h10m-5-5v10" stroke="#5596ff" stroke-width="2"/></svg>`}

let figCount=0;
const txt=(x,y,label,size=15,cls='ink',weight=500,anchor='middle')=>`<text x="${x}" y="${y}" text-anchor="${anchor}" font-size="${size}" class="${cls}" font-weight="${weight}">${esc(label)}</text>`;
function node(x,y,w,title,sub='',c=0) {
 const h=sub?68:48;
 return `<g class="n${c}"><rect x="${x-w/2}" y="${y-h/2}" width="${w}" height="${h}" rx="9" fill="var(--wash)" stroke="var(--line)"/>${txt(x,y+(sub?-4:6),title,16,'tone',650)}${sub?txt(x,y+19,sub,13,'ink'):''}</g>`;
}
function line(d,k=0){return `<path d="${d}" stroke="var(--${k?'teal':'wire'})" stroke-width="1.8" fill="none" ${k?'stroke-dasharray="5 4"':''} marker-end="url(#tip${figCount}-${k})"/>`}
function fig(title,desc,h,draw,kind=''){
 const n=++figCount, graphic=draw();
 const labels=Array.from(graphic.matchAll(/<text [^>]*>(.*?)<\/text>/g),m=>m[1]).join('，');
 return `<figure class="${kind}"><figcaption><b><small>图 ${pad(n)}</small>${title}</b><button class="zoom" title="放大图表" aria-label="放大${title}">${icon('expand',16)}</button></figcaption><div class="plot"><svg viewBox="0 0 840 ${h}" role="img" aria-label="${title}" aria-description="${labels}" xmlns="http://www.w3.org/2000/svg"><defs>${[0,1].map(k=>`<marker id="tip${n}-${k}" markerWidth="7" markerHeight="7" refX="6" refY="3.5" orient="auto"><path fill="var(--${k?'teal':'wire'})" d="M0 0 7 3.5 0 7Z"/></marker>`).join('')}</defs>${graphic}</svg></div><p>${desc}</p></figure>`
}
function strip(title,items,caption){
 const a=items.split('|');
 return fig(title,caption,92,()=>a.map((s,j)=>node(108+208*j,46,178,s,'',j===3?1:j===0?0:2)+(j<3?line(`M${198+j*208} 46h26`):'')).join(''),'mini');
}
function flow(title,items,desc,back='',branchAtReview=false){
 const a=items.split('|');
 return fig(title,desc,back?276:229,()=>a.map((s,i)=>{
 const x=[135,420,705,705,420,135][i],y=i>2?171:55;
 return node(x,y,222,...s.split('/'),[0,2,2,3,2,1][i])+(['M247 55h59','M532 55h59','M705 90v44','M593 171H534','M308 171H249'][i]?line(['M247 55h59','M532 55h59','M705 90v44','M593 171H534','M308 171H249'][i]):'')
 }).join('')+(back?line((branchAtReview?'M420':'M135')+' 206V238H831V55H818',1)+txt(branchAtReview?614:440,261,back,14,'green'):''))
}
function hierarchy(title,center,pairs,desc){
 return fig(title,desc,273,()=>node(420,51,290,center,'',0)+pairs.map(([a,b],i)=>{const x=111+i*206;return line(`M420 76V105H${x}V154`)+node(x,191,188,a,b,i===3?1:2)}).join('')+txt(420,258,'连线表示职责或能力分解',13,'soft'));
}
function topology(){return fig('混合云生产环境与安全控制点','实线表示访问方向或数据写入，青色虚线表示审计数据与备份副本的单向传递。不同通道使用独立身份。DNS 返回边缘地址，请求随后进入防护链。',554,()=>{
 let s='';
 const row=(y,t,items,c)=>{s+=`<rect x="9" y="${y-47}" width="822" height="94" rx="11" fill="var(--pale)"/>`+txt(77,y+5,t,15,'soft',600);
 items.forEach((a,i)=>{s+=node(240+231*i,y,191,...a.split('/'),c)})};
 row(58,'公网与边缘',['访客终端/DNS 解析后访问','清洗与分发/DDoS 防护 · CDN','WAF/回源请求检查'],0);
 row(185,'隔离区',['API 网关/身份 · 限流 · 路由','负载均衡/健康检查 · TLS','防火墙与 IPS/仅放行可信回源'],2);
 row(312,'生产与灾备',['订单服务/生产 K8s · 公有云','交易存储/主库 · 缓存 · 队列','独立异地灾备区/隔离副本与恢复集群'],0);
 row(439,'管理与审计',['日志接入/脱敏 · 本地缓冲','SIEM 分析/关联身份与交易','SOC 值班/复核 · 升级 · 处置'],1);
 return s+['M337 58H372','M568 58H603','M702 93V148','M605 185H570','M374 185H339','M240 220V275','M337 312H372','M337 439H372','M568 439H603'].map(d=>line(d)).join('')+line('M568 312H603',1)+line('M240 347V402',1)+line('M471 347V376H292V402',1)+txt(420,529,'本地机房承载管理与审计，生产与异地灾备之间仅开放经批准的复制通道。',15,'soft')
})}
function gantt(){
 return fig('首年建设甘特图','蓝色为计划执行期，青色菱形为当期评审点。月份相对入职日计算，后续运营持续进行。',383,()=>{
 let s=txt(20,31,'阶段 / 月份',15,'soft',600,'start');
 for(let j=0;j<12;j++) s+=txt(238+j*51,31,'M'+(j+1),14,'soft',600)+`<path d="M${212+j*51} 44v321" stroke="var(--border)"/>`;
 projects.forEach(([a,b,c],j)=>{let y=70+45*j; s+=txt(16,y+5,pad(j+1)+'  '+a,15,'ink',550,'start')+`<rect x="214" y="${y-9}" width="608" height="18" rx="4" fill="var(--pale)"/><rect x="${215+(b-1)*51}" y="${y-9}" width="${(c-b+1)*51-9}" height="18" rx="4" fill="var(--blue)"/><path d="M${204+c*51} ${y-10}l9 10-9 10-9-10Z" fill="var(--teal)" stroke="var(--surface)" stroke-width="2"/>`});
 return s;
 })
}
function trend(){return fig('服务器纳管覆盖率的首年变化','分母固定为 500 台活跃服务器，实线依次连接五个核对时点。虚线为首年目标 98%，相邻时点的间距不代表经过的天数。',294,()=>{
const a=[320,380,430,470,495],y=v=>225-(v-300)*.85;
return [300,350,400,450,500].map(v=>txt(44,y(v)+5,v/5+'%',14,'soft')+`<path d="M81 ${y(v)}h725" stroke="var(--border)"/>`).join('')+`<path d="M81 ${y(490)}h725" stroke="var(--teal)" stroke-dasharray="6 6"/><path d="M${a.map((v,i)=>(118+160*i)+' '+y(v)).join(' L')}" fill="none" stroke="var(--blue)" stroke-width="3.5"/>`+a.map((v,i)=>`<circle fill="var(--blue)" cx="${118+160*i}" cy="${y(v)}" r="6"/>`+txt(118+160*i,y(v)-16,v/5+'% · '+v+' 台',15,'ink',650)+txt(118+160*i,266,['第 1 周','第 1 个月','第 3 个月','第 6 个月','第 12 个月'][i],15,'soft')).join('')
})}

