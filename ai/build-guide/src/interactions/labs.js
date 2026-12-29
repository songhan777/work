(() => {
  'use strict';
  // V3.1 · all teaching examples are local and synthetic.
  if (document.getElementById('fde-lab31')) return;
  const scenes = [
    ['rag','检索与问答','换个部门，查看同一问题的可见证据',23,'M3 5h18v11H10l-5 4v-4H3zM7 9h10M7 12h5',rag],
    ['cost','Token 费用','调整用量与单价，估算每月推理开支',22,'M3 20h18M6 16v-5m6 5V4m6 12V8',cost],
    ['redis','编码缓存','分别重放请求、切换部门和推进时间',21,'m3 7 9-4 9 4-9 4zM3 12l9 4 9-4M3 17l9 4 9-4',redis],
    ['vector','向量相似度','转动查询向量，比较余弦得分与排序',20,'M3 21V3m0 18h18M3 21 18 6M10 21a7 7 0 0 0-2-5M13 6h5v5',vector],
    ['compose','启动与恢复','检查启动依赖，模拟中断和修复',26,'M4 4h16v6H4zM4 14h16v6H4zM7 7h1m-1 10h1',compose],
    ['api','API 时序','重放请求，对比成功、失效和中断',19,'M5 3v18m14 0V3M5 8h10l-3-3m7 11H9l3 3',api],
    ['agent','工具与审批','尝试自审，观察幂等投递和回执',24,'M12 2 4 5v6q0 7 8 11 8-4 8-11V5zM8 12l3 3 5-6',agent],
    ['plan','预算与排期','调整试点计划，查看甘特图与总预算',31,'M3 4v16h18M7 7h7m-4 4h8m-4 4h6',plan],
  ];
  const ico = d => `<svg aria-hidden="true" class="lx-ico" viewBox="0 0 24 24"><path d="${d}"/></svg>`;
  const dbl = n => String(n).padStart(2,'0');
  const cash = (n,p=2) => '¥'+n.toLocaleString('zh-CN',{minimumFractionDigits:p,maximumFractionDigits:p});
  const esc = s => String(s).replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
  const action = (act,txt,on=false) => `<button type="button" class="lx-act${on?' lx-go':''}" data-lx="${act}">${txt}</button>`;
  const field = (key,title,n,unit,min=0,max=100000000,step=1) => `<label class="lx-field"><span>${title}</span><span class="lx-box"><input id="lx-${key}" type="number" aria-label="${title}，${unit}" min="${min}" max="${max}" step="${step}" value="${n}"><small>${unit}</small></span></label>`;
  const pick = (key,label,items) => `<label class="lx-field"><span>${label}</span><select id="lx-${key}">${items.map(([v,t])=>`<option value="${v}">${t}</option>`).join('')}</select></label>`;
  const dept = () => pick('dep','当前部门',[['fin','财务部'],['sales','销售部']]);
  const caption = s=>`<div class="lx-note">${s}</div>`;
  const result = (tag,title,body,warn=false) => `<div class="lx-ticket ${warn?'lx-warn':''}"><span class="lx-mono">${tag}</span><strong>${title}</strong><div>${body}</div></div>`;
  const counters = parts => `<div class="lx-counters">${parts.map(([value,label])=>`<div><small>${label}</small><b>${value}</b></div>`).join('')}</div>`;
  const note = `<div class="lx-kicker"><i></i>合成数据 · 仅本页模拟</div>`;
  const dialog = document.createElement('dialog');
  dialog.id='fde-lab31';
  dialog.setAttribute('aria-labelledby','lx-heading');
  dialog.innerHTML = `<div class="lx-header"><span>${ico('M8 3h8m-2 0v6l6 10q1 2-2 2H6q-3 0-2-2l6-10V3M8 14h8')}交互实验室</span>${note}<button type="button" class="lx-x" aria-label="关闭交互实验室" autofocus>${ico('M6 6l12 12M18 6 6 18')}</button></div>
  <div class="lx-layout">
   <div class="lx-rail" role="group" aria-label="选择实验">${scenes.map(([k,name,,,path])=>`<button type="button" data-lx-scene="${k}">${ico(path)}${name}</button>`).join('')}</div>
   <div class="lx-mobile"><select aria-label="选择实验">${scenes.map(([k,name],i)=>`<option value="${k}">${dbl(i+1)}　${name}</option>`).join('')}</select>${note}</div>
   <div class="lx-scroll">
    <div class="lx-identity"><span class="lx-mono"></span><button type="button" class="lx-reset">${ico('M3 5v6h6M3.5 11a8.5 8.5 0 1 1 1.8 6.4')}重置</button></div>
    <h2 id="lx-heading" tabindex="-1"></h2><div class="lx-intro"></div>
    <div class="lx-pad"></div>
   </div>
  </div>`;
  document.body.append(dialog);
  const $ = q => dialog.querySelector(q);
  const pad = $('.lx-pad');
  const read = k => $('#lx-'+k).value;
  const write = (k,s) => $('#lx-'+k).innerHTML=s;
  const on = (event, map) => Object.entries(map).forEach(([name,handler])=>{
    const el=event==='click'?$('[data-lx="'+name+'"]'):$('#lx-'+name);
    el['on'+event]=handler;
  });
  const valid = () => [...pad.querySelectorAll('input[type=number]')].every(el=>el.value!==''&&el.validity.valid&&Number.isFinite(el.valueAsNumber));
  const number = k => Number(read(k));
  const changing = (fn) => {pad.oninput=fn;fn()};
  const motion = () => typeof window.fdeMotion==='function'?window.fdeMotion():!window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  let key='rag', pause=()=>{}, tween;
  function introduce(el) {
    tween?.progress(1);
    if (!motion() || !window.gsap || !dialog.open) return;
    tween=window.gsap.fromTo(el,{opacity:.5,y:5},{opacity:1,y:0,duration:.26,ease:'power2.out',clearProps:'opacity,transform'});
  }
  function show(k) {
    pause();tween?.progress(1);
    pause=()=>{};
    pad.oninput=pad.onchange=pad.onclick=null;
    const item=scenes.find(x=>x[0]===k)||scenes[0];
    key=item[0];
    $('.lx-mobile select').value=key;
    for(const b of dialog.querySelectorAll('[data-lx-scene]')) b.setAttribute('aria-pressed',String(b.dataset.lxScene===key));
    $('.lx-identity span').textContent=`LAB ${dbl(scenes.indexOf(item)+1)}  /  08     ·     CH ${dbl(item[3])}`;
    $('#lx-heading').textContent=item[1];
    $('.lx-intro').textContent=item[2];
    $('.lx-scroll').scrollTop=0;
    item[5]();
    introduce(pad);
  }
  $('.lx-rail').onclick=e=>{const b=e.target.closest('[data-lx-scene]');if(b)show(b.dataset.lxScene)};
  $('.lx-mobile select').onchange=e=>show(e.target.value);
  $('.lx-reset').onclick=()=>show(key);
  $('.lx-x').onclick=()=>dialog.close();
  dialog.addEventListener('click',e=>{
    if(e.target!==dialog)return;
    const b=dialog.getBoundingClientRect();
    if(e.clientX<b.left||e.clientX>b.right||e.clientY<b.top||e.clientY>b.bottom)dialog.close();
  });
  dialog.addEventListener('close',()=>{if(!dialog.open){pause();tween?.progress(1);document.documentElement.classList.remove('lx-modal')}});
  dialog.addEventListener('keydown',e=>{if((e.ctrlKey||e.metaKey)&&e.key.toLowerCase()==='k'){e.preventDefault();e.stopPropagation()}});
  document.addEventListener('visibilitychange',()=>{if(document.hidden)pause()});
  document.addEventListener('fde:motion',()=>{pause();tween?.progress(1)});
  window.addEventListener('pagehide',()=>pause());
  window.openFdeLab=(k='rag')=>{
    show(k);
    if(!dialog.open){
      dialog.showModal();
      document.documentElement.classList.add('lx-modal');
      introduce(pad);
    }
  };
  for(const [k,name,desc,n,path] of scenes){
    const heading=document.querySelector('#ch'+n+' > h2');
    if(!heading) continue;
    const trigger=document.createElement('button');
    trigger.className='lx-open';
    trigger.type='button';
    trigger.dataset.lxOpen=k;
    trigger.setAttribute('aria-haspopup','dialog');
    trigger.innerHTML=`<span class="lx-glyph">${ico(path)}</span><span class="lx-ctext"><b>实验 · ${name}</b><span>${desc}</span></span><span class="lx-launch">开始模拟${ico('M4 12h16m-6-6 6 6-6 6')}</span>`;
    trigger.onclick=()=>window.openFdeLab(k);
    heading.after(trigger);
  }

  // Each trace owns a single timer, stopped on scene change or tab suspension.
  const controls = `<div class="lx-row lx-controls">${action('prev','上一步')}${action('play','播放',true)}${action('next','下一步')}<span class="lx-mono" id="lx-count"></span></div>`;
  function trace(items,render) {
    pause();
    let idx=0, timer;
    const play=$('[data-lx=play]'), prev=$('[data-lx=prev]'), next=$('[data-lx=next]');
    function stop() {clearTimeout(timer); timer=0;play.textContent=idx===items.length-1?'重播':'播放'}
    pause=stop;
    function draw() {
      prev.disabled=idx===0;
      next.disabled=idx===items.length-1;
      if(next.disabled)stop();
      play.textContent=timer?'暂停':next.disabled?'重播':'播放';
      $('#lx-count').textContent=`${dbl(idx+1)} / ${dbl(items.length)}`;
      render(items,idx);
    }
    const seek=to=>{stop();idx=Math.max(0,Math.min(items.length-1,to));draw()};
    function schedule() {
      timer=setTimeout(()=>{if(!dialog.open||document.hidden)return stop();idx++;draw();if(timer)schedule()},2350);
    }
    on('click',{prev:()=>seek(idx-1),next:()=>seek(idx+1),play:()=>{
      if(timer)return stop();
      if(idx===items.length-1)idx=0;
      schedule();draw();
    }});
    pad.onclick=e=>{const b=e.target.closest('[data-lx-step]');if(b)seek(Number(b.dataset.lxStep))};
    draw();
  }

  function rag(){
    pad.innerHTML=`<div class="lx-query">${dept()}<label class="lx-field"><span>输入问题</span><input id="lx-ask" type="text" autocomplete="off" maxlength="100" value="差旅报销需要哪些材料？" placeholder="试试差旅、报销、报价"></label></div>
    <div class="lx-row lx-ex">${action('travel','差旅材料')}${action('due','返程期限')}${action('sale','报价审批')}${action('none','未知问题')}</div>
    <div class="lx-steps" id="lx-steps"></div>${controls}
    <div id="lx-out" aria-live="polite"></div>
    ${caption('本地用关键词和两份合成制度演示分支。向量维度与排序是假设值，未请求模型。切换部门或问题可直接比较当前步骤。')}`;
    const titles=['提出问题','校验身份','查询编码','混合检索','融合排序','组装提示','生成草稿','核验引用'];
    write('steps',titles.map((t,i)=>`<button type="button" data-lx-step="${i}"><span>${dbl(i+1)}</span>${t}</button>`).join(''));
    let active=0;
    function explain(){
      const q=read('ask').trim(),finance=read('dep')==='fin', deptName=finance?'财务部':'销售部';
      const isFinance=/报销|差旅|出差|返程|发票/.test(q), isSales=/报价|折扣/.test(q);
      const hit=finance?isFinance:isSales;
      const doc=finance?'差旅报销办法':'客户报价规范';
      const answer=finance?(/几天|期限|多久|返程|何时|时限/.test(q)?'请在返程后十个工作日内提交。':'需要发票、行程单和审批单。'):'折扣报价需由销售经理复核。';
      const cite=`《${doc}》v1 · 片段 1`;
      const stages=[
        ['QUESTION',esc(q),'本轮按独立问题处理，不带历史会话。'],
        ['ACCESS',`北辰制造 · ${deptName}`,'假设已登录，服务端按当前账号读取所属租户和部门。数据库只允许读取该范围的证据。'],
        ['EMBEDDING','查询向量 · 512 维','本轮没有可用于指代消解的历史。用原问题编码，向量模型必须与索引一致。'],
        ['RETRIEVAL',hit?'命中 1 份可见材料':'没有可用证据',hit?`词项与向量两路均检出${cite}。`:'只检索本部门的有效版本。不能用其他部门的材料填补空缺。'],
        ['RRF',hit?'第 1 名 · 0.03279':'跳过重排',hit?'两路首位命中同一片段，融合得分为 1/61 + 1/61。此处未设置外部重排。':'候选集为空，不生成虚构排名。'],
        ['PROMPT',hit?'问题与一条证据':'跳过提示构建',hit?`仅据给定资料回答「${esc(q)}」，保留期限与单位，注明来源 [1]。依据为${cite}。`:'没有经过授权的依据，不能构建用于生成的上下文。'],
        ['DRAFT',hit?'逐段返回临时答案':'跳过模型调用',hit?`${answer} [1]　收到最终事件前只作草稿。`:'进入拒答分支，本轮不产生生成费用。'],
        [hit?'DONE · SOURCE 01':'DONE · ABSTAIN',hit?answer+' [1]':'未找到有权访问的相关资料。',hit?`[1] ${cite}。已复查编号与访问范围，引用是否支持结论仍需人工确认。`:'无可用引用。请补充关键词或联系本部门审核员。']
      ];
      write('out',q?result(...stages[active],!hit&&active>=3):result('INPUT','请先输入问题','可选择上方示例。',true));
    }
    trace(titles,(_,i)=>{
      active=i;
      pad.querySelectorAll('[data-lx-step]').forEach((b,j)=>{
        b.classList.toggle('lx-complete',j<i);
        b.setAttribute('aria-current',i===j?'step':'false');
      });
      explain();introduce($('#lx-out'));
    });
    on('click',Object.fromEntries(['travel','due','sale','none'].map((k,i)=>[k,()=>{
      $('#lx-ask').value=['差旅报销需要哪些材料？','返程后多久提交？','折扣报价由谁复核？','年会定在哪一天？'][i];pause();explain();
    }])));
    pad.oninput=()=>{pause();explain()};
  }

  function cost(){
    pad.innerHTML=`<div class="lx-grid">${field('calls','每月生成请求',3000,'次')}${field('days','每月计费天数',30,'天',1,31)}
    ${field('prompt','单次输入',1200,'Token')}${field('completion','单次输出',250,'Token')}
    ${field('pin','输入单价',2,'元 / 百万',0,100000,'any')}${field('pout','输出单价',8,'元 / 百万',0,100000,'any')}</div>
    <div id="lx-out" aria-live="polite"></div>
    ${caption('费用 = 请求量 × 单次 Token 数 × 每百万单价 ÷ 1,000,000。仅估算生成请求。实际还要核对缓存折扣、编码、重排、失败重试和基础设施费用。')}`;
    changing(()=>{
      if(!valid())return write('out',caption('请输入范围内的非负数。请求与 Token 数需为整数，计费天数为 1 至 31。'));
      const n=number('calls'), a=n*number('prompt')*number('pin')/1e6,b=n*number('completion')*number('pout')/1e6,total=a+b;
      const p=total?100*a/total:0;
      write('out',`<div class="lx-cost"><small>预计每月生成费用 · 假设价格</small><strong>${cash(total)}</strong>
      <div class="lx-split"><i style="width:${p}%"></i><i style="width:${total?100-p:0}%"></i></div>
      <div class="lx-row"><span>输入 ${cash(a)}</span><span>输出 ${cash(b)}</span><span>日均 ${cash(total/number('days'))}</span></div></div>`);
    });
  }

  function redis(){
    pad.innerHTML=`<div class="lx-grid">${dept()}${pick('sample','原始问题',[['ticket','需要哪些材料？'],['days','返程后多久提交？']])}</div>
    <div class="lx-row">${action('send','请求编码',true)}${action('time','时间 +60 秒')}${action('expire','时间 +300 秒')}</div>
    <div id="lx-out" aria-live="polite"></div>
    ${caption('键由租户、部门、编码空间与原文共同决定。此处锁定租户与编码空间。一次命中只复用编码，仍需检索并复核权限。切换部门，再提交相同问题试试。')}`;
    const entries=new Map();
    let time=0,hits=0,misses=0;
    const render=(send=false)=>{
      for(const [k,expiry] of entries)if(expiry<=time)entries.delete(k);
      const k=read('dep')+'-'+read('sample'), hit=entries.has(k);
      if(send){if(hit)hits++;else{misses++;entries.set(k,time+300)}}
      const left=entries.has(k)?entries.get(k)-time:0;
      const detail=send?(hit?['HIT','复用缓存向量','本次跳过编码，命中不会刷新有效期。']:['MISS','调用编码并写入缓存','结果保留 300 秒。再点一次，观察命中变化。']):['CLOCK',left?'此键可命中':'此键没有有效缓存','模拟时钟仅由按钮推进，不会自动发请求。'];
      write('out',counters([[hits,'命中次数'],[misses,'编码次数'],[(hits+misses?100*hits/(hits+misses):0).toFixed(1)+'%','命中率']])+result(`${detail[0]} · T + ${time} s`,detail[1],detail[2]+`<div class="lx-ttl"><i style="width:${left/3}%"></i></div>当前键剩余 ${left} 秒，缓存内共 ${entries.size} 个有效键。`,send&&!hit));
      if(send)introduce($('#lx-out .lx-ticket'));
    };
    on('click',{send:()=>render(true),time:()=>{time+=60;render()},expire:()=>{time+=300;render()}});
    pad.onchange=()=>render();render();
  }

  function vector(){
    pad.innerHTML=`<div class="lx-grid lx-sliders"><label>查询方向 <b id="lx-deg"></b><input aria-label="查询方向，度" id="lx-angle" type="range" min="0" max="180" value="36"></label>
    <label>相似度下限 <b id="lx-limit"></b><input aria-label="相似度下限" id="lx-threshold" type="range" min="0" max="1" step="0.01" value="0.6"></label></div>
    <div id="lx-out"></div>
    ${caption('用二维单位向量表示三条虚构片段。余弦相似度 = cos(查询方向 − 片段方向)，角度越接近得分越高。示例只看向量一路，未叠加词项排名。')}`;
    changing(()=>{
      const angle=number('angle'), threshold=number('threshold');
      write('deg',angle+'°');write('limit',threshold.toFixed(2));
      const rad=d=>Math.PI*d/180;
      const xy=(d,r)=>[174+r*Math.cos(rad(d)),162-r*Math.sin(rad(d))];
      const data=[['A','差旅',18],['B','工牌',84],['C','库存',152]].map(([id,n,d])=>({id,n,d,v:Math.cos(rad(angle-d))})).sort((a,b)=>b.v-a.v);
      const line=(d,r,color,q=false)=>{
        const [x,y]=xy(d,r);
        return `<path d="M174 162L${x} ${y}" stroke="${color}" stroke-width="${q?3.8:2}"${q?'':' stroke-dasharray="4 3"'}/><circle cx="${x}" cy="${y}" r="${q?6:4.5}" fill="${color}"/>`;
      };
      const visible=data.filter(x=>x.v+1e-10>=threshold);
      const svg=`<svg role="img" aria-label="查询方向 ${angle} 度" viewBox="0 0 348 194"><g fill="none" stroke="var(--line)"><path d="M15 162H333M174 12V166"/><path d="M54 162a120 120 0 0 1 240 0M114 162a60 60 0 0 1 120 0"/></g>
      ${data.map(x=>{const [a,b]=xy(x.d,141);return line(x.d,120,visible.includes(x)?'var(--teal)':'var(--dim)')+`<text x="${a}" y="${b+4}" text-anchor="middle" fill="var(--ink)">${x.id}</text>`}).join('')}
      ${line(angle,100,'var(--blue)',true)}<circle cx="174" cy="162" fill="var(--ink)" r="4"/>
      <text x="174" y="186" text-anchor="middle" font-size="12" fill="var(--blue)">实线 · 查询向量</text></svg>`;
      write('out',`<div class="lx-viz"><div>${svg}</div><div role="status"><b>通过阈值 ${visible.length} / 3</b>${data.map(x=>`<div class="lx-rank"><span>${x.id}　${x.n}　${x.d}°</span><b>${x.v.toFixed(3)}</b><small>${visible.includes(x)?'入选':'过滤'}</small></div>`).join('')}</div></div>`);
    });
  }

  function compose(){
    pad.innerHTML=`${pick('fault','启动演练',[['none','正常启动'],['db','数据库未就绪'],['redis','Redis 未就绪'],['migrate','迁移失败']])}
    <div id="lx-services"></div><div class="lx-row">${action('up','模拟启动',true)}${action('repair','排障后重试')}</div>
    <div id="lx-out" aria-live="polite"></div>${caption('仅模拟 Compose 的启动条件。实际修复后应再次验证数据库、缓存、Worker 心跳与业务请求。健康探针不能证明外部模型可用。')}`;
    let stage=0, blocked='', recovered=false;
    const steps=[
      ['READY TO START','先检查配置','确认 .env 来自当前部署目录。可切换启动场景，再逐步模拟。'],
      ['01  /  STORAGE','db 和 redis 并行启动','数据库接受连接后可启动迁移。Redis 仍未就绪时，应用会等待。'],
      ['02  /  MIGRATION','迁移正常退出','migrate 退出码为 0。它是一次性进程，无需持续运行。'],
      ['03  /  APP','API 与 Worker 已启动','API 就绪检查通过，消费者有心跳。web 只依赖 API 健康。'],
      ['04  /  WEB','入口已就绪','用独立测试账号复核登录、发布和问答。未检查客户网络或业务系统。']
    ];
    const errors={
      db:['WAIT · DB','阻断迁移','查看 db 日志、卷挂载和连接探针，保留现场数据，修复后再重试。'],
      redis:['WAIT · REDIS','阻断应用','核对 Redis 鉴权、服务名和 PING。已成功的数据库迁移无需回滚。'],
      migrate:['STOP · MIGRATE','阻断应用','检查迁移日志、扩展和角色权限。对照备份核验表结构，修复后重跑迁移。']
    };
    const deps=[['db',1,'PostgreSQL'],['redis',1,'会话与缓存'],['migrate',2,'依赖 db'],['api',3,'存储与迁移'],['worker',3,'存储与迁移'],['web',4,'依赖 api']];
    function draw(){
      const fault=recovered?'none':read('fault');
      blocked=(stage===1&&fault==='db')|| (stage===2&&['redis','migrate'].includes(fault))?fault:'';
      write('services',deps.map(([s,level,sub])=>{
        const failed=fault===s&&stage>=level;
        const status=failed?'异常':stage<level?'等待':s==='migrate'?'退出 0':'就绪';
        return `<div class="${failed?'lx-ko':stage>=level?'lx-ok':''}"><span>${s}</span><small>${sub}</small><b>${status}</b></div>`;
      }).join(''));
      write('out',blocked?result(...errors[blocked],true):result(...steps[stage]));
      const b=$('[data-lx=up]');b.disabled=!!blocked;b.textContent=stage===0?'模拟启动':stage===4?'重新演练':'下一步';
      $('[data-lx=repair]').disabled=!blocked;
      introduce($('#lx-out'));
    }
    const reset=()=>{stage=0;recovered=false;draw()};
    on('click',{up:()=>{if(stage===4)return reset();stage++;draw()},repair:()=>{recovered=true;draw()}});
    pad.onchange=reset;draw();
  }

  function api(){
    pad.innerHTML=`${pick('scenario','POST /api/chat',[['ok','正常接收流式答复'],['auth','登录已失效'],['abort','生成中途撤下文档']])}
    <div id="lx-sequence"></div>${controls}<div id="lx-out" aria-live="polite"></div>
    ${caption('每一步表示事件顺序，间隔不代表请求耗时。通过浏览器、API、存储和模型四个角色观察，不单列转发请求的 Nginx。')}`;
    function build(){
      const mode=read('scenario');
      const rows=[
        [0,1,'POST /chat','发送问题','已登录客户端携带访问令牌提出报销材料问题。'],
        [1,2,'AUTH','验证当前登录态','核验令牌与 Redis 会话，按数据库中的最新身份绑定租户和部门。']
      ];
      if(mode==='auth')rows.push([1,0,'401','请重新登录','凭证已失效。请求在检索和生成之前终止。',true]);
      else rows.push(
        [1,2,'SEARCH','按权限查询','本例假设编码缓存已命中。取回当前版本的授权证据。'],
        [1,3,'CHAT','提交生成请求','仅传入当前可见证据与受限上下文。'],
        [3,1,'TOKEN','接收模型增量','模型流中的片段仍需服务端复核。'],
        [1,0,'SSE delta','浏览器展示临时文本','片段仅作预览。尚未收到最终保存确认。'],
        [1,2,'RECHECK','提交前复查',mode==='abort'?'生成期间文档已被撤下，旧来源不再有效。':'身份、资料版本和会话复查通过，本轮写入历史。'],
        mode==='abort'?[1,0,'SSE error','清空临时文本','本轮未保存。响应流已打开，客户端必须处理 error 事件。',true]:
        [1,0,'SSE done','使用最终回答','以 done.answer 替换所有草稿，核对 turn_id 与 sources。']
      );
      write('sequence',`<div class="lx-lanes"><span>浏览器</span><span>API</span><span>存储</span><span>模型</span></div>`+rows.map(([a,b,t],i)=>`<button type="button" data-lx-step="${i}" aria-label="第 ${i+1} 步 ${t}"><span class="lx-line ${a>b?'lx-rl':''}" style="left:${12.5+Math.min(a,b)*25}%;width:${Math.abs(a-b)*25}%"><span>${t}</span></span></button>`).join(''));
      trace(rows,(items,i)=>{
        $('#lx-sequence').querySelectorAll('button').forEach((b,j)=>b.setAttribute('aria-current',j===i?'step':'false'));
        write('out',result(...items[i].slice(2)));introduce($('#lx-out'));
      });
    }
    pad.onchange=build;build();
  }

  function agent(){
    pad.innerHTML=`<div class="lx-grid">${pick('who','操作人',[['self','登记人本人 · 审核员'],['peer','同部门其他审核员'],['outside','其他部门审核员']])}
    ${pick('hook','下游场景',[['retry','已写入，首次回执丢失'],['ok','正常接收回执'],['off','未启用外部投递']])}</div>
    <div class="lx-row">${action('create','登记申请',true)}${action('approve','批准')}${action('reject','拒绝')}${action('deliver','模拟投递')}</div>
    <div id="lx-out" aria-live="polite"></div>
    ${caption('草拟建议不会触发外部工具。选登记人提交申请，再切换另一位审核员。下游假设支持按事件号去重。同一幂等键只对应一项申请。')}`;
    let state='draft', out='—', attempts=0, writes=0;
    function showEvent(tag,title,detail,warn=false) {
      write('out',counters([[state,'申请状态'],[out,'发件箱状态'],[`${attempts} / ${writes}`,'尝试 / 实写']])+result(tag,title,detail,warn));
      $('#lx-hook').disabled=state==='approved';
      $('[data-lx=create]').disabled=state!=='draft';
      for (const k of ['approve','reject'])$('[data-lx='+k+']').disabled=state==='draft';
      const d=$('[data-lx=deliver]');
      d.disabled=out!=='ready';d.textContent=attempts&&out==='ready'?'重试同一事件':'模拟投递';
      introduce($('#lx-out .lx-ticket'));
    }
    function decide(yes){
      const choice=yes?'approved':'rejected';
      if(read('who')==='self')return showEvent('403','不允许自审','换成同部门的其他审核员。',true);
      if(read('who')==='outside')return showEvent('404','未找到申请','当前审核范围没有这条申请。',true);
      if(state===choice)return showEvent('REPLAY','返回原决定','重复提交没有新增事件。');
      if(state!=='pending')return showEvent('409','申请已有终态','不能改判。重置实验后可重新尝试。',true);
      state=choice;
      if(!yes)return showEvent('REJECTED','申请被拒绝','拒绝后没有可投递的事件。');
      out=read('hook')==='off'?'disabled':'ready';
      showEvent('APPROVED','批准与发件箱同事务写入',out==='ready'?'待 Worker 领取事件 E-42，点击模拟投递。':'未配置回调，仅记录本地审批。');
    }
    on('click',{
      create:()=>{
        if(read('who')!=='self')return showEvent('ACTOR','请切回登记人','本实验从登记人提交草案开始。',true);
        state='pending';showEvent('REQUEST 42','差旅补单已提交','等待独立审核。登记人即使有审核权限也不能批准自己的申请。');
      },
      approve:()=>decide(true),reject:()=>decide(false),
      deliver:()=>{
        attempts++;writes=1;
        if(attempts===1&&read('hook')==='retry')return showEvent('E-42 · TIMEOUT','外部已写入，回执未送达','假设下游已按 E-42 去重。等待重试窗口后，复用事件号请求回执。',true);
        out='delivered';showEvent('E-42 · RECEIPT','回执 R-42 已保存',attempts>1?'两次请求共生成一条外部记录，重试复用原回执。':'下游已接收，返回回执并完成投递。');
      }
    });
    showEvent('DRAFT','差旅补单建议','一位审核员希望提交自己的补单。请先登记，模型无权自行审批。');
  }

  function plan(){
    const stages=['跟岗与取样','环境与权限','问答与演练','试点与接管'];
    pad.innerHTML=`<div class="lx-grid">${field('rate','人日成本',1600,'元',0,1000000)}${field('infra','固定资源费',4000,'元',0)}
    ${field('risk','风险预留',10,'%',0,100,'any')}${field('people','可用人力',2,'人',1,30)}</div>
    <div class="lx-work">${stages.map((n,i)=>field('job'+i,n,[5,8,10,7][i],'人日',1,100)).join('')}</div>
    <div id="lx-out" aria-live="polite"></div>
    ${caption('第 31 章的四周试点。阶段串行，每阶段至少一周，按每人每周 5 人日向上取整。总额 =（投入人日 × 人日成本 + 固定资源费）×（1 + 预留比例）。')}`;
    changing(()=>{
      if(!valid())return write('out',caption('请检查数值。每阶段 1 至 100 人日，可用人力 1 至 30 人，预留比例 0 至 100%。'));
      const days=stages.map((_,i)=>number('job'+i));
      const weeks=days.map(d=>Math.ceil(d/(number('people')*5)));
      const effort=days.reduce((a,b)=>a+b), duration=weeks.reduce((a,b)=>a+b);
      const cents=(effort*number('rate')+number('infra'))*(100+number('risk'));
      let begin=0;
      const rows=weeks.map((w,i)=>{
        const first=begin;begin+=w;
        return `<div><span>${stages[i]}</span><div><i style="width:${w/duration*100}%;margin-left:${first/duration*100}%"></i></div><small>W${first+1}${w>1?'–'+begin:''}</small></div>`;
      }).join('');
      write('out',counters([[cash(cents/100,cents%100?2:0),'试点总额'],[effort+' 人日','总投入'],[duration+' 周','预计工期']])+`<div class="lx-gantt">${rows}</div>`);
    });
  }
})();
