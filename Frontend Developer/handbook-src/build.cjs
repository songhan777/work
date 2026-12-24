const fs=require('node:fs'),{marked}=require('marked')
const r=x=>fs.readFileSync('handbook-src/'+x,'utf8').trim()
const put=(x,data)=>fs.writeFileSync('output/'+x,data)
const pad=i=>String(i).padStart(2,'0')
const chapters=Array.from({length:11},(_,i)=>r(pad(i)+'.md'))
const book=chapters.join('\n\n')
const sections=[...book.matchAll(/^### (\d+\.\d+) (.*)$/gm)]
const titles=chapters.map(x=>x.split('\n')[0].slice(3).trim())
const nb=(book.match(/^```ts\s*$/gm)||[]).length
const links=new Set([...book.matchAll(/\]\((https:[^)]+)\)/g)].map(x=>x[1]))
const stem='前端算法技术手册'
const intro='核心原理、工程选型与十二个业务案例'
const nms=titles.map(s=>s.slice(3).replace(' · ','　'))
const ident=(i)=>'ch-'+pad(i)
const anchor=x=>'s-'+x.replace('.','-')
const toc=titles.map((t,i)=>'<a href="#'+ident(i)+'"><span>'+pad(i)+'</span><b>'+nms[i]+'</b><em class="pg" data-page="'+i+'"></em></a>').join('')
const menu=titles.map((t,i)=>'<div class="group"><a href="#'+ident(i)+'" class="navch"><span>'+pad(i)+'</span>'+nms[i]+'</a>'+sections.filter(x=>x[1].startsWith(pad(i)+'.')).map(x=>'<a class="sub" href="#'+anchor(x[1])+'">'+x[2].replace(/^(业务)?案例 · /,'')+'</a>').join('')+'</div>').join('')
const mdroot='# '+stem+'\n\n'+intro+'　｜　调研日期 2026-12-24\n\n'+titles.map((t,i)=>'- '+t).join('\n')+'\n\n'
put(stem+'.md',mdroot+book.replace(/<!--lab:\w+-->\n*/g,'')+'\n')
const blocks=chapters.map((c,i)=>{
  let html=marked.parse(c,{gfm:true})
  .replace(/<h2>(\d+) (.+)<\/h2>/g,'<h2 id="'+ident(i)+'"><span>$1</span>$2</h2>')
  .replace(/<h3>(\d+\.\d+) (.+)<\/h3>/g,(_,n,s)=>'<h3 id="'+anchor(n)+'"><small>'+n+'</small>'+s+'</h3>')
  .replace(/<table>/g,'<div class="wide"><table>').replace(/<\/table>/g,'</table></div>')
  .replace(/<a href="http/g,'<a target="_blank" rel="noopener noreferrer" href="http')
  .replace(/<!--lab:(\w+)-->/g,'<div data-lab="$1" id="demo-$1"></div>')
  .replace(/<pre><code class="language-(\w+)">([\s\S]*?)<\/code><\/pre>/g,(_,lang,body)=>'<div class="codeblock"><div class="codebar"><span>'+(lang==='ts'?'TypeScript':lang.toUpperCase())+'</span><button class="copy">复制代码</button></div><pre><code>'+body+'</code></pre></div>')
  if(i===0) html=html.replace(/(<td>)(\d\d\.\d(?:、\d\d\.\d)*)(<\/td>)/g,(_,a,t,b)=>a+t.split('、').map(num=>'<a href="#'+anchor(num)+'">'+num+'</a>').join('、')+b)
  return '<section>'+html+'</section>'
}).join('\n')
const art=`<svg viewBox="0 0 660 155" role="img" aria-label="依赖图由多个输入经过分支和合并形成一个输出" xmlns="http://www.w3.org/2000/svg">
<g fill="none" stroke="#92b5ba" stroke-width="2.2">
${[[10,18,148,48],[10,78,148,48],[10,138,148,108],[10,78,148,108],[148,48,309,18],[148,48,309,78],[148,108,309,78],[148,108,309,138],[309,18,472,48],[309,78,472,48],[309,78,472,108],[309,138,472,108],[472,48,650,78],[472,108,650,78]].map(([a,b,c,d],i)=>`<path stroke="${[1,4,8,12].includes(i)?'#007367':'#a6c6c7'}" stroke-width="${[1,4,8,12].includes(i)?3.8:1.8}" d="M${a} ${b}C${(a+c)/2} ${b},${(a+c)/2} ${d},${c} ${d}"/>`).join('')}</g>
${[[10,18],[10,78],[10,138],[148,48],[148,108],[309,18],[309,78],[309,138],[472,48],[472,108],[650,78]].map(([x,y],i)=>`<circle cx="${x}" cy="${y}" r="${i==10?9:7}" fill="${i==10?'#ba4c27':[1,3,5,8].includes(i)?'#007367':'#f8fcfb'}" stroke="${i==10?'#ba4c27':'#007367'}" stroke-width="2.2"/>`).join('')}</svg>`
let shell=`<!doctype html><html lang="zh-CN"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>${stem}</title>
<style>${r('demos.css')}\n${r('theme.css')}</style></head><body>
<header><button id="menu" aria-controls="side" aria-expanded="false">目录</button><a href="#top">前端算法技术手册</a><span>2026.12</span><button id="print">打印</button><i></i></header>
<div class="shell" id="top"><aside id="side"><label for="search">全文检索</label><input type="search" id="search" placeholder="搜索关键词或章节…" autocomplete="off"><div id="result" aria-live="polite"></div><nav>${menu}</nav></aside>
<main><div class="opening">
<div class="kicker">FRONTEND ALGORITHMS <span>2026 / 12 / 24</span></div>
<h1>${stem}</h1><div class="subtitle">${intro}</div>
<div class="art">${art}</div>
<div class="counts"><div><b>19</b>研究领域</div><div><b>12</b>业务案例</div><div><b>${nb}</b>TS 示例</div><div><b>${links.size}</b>参考链接</div></div>
<div class="jumps"><b>交互演示</b><a href="#demo-binary">二分查找</a><a href="#demo-window">虚拟列表</a><a href="#demo-graph">拓扑排序</a></div>
<div class="ptoc"><h3>目录</h3>${toc}</div>
</div>${blocks}<div class="ending"><a href="#top">回到目录 ↑</a>技术手册完</div></main></div>
<script>${r('demos.js')}\n</script><script>${r('reader.js')}</script></body></html>`
require('./labs/upgrade.cjs')(shell)
console.log('字数(含代码标点)',book.length,'汉字',book.match(/\p{Script=Han}/gu).length,'章、节、代码、URL',chapters.length,sections.length,nb,links.size)

