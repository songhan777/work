def make_cover():
    # 等距矢量插图。所有形状随主题切换，不使用外部图片或字体。
    pieces=['''<svg viewBox="0 0 960 224" class="coverart" xmlns="http://www.w3.org/2000/svg" role="img" aria-label="一份制度经过权限检索和证据核验，最终由人工审批工单">
    <defs>
    <linearGradient id="plate" x2=".9" y2="1"><stop stop-color="#fff"/><stop offset="1" stop-color="#d5f2ea"/></linearGradient>
    <linearGradient id="core" x2=".9" y2="1"><stop stop-color="#51d9b7"/><stop offset="1" stop-color="#04947b"/></linearGradient>
    <linearGradient id="body"><stop stop-color="#99e2cf"/><stop offset=".48" stop-color="#daf5ef"/><stop offset="1" stop-color="#82cdbb"/></linearGradient>
    <pattern id="dots" width="18" height="18" patternUnits="userSpaceOnUse"><circle cx="9" cy="9" r=".9" fill="var(--a2)"/></pattern>
    <marker id="ar" markerWidth="7" markerHeight="7" refX="5" refY="3" orient="auto"><path d="M0 0L6 3L0 6Z" fill="#209e88"/></marker>
    </defs><rect width="960" height="224" fill="url(#dots)" opacity=".63"/>
    <g fill="none" stroke="var(--a2)" stroke-width="1.15"><path d="M-20 140L110 75L304 172L478 85L632 162L846 55L990 127M-10 40L210 150L410 50L560 125L735 37L973 156" stroke-dasharray="4 4" opacity=".8"/><path d="M0 87L68 121M894 120L960 87M90 85L224 18L332 72M555 87L670 30L748 69"/></g>
    ''']
    for i,x in enumerate([124,361,598,835]):
        if i!=3:
            pieces.append(f'<path d="M{x+79} 121h74" stroke="#209e88" fill="none" stroke-width="2.4" stroke-dasharray="4 4" marker-end="url(#ar)"/>')
        pieces.append(f'<g transform="translate({x} 120)" stroke="#185750" stroke-width="1.9" stroke-linejoin="round" stroke-linecap="round">')
        pieces.append('''<path d="M-81 17L0-26L81 17L0 61Z" fill="#1a7667" opacity=".13" stroke="none"/>
        <path d="M-81 0L0 42L81 0V10L0 53L-81 10Z" fill="#79c8b2"/>
        <path d="M-81 0L0 42V53L-81 10Z" fill="#b4e7da"/>
        <path d="M-81 0L0-41L81 0L0 42Z" fill="url(#plate)"/>
        <path d="M-69 0L0-35L69 0L0 35Z" fill="none" stroke="#76b8a7" stroke-width="1.2"/>
        <path d="M9 43l6-3m5-3l6-3m5-3l6-3" stroke="#f2fffb" stroke-width="2"/>''')
        if i==0:
            pieces.append('''<g transform="translate(-42 -10) skewY(26)"><rect x="17" y="-85" width="56" height="69" rx="4" fill="#64c7ad"/>
            <rect x="9" y="-76" width="56" height="69" rx="3" fill="#b9ece0"/>
            <path d="M0 0v-68h39l17 17V0Z" fill="#fff"/><path d="M39-68v17h17" fill="#89ddc8"/>
            <path d="M10-40h35M10-30h35M10-20h23" fill="none" stroke="#498a80" stroke-width="3"/>
            <rect x="10" y="-58" width="19" height="7" fill="#13af8a" stroke="none"/></g>
            <g transform="translate(26 4) skewY(-26)"><rect x="-8" y="-29" width="33" height="30" rx="5" fill="#fbb959"/><path d="M0-30v-7a8.5 8.5 0 0 1 17 0v7" fill="none" stroke-width="4"/><circle cx="8" cy="-17" r="3" fill="#185750"/><path d="M8-16v6" stroke-width="3"/></g>''')
        if i==1:
            for y in [0,-22,-44]:
                pieces.append(f'''<g transform="translate(-7 {y})"><path d="M-40-20V-2a40 17 0 0 0 80 0v-18Z" fill="url(#body)"/>
                <ellipse cy="-20" rx="40" ry="17" fill="url(#plate)"/><path d="M-28 0l4 2m6 2l4 1" stroke="#168775" stroke-width="3"/></g>''')
            pieces.append('''<ellipse cx="-7" cy="-64" rx="28" ry="10" fill="#87ddc5" stroke="#51a994"/>
            <g transform="translate(26 -25) rotate(-18)"><path d="M9 17l10 27" stroke-width="10"/><path d="M9 17l10 27" stroke="#f4b44d" stroke-width="6"/><ellipse rx="22" ry="24" fill="#d5fff6" fill-opacity=".88" stroke-width="4"/><path d="M-13-7Q-9-16 1-16" fill="none" stroke="white" stroke-width="4"/></g>''')
        if i==2:
            for y in [0,-15,-30]:
                pieces.append(f'''<g transform="translate(0 {y})"><path d="M-51-9L0-35L51-9V-3L0 24L-51-3Z" fill="#087968"/><path d="M-51-9L0-35L51-9L0 17Z" fill="url(#core)"/><path d="M-41 0l15 8m5 2l4 2" stroke="#c6f6df"/></g>''')
            pieces.append('''<path d="M0-90L34-72V-40L0-22L-34-40V-72Z" fill="#eafff9"/><path d="M0-22V-54L34-72V-40Z" fill="#4bc7ac"/><path d="M0-22V-54L-34-72V-40Z" fill="#a2e2d2"/>
            <path d="M0-83Q2-74 20-72Q3-71 0-61Q-2-70-20-72Q-2-74 0-83Z" fill="#087968" stroke="none"/>
            <path d="M43-81v16m-8-8h16M-42-70v10m-5-5h10" stroke="#e69935" stroke-width="3"/>''')
        if i==3:
            pieces.append('''<g transform="translate(-34 13) skewY(-24)"><rect x="0" y="-72" width="63" height="81" rx="6" fill="#60c7ad"/><rect x="6" y="-65" width="51" height="67" rx="3" fill="#fff"/><rect x="18" y="-76" width="27" height="15" rx="5" fill="#ffc364"/><path d="M13-47l3 3 6-7M13-31l3 3 6-7M13-15l3 3 6-7" fill="none" stroke="#12927a" stroke-width="3"/><path d="M28-47h19M28-30h19M28-14h19" stroke="#6fb2a6" stroke-width="3"/></g>
            <circle cx="27" cy="-6" r="22" fill="#078e73"/><path d="M16-6l8 8 14-16" fill="none" stroke="white" stroke-width="4"/>''')
        pieces.append('</g>')
        title=['01   文档入库','02   权限检索','03   证据作答','04   人工审批'][i]
        pieces.append(f'<text x="{x}" y="204" text-anchor="middle" fill="var(--ink)" font-size="16" font-weight="650" letter-spacing=".8">{title}</text>')
    return ''.join(pieces)+'</svg>'
