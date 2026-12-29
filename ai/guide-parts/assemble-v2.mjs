import {writeFileSync,existsSync} from 'node:fs'
import {read,ic,iconPaths,headings,raw,radar,num,flow} from './base-v2.mjs'
import {cover} from './art.mjs'
const extras={
 search:'M17 17l5 5M19 11a8 8 0 1 1-16 0 8 8 0 0 1 16 0',
 spark:'M13 2l-9 12h7l-1 8 10-13h-8l1-7Z',
 pen:'m15 5 4 4M4 15 17 2a1.5 1.5 0 0 1 2 0l3 3-14 14-6 2zM12 21h10',
 sliders:'M3 6h6m4 0h8M3 18h11m4 0h3M3 12h2m4 0h12M13 6a2 2 0 1 1-4 0 2 2 0 1 1 4 0M9 12a2 2 0 1 1-4 0 2 2 0 1 1 4 0M18 18a2 2 0 1 1-4 0 2 2 0 1 1 4 0',
 map:'M9 19 3 21V5l6-2 6 2 6-2v16l-6 2-6-2ZM9 3v16m6-14v16',
 cards:'M5 19 2 6l14-3 1 3M7 9h15v12H7zM11 13h6m-6 4h3',
 target:'M22 12a10 10 0 1 1-20 0 10 10 0 0 1 20 0M17 12a5 5 0 1 1-10 0 5 5 0 0 1 10 0M12 12h.1',
 checkCircle:'M21 12a9 9 0 1 1-18 0 9 9 0 0 1 18 0M8 12l3 3 5-6',
 left:'M20 12H4l7-7m-7 7 7 7',focus:'M3 8V3h5m8 0h5v5m0 8v5h-5m-8 0H3v-5M7 9h10M7 13h10M7 17h6',
 bag:'M3 7h18v14H3zM9 7V4h6v3M3 12h18M9 12v2h6v-2',
 learn:'m1 9 11-5 11 5-11 5zM5 11v6q7 5 14 0v-6m3-1v7',
 home:'M4 20V4h16v16zM8 4v16m3-11h6m-6 4h4',
}
for(const [k,d] of Object.entries(extras))iconPaths[k]='<path d="'+d+'"/>'
const lessons=JSON.parse(read('lessons-v2.json'))
const esc=x=>String(x).replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('>','&gt;').replaceAll('"','&quot;')
const serial=data=>JSON.stringify(data).replaceAll('<','\\u003c')
const [cost,git,knowledge,security]=read('deep-v2.html').split('<!-- split -->')
const safeRead=f=>existsSync(f)?read(f):''
const atlas=safeRead('diagrams-v2.html')
const parts=[cost,'',git,'',atlas+knowledge,security,'','','','']
const btn=(action,name,icon,more='')=>`<button type="button" title="${name}" aria-label="${name}" class="tool ${more}" data-open="${action}">${ic(icon)}<span>${name}</span></button>`
const badge=(i)=>`<div class="utilities"><button class="bare" data-book="${i}" title="收藏本章" aria-label="收藏本章">${ic('pin')}</button><button class="bare" title="写笔记" data-edit="${i}" aria-label="第 ${i+1} 章笔记">${ic('pen')}</button></div>`
const sectionFoot=(l,i)=>`<div class="practice"><label><input type="checkbox" data-practice="${i}"><span><b>动手练习</b>${esc(l.try)}</span></label>
<button class="quiz-toggle" type="button" data-bs-toggle="collapse" data-bs-target="#quiz${i}" aria-controls="quiz${i}" aria-expanded="false">${ic('learn')} 本章自测 <span data-stat="${i}">2 题</span>${ic('down')}</button>
<div id="quiz${i}" class="collapse question-set"><div class="quiz-list">${l.quiz.map((q,j)=>`<div class="question" data-q="${2*i+j}"></div>`).join('')}</div></div></div>
<div class="pager">
${i?`<a href="#ch${i}" aria-label="上一章，${headings[i-1][0]}">${ic('left')} 上一章</a>`:'<span></span>'}
<button class="done" data-done="${i}">${ic('checkCircle')}<span>标记学完</span></button>
${i<9?`<a href="#ch${i+2}" aria-label="下一章，${headings[i+1][0]}">下一章 ${ic('arrow')}</a>`:`<button data-open="hub">去复习 ${ic('arrow')}</button>`}
</div>`
const oldSections=raw.map((s,i)=>s.replace('<!-- radar -->',radar)
.replaceAll('<div class="prompt"><h4>','<div class="prompt"><h4>'+ic('terminal'))
.replace('<div class="takeaway">',parts[i]+'<div class="takeaway">'+ic('bulb')))
if(!oldSections[2].includes('lab panel')||!oldSections[2].includes('class="flow"')||!oldSections[6].includes('class="radar panel"'))throw Error('Missing module')
const sourceLists=oldSections.map(s=>[...s.matchAll(/<a [^>]*href="(https:[^"]+)"[^>]*>(.*?)<\/a>/gs)].map(x=>[x[1],x[2].replace(/<[^>]+>/g,'')]))
const sources=sourceLists.flat().filter((s,i,a)=>a.findIndex(r=>r[0]===s[0])===i)
const otherLinks=[['https://docs.github.com/en/get-started/using-github/github-flow','GitHub 分支协作'],['https://developers.openai.com/codex/guides/agents-md/','项目说明文件'],['https://www.postgresql.org/docs/current/functions-comparison.html','PostgreSQL 区间语义'],['https://git-scm.com/docs/git-diff','Git 改动核对'],['https://code.claude.com/docs/en/skills','项目技能'],['https://cheatsheetseries.owasp.org/cheatsheets/Authorization_Cheat_Sheet.html','授权与权限测试'],['https://git-scm.com/docs/git-status','检查工作区状态'],['https://owasp.org/www-community/attacks/CSV_Injection','CSV 安全注意事项'],['https://docs.github.com/en/get-started/using-github/github-flow','协作与评审'],['https://docs.github.com/en/actions/get-started/understand-github-actions','自动化验证入门']]
const chapters=oldSections.map((s,i)=>`<section class="chapter" id="ch${i+1}" aria-labelledby="title${i+1}">
<div class="ch-head"><h2 id="title${i+1}"><span>${num(i+1)}</span>${headings[i][1]}</h2>${badge(i)}</div>
<div class="goal">${ic('target')}<span>${esc(lessons[i].goal)}</span></div>
${s}
<div class="further">延伸阅读 <a href="${otherLinks[i][0]}">${otherLinks[i][1]} ↗</a></div>
${sectionFoot(lessons[i],i)}
</section>`).join('\n')
const toc=headings.map(([name],i)=>`<a href="#ch${i+1}" data-nav="${i}" ${i?'':'aria-current="location"'}><span>${num(i+1)}</span>${name}${ic('check')}</a>`).join('')
const brand=ic('mark')+'<span>程序员工作指南</span>'
const nav=['study','fast','bench'].map((key,i)=>`<button data-bs-toggle="tab" class="nav-link${i?'':' active'}" data-bs-target="#${key}" id="nav-${key}" role="tab" aria-controls="${key}" aria-selected="${i===0}">${ic(['book','spark','terminal'][i])}${['系统学习','快速阅读','实战工具'][i]}</button>`).join('')
const tabs=(key,html)=>`<div id="${key}" class="tab-pane ${key==='study'?'active show':''}" role="tabpanel" aria-labelledby="nav-${key}">${html}</div>`
const map=`<div class="route">${[ ['了解分工',[0,1]],['动手交付',[2,3,4,5]],['复盘改进',[6,7]],['持续成长',[8,9]] ].map(([name,ids],g)=>`<div><b>${num(g+1)} · ${name}</b>${ids.map(i=>`<a data-route="${i}" href="#ch${i+1}"><span>${num(i+1)}</span> ${headings[i][0]}</a>`).join('')}</div>`).join('')}</div>`
const study=`<div class="hero">
<div class="wrap hero-grid"><div class="hero-copy">
<div class="kicker"><i></i> AI ENGINEERING <span>/</span> 开发实战手册</div>
<h1>AI 开发时代，<br>普通程序员<em>该怎么工作？</em></h1>
<p>从一笔被重复计算的订单出发，走完需求、编码、审查和上线验收，练习如何分配人和 AI 的工作。</p>
<div class="hero-actions"><a class="primary" href="#ch1" id="resume"><span>开始学习</span> ${ic('arrow')}</a><a class="secondary" href="#ch10">${ic('calendar')}90 天行动计划</a></div>
<div class="meta"><button data-open="map">${ic('map')}10 章知识地图</button><button data-open="hub">${ic('learn')}20 道自测题</button><button data-tool="prompts">${ic('terminal')}6 条提示词</button></div>
</div><div class="visual">${cover()}</div></div></div>
<div class="wrap layout">
<aside><nav aria-label="章节目录"><div class="toc-title">${ic('chapters')} 章节目录 <span id="toc-count">01 / 10</span></div><div class="toc-list">${toc}</div>
<button class="toc-progress" data-open="hub"><span>已学完 <b id="side-done">0 / 10</b></span><progress id="course-bar" aria-label="已学完章节" max="10" value="0"></progress></button>
<div class="side-links">${btn('map','知识地图','map')+btn('cards','复习卡','cards')}</div>
</nav></aside>
<article>${chapters}</article>
</div>`
const fast=`<div class="wrap alt"><div class="alt-head"><div class="kicker"><i></i>快速阅读 / 10–15 分钟</div><h2>一张工单，十个关键判断</h2><p>先读每章结论，再对照常见误区。遇到不确定的地方，可以随时回到对应章节做练习。</p></div>
${map}<div class="quick-body">${lessons.map((l,i)=>`<section id="brief${i}" class="quick"><div class="ch-head"><h3><span>${num(i+1)}</span>${headings[i][1]}</h3>${badge(i)}</div>
<p>${esc(l.gist)}</p>${i===2?flow:''}${i===5?oldSections[5].match(/<div class="table-wrap">.*?<\/table><\/div>/s)?.[0]||'':''}
<dl class="pair"><dt>易错点</dt><dd>${esc(l.trap)}</dd><dt>试着做</dt><dd>${esc(l.tip)}</dd></dl>
<div class="quick-links"><a href="#ch${i+1}">读完整章节 ${ic('arrow')}</a><button data-flash="${i}">${ic('cards')} 回忆一下</button></div>
</section>`).join('')}<button class="primary" data-open="cards">用 10 张卡片复习 ${ic('arrow')}</button></div></div>`
const docs=sources.concat(otherLinks).filter((s,i,a)=>a.findIndex(r=>r[0]===s[0])===i)
const codeSnippet=oldSections[2].match(/<pre><code>(const \{ rows \}[\s\S]*?)<\/code><\/pre>/)?.[1]||''
const bench=`<div class="wrap alt"><div class="alt-head"><div class="kicker"><i></i>实战工具</div><h2>一张工单的开发工具箱</h2><p>按工作阶段找模板，改好再复制。草稿只保存在本机，请使用虚构或脱敏数据。</p></div>
<div class="bench-links"><button data-tool="prompts">提示词</button><button data-tool="preflight">交付检查</button><button data-tool="snips">代码与命令</button><button data-tool="gloss">术语速查</button><button data-tool="refs">参考资料</button></div>
<div class="bench-grid"><div>
<section id="prompts"><h3>提示词工作台</h3><div class="prompt-filter"><input type="search" id="p-query" aria-label="搜索模板" placeholder="搜索模板或内容"><select id="p-category" aria-label="按阶段筛选"><option value="">全部阶段</option><option>需求与调研</option><option>实现与排错</option><option>审查与交接</option></select></div><div id="prompt-list"></div></section>
<section id="preflight"><h3>交付前检查 <small id="preflight-stat"></small></h3><div class="box" id="checklist"></div></section>
<section id="snips"><h3>可复用的代码与命令</h3><h4>日期条件对照</h4><div class="diff"><del>− paid_at BETWEEN $3 AND $4</del><ins>+ paid_at &gt;= $3 AND paid_at &lt; $4</ins></div>
<p>示例中的上界是上海时间次日零点。实参由已完成授权的服务端生成，日期列为带时区的时间戳。<a href="#ch3">查看完整前提和测试</a></p><pre><code>${codeSnippet}</code></pre>${git}</section>
<section id="gloss"><h3>技术术语速查</h3><input id="term-search" aria-label="搜索术语" type="search" placeholder="输入中文或英文关键词"><div id="terms"></div></section>
<section id="refs"><h3>参考资料与官方文档</h3><p>打开外部资料需要联网。工具功能以对应版本、账号和组织设置为准。</p>
<div class="source-links">${docs.map(([url,label])=>`<a href="${esc(url)}">${esc(label.replace(/↗/g,'').trim())} <small>${new URL(url).hostname} ↗</small></a>`).join('')}</div></section>
</div><nav class="shelf" aria-label="工具捷径"><h4>常用入口</h4><button data-deep="calc">交付成本试算</button><button data-deep="lab">零点订单对账</button><button data-deep="atlas">开发流程图解</button><button data-deep="radar">能力自评</button><a href="#ch10">90 天行动清单</a></nav></div></div>`
const licenses=[['Bootstrap 5.3.8','bootstrap/LICENSE'],['Anime.js 3.2.2','anime/LICENSE.md'],['Prism 1.30.0','prism/LICENSE']].map(([name,file])=>name+'\n'+read('vendor-v2/'+file)).join('\n\n')
const libs=['bootstrap.js','anime/lib/anime.min.js',...['core','clike','javascript','typescript','sql'].map(n=>'prism/components/prism-'+n+'.min.js')].map(f=>read('vendor-v2/'+f)).join(';\n')
const cssBS=[...read('vendor-v2/bootstrap/dist/css/bootstrap.min.css').matchAll(/(?:\.tab-content>\.tab-pane|\.tab-content>\.active|\.collapse:not\(\.show\)|\.collapsing)\{[^}]+\}/g)].map(m=>m[0]).join('\n')
const css=['ui.css','more.css','diagrams-v2.css','study-v2.css'].map(safeRead).join('\n')
const data={lessons,headings,icons:Object.fromEntries(Object.keys(iconPaths).map(n=>[n,ic(n)]))}
const mainJs=`(()=>{'use strict';const data=${serial(data)};\n${['state-v2.js','panels-v2.js','runtime-v2.js'].map(safeRead).join('\n')}\n})();`
const html=`<!doctype html>
<html lang="zh-CN" data-theme="dark">
<head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1">
<title>AI 开发时代，普通程序员该怎么工作？｜程序员工作指南</title>
<meta name="description" content="从一张订单导出工单学会分工、编码、验收和发布。含动手练习、提示词、技术图解、复习卡与 90 天行动计划。">
<meta name="color-scheme" content="dark light"><meta name="theme-color" content="#0a0e1d">
<link rel="icon" href="data:image/svg+xml,${encodeURIComponent('<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" color="#9583ff" fill="none" stroke="currentColor" stroke-linejoin="round" stroke-linecap="round">'+iconPaths.mark+'</svg>')}">
<script>try{if(localStorage.getItem('devguide-v1.theme')==='light')document.documentElement.dataset.theme='light'}catch{};window.Prism={manual:true};</script>
<style>${cssBS}\n${css}</style></head>
<body>
<a href="#ch1" class="skip">跳到正文</a>
<header id="topbar"><div class="wrap nav-wrap">
<a class="brand" href="#top" aria-label="程序员工作指南，回到封面">${brand}</a>
<div class="nav mode-tabs" role="tablist" aria-label="学习模式">${nav}</div>
<div class="actions">
${btn('toc','章节目录','chapters','toc-btn')}
<button class="search-opener tool" aria-label="全文搜索" title="全文搜索 (Ctrl K)" data-open="search">${ic('search')}<span>搜索</span><kbd>/</kbd></button>
${btn('hub','我的学习','learn','personal')}
<button class="tool" id="theme" aria-label="切换为浅色模式">${ic('sun')}${ic('moon')}</button>
${btn('settings','阅读设置','sliders','settings')}
</div></div><div id="track"><i></i></div></header>
<div id="storage" role="status" hidden>未能保存到浏览器，关闭页面前请在“我的学习”中导出记录。</div>
<main id="top" class="tab-content">${tabs('study',study)}${tabs('fast',fast)}${tabs('bench',bench)}</main>
<footer><div class="wrap"><a class="brand" href="#top">${brand}</a><span>正文与练习可离线使用</span><button id="print">${ic('print')} 打印 / PDF</button><button data-open="credits">组件许可</button><a href="#top">回到开头 ${ic('up')}</a></div></footer>
<button id="back" aria-label="返回顶部" title="返回顶部" hidden>${ic('up')}</button>
<dialog id="drawer" aria-labelledby="dialog-name"><div class="dialog-head"><h2 id="dialog-name">章节目录</h2><button aria-label="关闭弹窗" id="close">${ic('close')}</button></div><div class="dialog-body"></div></dialog>
<div id="toast" role="status" aria-live="polite"></div>
<input type="file" hidden id="import-study" accept=".json,application/json">
<template id="map-template">${map}</template>
<template id="credits"><pre>${esc(licenses)}</pre></template>
<script>${libs.replace(/<\/script/gi,'<\\/script')}</script>
<script>${mainJs}</script>
<script>${safeRead('diagrams-v2.js')}</script>
</body></html>`
writeFileSync('../ai-programmer-guide.html',html)
console.log({bytes:Buffer.byteLength(html),bs:cssBS.length,atlas:atlas.length,code:codeSnippet.length,docs:docs.length,chapters:oldSections.length})