def cover():
    return '''<header class="intro" id="start">
    <div class="eyebrow"><i></i> FORWARD DEPLOYED ENGINEERING <span class="edition">V3.0</span></div>
    <h1>FDE 生产环境实战指南</h1>
    <p>用北辰制造的知识与工单系统，走过客户访谈、模型接入、权限验证与生产部署。</p>
    <div class="buttons"><a class="btn primary" href="#ch18">V3 项目与源码 <span>→</span></a><a class="btn" href="#ch26">部署指南</a><a class="btn" href="#ch11">GitHub 项目库</a><a class="btn" href="#ch2">交付流程</a></div>
    </header>
    <div class="showcase"><div class="art">'''+make_cover()+'''</div>
    <div class="try"><div class="trytop"><div class="tiny">北辰制造 · 虚构案例</div><div class="switch" aria-label="切换演示身份" role="group"><button data-dept="fin" aria-pressed="true">财务部</button><button data-dept="sales" aria-pressed="false">销售部</button></div></div>
    <strong>差旅报销需要哪些材料？</strong>
    <div aria-live="polite" id="demoans"><span>差旅报销需要发票、行程单和审批单。</span><small>《差旅报销办法》v1 · 片段 1</small></div>
    </div></div>
    <div class="introfoot">切换部门，观察同一问题的可见证据如何变化。此处为离线演示，<a href="#ch4">查看权限设计 →</a></div>
    <div class="quicklinks"><a href="#ch17"><b>17</b>技术架构</a><a href="#ch22"><b>22</b>模型接入</a><a href="#ch25"><b>25</b>工作台</a><a href="#ch31"><b>31</b>客户实战</a></div>'''
