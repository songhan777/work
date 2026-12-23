/* Interactive diagrams. The graph, playback and explanation share a single step index. */
(() => {
  'use strict';
  const catalog = [
    ['packet','数据包封装与解封装','一份 HTTP 请求如何穿过协议栈，抵达另一台主机？',1122],
    ['model','OSI 与 TCP/IP 分层','点选任意一层，对照它的职责、协议和数据单元。',1122],
    ['home','家庭网络拓扑','跟随手机发出的请求，找出家庭网络与运营商网络的边界。',1122],
    ['enterprise','企业网络拓扑','沿访客、员工和应用服务的不同路径，观察访问控制。',1122],
    ['tcp','TCP 三次握手','对照序号与确认号，观察两端分别何时进入连接状态。',9293],
    ['close','TCP 四次挥手','一个方向先结束发送，另一个方向仍可继续。',9293],
    ['dns','DNS 递归与迭代查询','观察递归解析器如何逐级找到 www.example.com 的地址。',1034],
    ['tls','TLS 1.3 握手','以首次连接为例，区分密钥协商、身份验证与加密传输。',8446],
    ['crypto','对称加密与公钥加密','对比发送端和接收端使用的密钥，理解密钥的分发与保管。',8446],
    ['request','从输入网址到看到网页','切换 HTTP 版本，追踪访问 https://www.example.com 的完整过程。',9114],
    ['cdn','CDN 与负载均衡','分别模拟缓存命中与回源，观察后端请求量的变化。',9111],
    ['compare','TCP 与 UDP 丢包对比','连续发送三份数据，看看第二份丢失时应用能收到什么。',768],
    ['diagnose','网络故障排查','选一个症状，根据本机观察结果选择分支，逐步缩小问题范围。']
  ];
  window.LABS = catalog.map(([id,title,desc]) => ({id,title,desc}));
  const icons = {
    play:'M6 4 20 12 6 20Z', pause:'M7 5v14M17 5v14', reset:'M4 10a8.4 8.4 0 1 1 .8 8M4 4v6h6',
    next:'M5 5l10 7-10 7ZM19 5v14', previous:'M19 5 9 12l10 7ZM5 5v14',
    plus:'M4 12h16M12 4v16', minus:'M4 12h16', full:'M4 9V4h5m6 0h5v5m0 6v5h-5m-6 0H4v-5',
    exit:'M4 9h5V4m6 0v5h5m0 6h-5v5m-6 0v-5H4', arrow:'M4 12h16m-6-6 6 6-6 6',
    monitor:'M3 4h18v12H3zM12 16v4m-4 0h8', phone:'M6 4q0-2 2-2h8q2 0 2 2v16q0 2-2 2H8q-2 0-2-2zM11 18h2',
    wifi:'M2 8q10-9 20 0M5 12q7-7 14 0M8 16q4-4 8 0M12 20h.1',
    router:'M2 12h20v7H2zM5 12V4m14 8V4M6 15.5h.2m4 0h.2M15 15.5h3',
    server:'M3 4h18v6H3zM3 14h18v6H3zM6 7h1m-1 10h1m7-10h4m-4 10h4',
    cloud:'M7 18a5 5 0 1 1 0-10 6 6 0 0 1 11.5 2A4 4 0 0 1 18 18Z',
    firewall:'M12 2 3 6v5c0 5 4 9 9 11 5-2 9-6 9-11V6ZM8 12l3 3 5-6',
    grid:'M3 5h18v14H3zM3 12h18M9 5v7m6 0v7', balance:'M2 9h6v6H2zM16 3h6v6h-6zM16 15h6v6h-6zM8 12h4M16 6h-4v12h4',
    db:'M4 6a8 3 0 1 0 16 0 8 3 0 1 0-16 0v12a8 3 0 0 0 16 0V6M4 12a8 3 0 0 0 16 0',
    web:'M3 4h18v16H3zM3 9h18M6 6.5h.1m3 0h.1M8 14h8', lock:'M5 10h14v11H5zM8 10V7a4 4 0 0 1 8 0v3M12 14v3',
    key:'M15 13a5.5 5.5 0 1 0-4-4l-9 9v4h4v-3h3v-3h3zM16 7h.2',
    mail:'M2 5h20v14H2zM2 5l10 8L22 5',
    search:'M17 10a7 7 0 1 1-14 0 7 7 0 1 1 14 0ZM15 15l6 6',
    calc:'M5 2h14v20H5zM8 6h8M9 11h.2m5.8 0h.2m-6.2 4h.2m5.8 0h.2m-6.2 4h.2m5.8 0h.2',
    speed:'M3 18a10 10 0 1 1 18 0ZM12 14l5-6M7 10l1 1M12 7v1'
  };
  const path = name => '<path d="' + icons[name] + '" stroke="currentColor" fill="none" stroke-linecap="round" stroke-linejoin="round" stroke-width="1.8"/>';
  const icon = (name,size=17) => '<svg aria-hidden="true" width="'+size+'" height="'+size+'" viewBox="0 0 24 24">'+path(name)+'</svg>';
  const escapeHTML = s => String(s).replace(/[&<>"']/g, c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
  const seq = n => String(n).padStart(2,'0');
  const tones = ['blue','cyan','violet','orange','green','rose','slate'];
  const color = i => 'var(--lab-'+tones[i%7]+')';
  const rfc = n => '<a href="https://www.rfc-editor.org/rfc/rfc'+n+'.html" target="_blank" rel="noopener">RFC '+n+' ↗</a>';
  const text = (x,y,label,size=15,fill='var(--ink)',bold=500,anchor='middle') =>
    `<text x="${x}" y="${y}" fill="${fill}" font-size="${size}" font-weight="${bold}" text-anchor="${anchor}" dominant-baseline="central">${escapeHTML(label)}</text>`;
  const box = (x,y,w,h,fill='var(--card)',stroke='var(--line)',r=10) =>
    `<rect x="${x}" y="${y}" width="${w}" height="${h}" fill="${fill}" stroke="${stroke}" rx="${r}"/>`;
  function hit(index,label,body,attr='step') {
    return `<g tabindex="0" role="button" aria-label="${escapeHTML(label)}" data-${attr}="${index}" class="lab-hit"><title>${escapeHTML(label)}</title>${body}</g>`;
  }
  const line = (x,y,X,Y,stroke='var(--lab-edge)',dash='',w=2) =>
    `<path d="M${x} ${y}L${X} ${Y}" stroke="${stroke}" stroke-width="${w}" stroke-dasharray="${dash||'none'}"/>`;
  const glyph = (x,y,name,c,size=26) => `<g transform="translate(${x-size/2} ${y-size/2}) scale(${size/24})" color="${c}">${path(name)}</g>`;
  function motion(x,y,X,Y,c=color(0)) {
    // Animate only the payload. All routing remains visible with reduced motion.
    if (matchMedia('(prefers-reduced-motion: reduce)').matches) return '';
    return `<g transform="translate(${x} ${y})"><g><circle r="11" fill="${c}" opacity=".17"/><rect x="-6" y="-5" width="12" height="10" rx="3" fill="${c}" stroke="var(--card)" stroke-width="1.6"/><animateMotion path="M0 0L${X-x} ${Y-y}" dur="1.25s" repeatCount="indefinite"/></g></g>`;
  }
  const view = (height,body) => `<svg class="lab-view" width="860" height="${height}" viewBox="0 0 860 ${height}" xmlns="http://www.w3.org/2000/svg">${body}</svg>`;
  const scene = (steps,draw,hint) => ({steps,draw,hint});
  const layers = [
    ['应用层','应用层','HTTP / DNS','报文','规定请求、响应及状态码的含义。浏览器会组装请求行、字段和可选的正文。','GET / HTTP/1.1'],
    ['表示层','应用层','UTF-8 / JSON','表示格式','约定字符、数值和对象如何表示为字节。UTF-8 是字符编码，JSON 是数据交换格式。','Content-Type: application/json'],
    ['会话层','应用层','RPC 会话','会话状态','组织对话、检查点和恢复过程。互联网应用通常自行维护会话，或借助库来管理。','会话 ID · 检查点'],
    ['传输层','传输层','TCP / UDP','段或数据报','利用端口找到目标应用。TCP 为字节流提供有序交付，UDP 保留消息边界。','源端口 · 目标端口 · 校验和'],
    ['网络层','网际层','IPv4 / IPv6','IP 数据包','标识源和目的地址，帮助路由器选择下一跳。每经过一台 IPv4 路由器，TTL 至少减一。','源 IP · 目的 IP · TTL'],
    ['数据链路层','链路层','Ethernet / Wi-Fi','帧','在本条链路上传输帧。以太网目的 MAC 对应本地目标或下一跳，路由器会重新封装。','目的 MAC · 源 MAC · 类型 · FCS'],
    ['物理层','链路层','1000BASE-T','比特','将比特编码为介质可携带的信号。物理层决定电、光或无线信号的编码和发送方式。','符号 · 信号电平 · 时钟']
  ];
  function model(){
    return scene(layers.map(([o,t,,,d,f],i)=>['L'+(7-i)+' '+o+' → TCP/IP '+t,d+'　观察字段或要素：'+f]),i=>{
      let out = text(173,26,'OSI 七层模型',15,'var(--muted)',600)+text(417,26,'常见示例',15,'var(--muted)',600)+text(682,26,'TCP/IP 四层模型',15,'var(--muted)',600);
      const map=[0,0,0,3,4,5,5], span=[3,0,0,1,1,2,0];
      layers.forEach(([o,t,p,u],j)=>{
        const c=color(j),y=50+j*44,active=i===j;
        const ty=50+map[j]*44+(span[map[j]]*44-6)/2;
        out+=line(296,y+19,547,ty,active?c:'var(--lab-edge)',active?'':'5 4');
        out+=hit(j,o+' · '+p,box(38,y,258,38,active?c:'var(--card)',c,9)+
          text(68,y+19,'L'+(7-j),15,active?'white':c,700)+text(99,y+19,o,16,active?'white':'var(--ink)',600,'start')+
          text(284,y+19,u,13,active?'white':'var(--muted)',500,'end')+
          box(345,y+4,148,30,'var(--card)',active?c:'var(--line)')+text(419,y+19,p,14,active?c:'var(--muted)',600));
        if(span[j]){
          const on=map[i]===j;
          out+=hit(j,t,box(547,y,270,span[j]*44-6,on?'var(--lab-tint)':'var(--card)',on?color(0):'var(--line)')+
            text(682,ty,t,17,on?color(0):'var(--ink)',650));
        }
      });
      return view(375,out);
    },'这是职责近似映射。真实协议可能跨越多层，TCP/IP 也常拆成五层教学。');
  }
  function packet(){
    const rows = [
      ['应用','HTTP','数据','应用生成请求','浏览器写出 HTTP 请求。为看清每个头部，本例使用明文 HTTP/1.1，假设请求共 100 字节。'],
      ['传输','TCP','TCP 头','添加 TCP 首部','TCP 把字节流的一段与源端口、目的端口、序号等组装成报文段。此处首部取 20 字节。'],
      ['网络','IPv4','IP 头','添加 IP 首部','IPv4 添加源地址、目的地址等信息。这里使用无选项的 20 字节首部。'],
      ['链路','以太网','帧头','组装以太网帧','本跳的目的 MAC、源 MAC 与类型字段组成 14 字节帧头。帧末添加 4 字节帧校验序列 FCS。'],
      ['物理','信号','比特','发送到物理介质','网卡把帧编码为信号。在本示例中，两台主机位于同一以太网。'],
      ['物理','信号','比特','接收信号','接收端网卡恢复比特序列，交给链路层。'],
      ['链路','以太网','帧头','校验并拆帧','检查目的 MAC 和 FCS，接收有效帧。根据类型字段将载荷交给 IPv4。'],
      ['网络','IPv4','IP 头','取出 TCP 段','IPv4 检查目的地址和首部校验和。协议字段 6 表示将载荷交给 TCP。'],
      ['传输','TCP','TCP 头','交付有序字节流','TCP 核对校验和和序号，将连续的字节交给匹配的连接。应用看到的是流，分段边界不会保留。'],
      ['应用','HTTP','数据','应用读取请求','服务端按 HTTP 语法解析请求，准备返回响应。']
    ];
    const sizes=[100,20,20,14,4], names=['HTTP','TCP','IPv4','帧头','FCS'];
    return scene(rows.map(r=>r.slice(3)),i=>{
      const j=i<=4?i:9-i, flags=[3,2,1,0,4].filter(k=>k<=Math.min(3,j)||k===4&&j>=3);
      let out='';
      for (const side of [0,1]){
        const x=side?665:21;
        out+=glyph(x+27,34,side?'server':'monitor',color(0))+text(x+104,34,side?'接收端':'发送端',17,'var(--ink)',650);
        for(let k=0;k<5;k++){
          const idx=side?9-k:k,y=69+k*52,active=idx===i,c=color(k);
          if(k>0) out+=line(x+87,y-12,x+87,y,idx<=i?c:'var(--lab-edge)');
          out+=hit(idx,rows[idx][3],box(x,y,174,40,active?c:'var(--card)',idx<=i?c:'var(--line)')+
            text(x+15,y+20,rows[idx][0]+'层',15,active?'white':'var(--ink)',600,'start')+
            text(x+160,y+20,rows[idx][1],14,active?'white':c,600,'end'));
        }
      }
      out+=box(219,69,422,181)+text(430,98,rows[i][3],18,'var(--ink)',650);
      const width=[103,73,73,67,52];
      let x=430-flags.reduce((a,k)=>a+width[k]+4,0)/2+2;
      for(const k of flags){
        out+=hit(i<=4?Math.min(3,k):9-Math.min(3,k),names[k]+' '+sizes[k]+' 字节',
          box(x,125,width[k],58,color(k),'none',7)+text(x+width[k]/2,143,names[k],15,'white',650)+text(x+width[k]/2,165,sizes[k]+' B',13,'white'));
        x+=width[k]+4;
      }
      out+=text(430,216,'当前合计 '+flags.reduce((a,k)=>a+sizes[k],0)+' 字节',15,color(0),650);
      out+=line(195,297,665,297,color(0),'6 6')+text(430,329,'以太网链路',14,'var(--muted)');
      if(j===4)out+=motion(195,297,665,297);
      else if(i<4)out+=motion(108,109+j*52,108,121+j*52,color(j));
      else if(i<9)out+=motion(752,69+j*52,752,57+j*52,color(j));
      return view(352,out);
    },'点选层或字段跳转。单段、无选项、无 VLAN，长度不含前导码与帧间隙，图形宽度不按字节比例绘制。');
  }

  // Message labels sit between time-ordered lanes. Arrival state changes are shown on each side.
  function sequence(lanes,messages,hint){
    const dx=(lanes.length>2?700:518)/(lanes.length-1),at=i=>430+(i-(lanes.length-1)/2)*dx;
    const gap=Math.min(80,Math.max(38,Math.round(277/messages.length))),height=90+messages.length*gap;
    return scene(messages.map(s=>s.slice(3,5)),i=>{
      let svg='';
      lanes.forEach(([name,ic],index)=>{
        let x=at(index);
        svg+=line(x,62,x,height-18,'var(--lab-edge)','5 4')+box(x-74,15,148,45)+
          glyph(x-50,37,ic,color(index),22)+text(x+12,37,name,15,'var(--ink)',600);
      });
      messages.forEach(([a,b,label,title,,left,right],j)=>{
        const sign=b>a?1:-1,x=at(a),X=at(b),y=64+gap*(j+0.5),mid=(x+X)/2;
        const c=j===i?color(a):j<i?'var(--muted)':'var(--lab-edge)';
        const w=Math.min(Math.abs(X-x)-24,26+Array.from(label).reduce((s,ch)=>s+(ch.charCodeAt(0)>255?15:8.7),0));
        svg+=line(x,y,X,y,c,j>i?'5 4':'',j===i?2.5:1.6)+
          '<circle cx="'+x+'" cy="'+y+'" r="4" fill="'+c+'"/>'+
          '<path d="M'+X+' '+y+' l'+(-10*sign)+' -5v10Z" fill="'+c+'"/>';
        if(i===j)svg+=motion(x,y,X,y,c);
        const f=i===j?'white':j<i?'var(--ink)':'var(--muted)';
        svg+=hit(j,title,box(mid-w/2,y-15,w,30,j===i?c:'var(--card)',j===i?c:'var(--line)',8)+
          text(mid,y,label,14,f,600)+(left?text(85,y,left,13,i===j?c:'var(--muted)',600):'')+
          (right?text(775,y,right,13,i===j?c:'var(--muted)',600):''));
      });
      return view(height,svg);
    },hint);
  }
  const pair=[['客户端','monitor'],['服务器','server']];
  const sequences={
    tcp:()=>sequence(pair,[
      [0,1,'SYN     Seq=100','客户端请求同步','客户端选择初始序号 100，发送带 SYN 的报文。服务器在 LISTEN 状态收到请求，为此连接进入 SYN-RECEIVED 状态并准备回复。','SYN-SENT','SYN-RECEIVED'],
      [1,0,'SYN + ACK     Seq=700     Ack=101','服务器同步并确认','服务器选择自己的初始序号 700。确认号 101 表示期待客户端从 101 开始发，SYN 占用一个序号。客户端收到有效的 SYN + ACK 后进入 ESTABLISHED 并发送确认。','ESTABLISHED','SYN-RECEIVED'],
      [0,1,'ACK     Seq=101     Ack=701','客户端完成确认','客户端确认服务器的 SYN 后进入 ESTABLISHED。服务器收到有效确认也进入此状态。纯 ACK 不消耗序号。','ESTABLISHED','ESTABLISHED']
    ],'时间从上向下。两侧标注接收方处理完当前报文后的连接状态。示例没有携带数据，初始序号仅用于演算。点击任意报文查看解释。'),
    close:()=>sequence(pair,[
      [0,1,'FIN + ACK     Seq=125     Ack=840','客户端关闭发送方向','客户端不再发送新数据，发出 FIN。服务器收到后得知这个方向的字节流已结束。','FIN-WAIT-1','CLOSE-WAIT'],
      [1,0,'ACK     Seq=840     Ack=126','服务器确认 FIN','服务器确认 126，FIN 也占用一个序号。客户端仍可以接收数据，服务器可以等应用处理完再关闭。','FIN-WAIT-2','CLOSE-WAIT'],
      [1,0,'FIN + ACK     Seq=840     Ack=126','服务器关闭发送方向','本例中服务器没有更多数据，应用关闭套接字后发出 FIN，等待最后的确认。','TIME-WAIT','LAST-ACK'],
      [0,1,'ACK     Seq=126     Ack=841','客户端确认并等待','服务器收到确认后关闭。客户端在 TIME-WAIT 停留 2 倍最大报文段生存期，以便重发最后的 ACK，并等待旧报文过期。','TIME-WAIT','CLOSED']
    ],'假设主动关闭方是客户端，旁注表示这一步完成后的状态。服务器的 ACK 与 FIN 也可以合并。'),
    dns:(cached)=>sequence([['浏览器','monitor'],['递归解析器','server'],['根服务器','cloud'],['.com 服务器','grid'],['权威服务器','db']],[
      [0,1,'查询 A 记录','提出递归请求','浏览器和系统本地缓存未命中，存根解析器请递归解析器给出 www.example.com 的 IPv4 地址。'],
      ...cached?[]:[
        [1,2,'查询根','从根开始','递归解析器没有可用的缓存结果，从配置的根服务器地址开始查询。'],
        [2,1,'.com 委派','找到顶级域','根服务器返回 .com 的名称服务器记录，并按需附带地址。'],
        [1,3,'查询 .com','访问顶级域服务器','递归解析器继续查找负责 example.com 的服务器。'],
        [3,1,'域名委派','获得权威服务器线索','顶级域返回 example.com 的委派。若缺少可用地址，解析器还需查询名称服务器本身的地址。'],
        [1,4,'查询 www.example.com','查询权威答案','递归解析器向权威服务器请求目标主机的 A 记录。'],
        [4,1,'A 记录 + TTL','接收并缓存','此例权威服务器返回示意地址 192.0.2.20。解析器根据记录的 TTL 缓存结果。']
      ],
      [1,0,'返回地址',cached?'从递归缓存回答':'将地址交给客户端',cached?'递归解析器已有未过期的缓存结果，直接回复，无需继续访问根、顶级域和权威服务器。':'递归解析器返回地址，浏览器据此建立连接。IPv6 地址对应 AAAA 记录，实际可能同时查询。']
    ],'使用文档保留地址，省略别名、失败重试与 DNSSEC 校验。委派和最终答案都可能单独被缓存。'),
    tls:()=>sequence(pair,[
      [0,1,'ClientHello + key_share','提出协商参数','客户端发出支持的版本、密码套件和临时密钥交换参数等。这里假定双方支持相同的密钥交换组。'],
      [1,0,'ServerHello + key_share','协商握手密钥','服务器选择参数并回复自己的密钥交换信息。双方分别计算共享秘密，派生握手密钥，后续握手消息受到加密保护。'],
      [1,0,'EncryptedExtensions','确认扩展','服务器在加密通道内确认协商的扩展，例如选择 HTTP/2 作为应用协议。此时客户端尚未完成服务器身份验证。'],
      [1,0,'Certificate + CertificateVerify','验证网站身份','浏览器验证证书链、有效期与域名，再用证书公钥验证服务器对握手上下文的签名。服务器私钥始终留在服务器一侧。'],
      [1,0,'Finished','确认服务端握手记录','客户端检查服务端 Finished，验证密钥和握手记录的一致性。双方可派生应用流量密钥。'],
      [0,1,'Finished','完成客户端确认','客户端也发送 Finished，服务器验证。之后浏览器可以用应用密钥发送请求。'],
      [0,1,'Application Data','发送加密请求','双方使用不同方向的对称流量密钥保护应用数据，认证加密同时检测篡改。连接复用时，无须为每个请求重做握手。']
    ],'仅展示基于证书认证的 TLS 1.3 完整握手。按消息排列，多条消息可以共用一个传输报文段。')
  };

  function graph(nodes,edges,route,hint){
    const steps=route.map(([key,t,d])=>[t||nodes[key][2],d||nodes[key][4]]);
    return {...scene(steps,i=>{
      const curr=route[i][0],prior=route[i-1]?.[0],done=route.slice(0,i+1).map(s=>s[0]);
      let out='';
      edges.forEach(([a,b])=>{
        const [x,y]=nodes[a],[X,Y]=nodes[b];
        const on=curr===a&&prior===b||curr===b&&prior===a;
        const passed=done.some((p,k)=>p===a&&done[k-1]===b||p===b&&done[k-1]===a);
        out+=line(x,y,X,Y,on?color(0):passed?'var(--lab-trail)':'var(--lab-edge)',passed?'':'5 5',on?3:2);
        if(on)out+=curr===b?motion(x,y,X,Y):motion(X,Y,x,y);
      });
      Object.entries(nodes).forEach(([key,[x,y,name,ic,,tone=0]])=>{
        const active=curr===key,c=color(tone),w=Math.max(80,16+Array.from(name).reduce((n,char)=>n+(char.charCodeAt(0)>255?15:9),0));
        out+=hit(key,name,(active?'<circle cx="'+x+'" cy="'+y+'" r="39" opacity=".12" fill="'+c+'"/>':'')+
          box(x-28,y-28,56,56,active?c:'var(--card)',done.includes(key)?c:'var(--line)',16)+
          glyph(x,y,ic,active?'white':c,31)+box(x-w/2,y+33,w,25,'var(--card)','none',7)+text(x,y+45,name,15,active?c:'var(--ink)',600),'node');
      });
      return view(345,out);
    },hint),nodes};
  }
  const graphs={
    home:(local)=>graph({
      phone:[76,164,'手机','phone','手机通过无线网卡接入家庭 Wi-Fi，通常用 DHCP 获取地址、掩码、网关和 DNS 配置。'],
      ap:[217,164,'无线 AP','wifi','无线接入点把无线终端桥接到局域网。本例把常集成于无线路由器中的接入点单独画出。',1],
      gw:[360,164,'家庭网关','router','设备集成交换、路由和防火墙功能。跨网段时查路由表，同网段流量由交换模块按 MAC 转发。',2],
      nas:[469,54,'网络存储','db','NAS 是局域网内的存储设备。手机和 NAS 在同一子网时，文件传输无需绕到互联网。',4],
      pc:[469,271,'有线电脑','monitor','电脑用以太网线连接网关的交换端口，和手机共享局域网。',4],
      ont:[519,164,'光猫','grid','光网络终端终结运营商光接入链路，向家庭网关提供以太网接口。这里使用桥接模式。',1],
      wan:[655,164,'运营商','cloud','运营商接入网把流量汇聚到骨干网，沿途路由器按目的地址转发。'],
      web:[786,164,'网站','server','站点服务器收到请求后，向客户端返回网页内容。',4]
    },[['phone','ap'],['ap','gw'],['gw','nas'],['gw','pc'],['gw','ont'],['ont','wan'],['wan','web']],
    [['phone'],['ap'],['gw',local?'局域网交换':'路由与地址转换',local?'手机与 NAS 同网段，手机通过 ARP 得到 NAS 的 MAC，网关中的交换模块负责转发该帧。':'手机把帧发给默认网关。网关路由转发，此 IPv4 示例还用 NAT 将私网源地址和端口映射到出口。'],...local?[['nas']]:[['ont'],['wan'],['web']]],
    '点选设备查看职责。假设终端未开启隔离，手机和网络存储位于同一 IPv4 子网。'),
    enterprise:(mode)=>graph({
      guest:[67,62,'访客终端','phone','访客无线网络划入单独的虚拟局域网，通常只允许访问互联网。',3],
      staff:[67,253,'员工终端','monitor','员工在办公网中访问指定的应用服务，设备和用户身份仍需验证。'],
      sw:[215,163,'接入交换机','grid','按端口或无线网络区分 VLAN，将不同业务流量分开传到汇聚层。',1],
      core:[362,163,'核心交换机','balance','核心三层交换机汇聚各 VLAN 的流量，按路由和组织策略引导流量经过安全边界。',2],
      fw:[504,163,'防火墙','firewall','按源区域、目标、应用与连接状态限制访问。本例允许员工访问应用区，禁止访客访问内部应用。',3],
      wan:[650,62,'互联网','cloud','外部访问经安全边界，服务器区使用独立的访问规则。'],
      app:[650,253,'应用区','server','应用服务验证身份和业务权限。只有获准的工作负载能通过受控接口访问数据库。',1],
      db:[790,253,'数据库','db','数据区仅向允许的服务身份和网络开放，普通终端不能直接连接。',4]
    },[['guest','sw'],['staff','sw'],['sw','core'],['core','fw'],['fw','wan'],['fw','app'],['app','db']],
    [[mode?'guest':'staff'],['sw'],['core'],['fw',mode===2?'拒绝跨区请求':'检查访问策略',mode===2?'访客尝试访问内部应用，防火墙按分区规则拒绝流量，并记录拒绝原因。请求到此结束。':mode?'访客外网策略允许这条连接，流量从互联网出口转发。':'员工网络的 HTTPS 请求符合访问应用区的策略。应用仍要检查登录身份。'],...mode===2?[]:mode?[['wan']]:[['app'],['db']]],
    '逻辑拓扑简化了无线接入点、冗余链路和数据库前的隔离设备。各区域实际权限由部署策略决定。'),
    cdn:(mode)=>graph({
      c:[75,150,'浏览器','monitor','用户请求可以公开缓存的静态文件，域名已解析到某个边缘节点。'],
      edge:[238,150,'CDN 边缘','cloud','边缘节点检查缓存键、新鲜度和缓存策略。可直接复用的副本无需联系源站。',1],
      cache:[396,56,'边缘缓存','db','边缘节点本地保存可缓存的响应，通过新鲜度规则决定是否可用。',4],
      lb:[443,233,'负载均衡器','balance','回源请求被分配给健康实例。可以按权重、轮询或活动连接数等策略分配。',2],
      a:[636,126,'源站 A','server','A 实例处理请求，生成响应。',1],
      b:[636,256,'源站 B','server',mode===2?'A 健康检查失败，调度器选择 B。':'B 也是可选实例。本次请求选择哪个实例，由调度策略与健康状态决定。',1],
      db:[791,185,'对象存储','db','两个源站读取同一份对象，避免切换实例时文件版本不一致。',4]
    },[['c','edge'],['edge','cache'],['edge','lb'],['lb','a'],['lb','b'],['a','db'],['b','db']],
    [['c'],['edge'],['cache',mode?'缓存未命中':'命中有效缓存',mode?'这里没有可直接复用的副本，需要向源站请求文件。':'缓存中的公开资源仍然新鲜，符合复用条件。此次访问没有到达负载均衡器。'],['edge',mode?'构造回源请求':'读取已有响应',mode?'边缘节点通过已配置的回源地址请求对象。':'取出缓存的响应头与对象内容，准备返回。'],
    ...mode?[['lb'],[mode===2?'b':'a'],['db'],[mode===2?'b':'a','生成响应','源站带上 Cache-Control 等缓存控制字段，将对象内容交给负载均衡器。'],['lb','转发响应','负载均衡器把响应转回边缘节点。'],['edge','存入边缘缓存','如果符合共享缓存的要求，边缘节点会保存响应，供后续访问复用。']]:[],
    ['c','浏览器接收','本次请求完成。源站收到 '+(mode?'1':'0')+' 次请求。']],
    '仅模拟单个公开对象。私有响应、重新验证及多级缓存可能产生不同路径。'),
    request:(version)=>graph({
      c:[72,178,'浏览器','web','解析 URL、管理缓存和连接，解码响应并渲染页面。'],
      dns:[205,58,'DNS','db','递归解析器返回域名对应的地址，后续网页数据通常不再经过它。',2],
      sw:[207,260,'交换机','grid','转发本地以太网帧，依据 MAC 地址定位网关所在端口。',1],
      r:[354,260,'路由器','router','负责离开局域网的下一跳转发。这里用一台设备概括沿途多跳。',1],
      edge:[466,126,'CDN 边缘','cloud','终结客户端安全连接，本例因动态请求需要回源。'],
      lb:[599,56,'负载均衡','balance','把回源请求分发到一个健康的应用服务实例。',2],
      app:[741,139,'应用服务','server','校验请求参数、处理业务并按需读取数据库。',1],
      db:[741,263,'数据库','db','根据授权查询返回业务所需数据。',4]
    },[['c','dns'],['c','sw'],['sw','r'],['r','edge'],['edge','lb'],['lb','app'],['app','db']],
    [['c','解析网址','浏览器拆出协议 HTTPS、主机 www.example.com、默认端口 443 和路径 /。'],
      ['c','检查本地缓存','假设没有可复用的网页副本、连接或 DNS 记录，浏览器启动一次新的网络访问。'],
      ['dns','查询域名','浏览器借助解析器查找目标地址。图中 DNS 连线表示逻辑查询，实际报文也会走网络。'],
      ['c','得到目标地址','此例使用文档地址 192.0.2.20，代表 CDN 边缘节点。真实部署可能同时返回多个 IPv4 与 IPv6 地址。'],
      ['c','选择路由与下一跳','系统按路由表选择网关。若邻居缓存中没有记录，会先用 ARP 查出网关的 MAC 地址。'],
      ['sw','局域网转发','交换机把连接的首个以太网帧转到默认网关端口。'],
      ['r','跨越互联网','路由器减少 TTL 并按目的 IP 查表转发。之后每个方向的每次通信也都需要跨越实际网络。'],
      ['edge',version===2?'QUIC 启动':'TCP 三次握手',version===2?'假设浏览器已知服务端支持 HTTP/3。客户端在 UDP 上发送 QUIC Initial，同时携带 TLS ClientHello。':'客户端与边缘节点通过 SYN、SYN + ACK 和 ACK 建立 TCP 连接。'],
      ['edge','验证身份与协商密钥',version===2?'QUIC 集成 TLS 1.3 握手，在连接建立期间验证服务端证书、协商 h3 与流量密钥。':'TCP 建立后，TLS 验证网站身份、建立密钥，应用层协议协商选中 '+(version?'h2。':'http/1.1。')],
      ['edge','处理 HTTP 请求',['HTTP/1.1 发出请求行与首部，经 TLS 保护，同一连接通常顺序复用。','HTTP/2 用二进制帧承载多个并发流，共享一条 TCP 连接。','HTTP/3 通过 QUIC 流发送请求，不同流之间不必按同一个字节序列交付。'][version]+' 这里假设未命中 CDN 缓存。'],
      ['lb'],['app'],['db'],['app','构造响应','服务读取结果，生成状态码、响应头和 HTML 正文。'],
      ['lb','响应返回负载均衡器','经本次请求对应的连接返回响应。实际系统还可能压缩、缓存响应或流式转发。'],
      ['edge','边缘节点发送响应','边缘节点按客户端协商的协议封装并加密响应。'],
      ['r','返回客户端网络','响应在互联网中逐跳转发，来回路径不一定对称。'],['sw','转发到终端','交换机将返回帧转交给终端网卡。'],
      ['c','解析与渲染','浏览器解析 HTML，构建 DOM 与 CSSOM，执行布局、绘制与合成。子资源加载和脚本执行可能穿插其中。'],
      ['c','复用或关闭连接',version===2?'QUIC 连接可复用，结束时发送 CONNECTION_CLOSE 或等待空闲超时。':'浏览器优先复用合适的连接，关闭时可依次结束 TLS 和 TCP。']
    ],'以假想站点架构展示一次完整访问，握手往返合并为阶段，图中的域名与设施不表示该示例域名的真实部署。')
  };

  function crypto(){
    return scene([
      ['对称加密 · 共享密钥','两端先通过安全渠道得到相同密钥 K。任何知道 K 的人都可能解密，所以密钥需要保密。'],
      ['对称加密 · 保护消息','例如使用 AES-GCM 保护正文，密文和认证标签一起传输。使用相同密钥时不能重复使用随机数 nonce。'],
      ['对称加密 · 认证后读取','接收端用同一密钥和相应 nonce 验证并解密。验证失败就丢弃，不能把未验证的数据交给应用。'],
      ['公钥加密 · 获得公钥','接收端生成密钥对，只公开公钥。发送端要先确认公钥确实属于目标接收端。'],
      ['公钥加密 · 发送密文','发送端用接收方的公钥加密短消息。公钥可以公开，仅凭加密无法证明发送者身份。'],
      ['公钥加密 · 私钥解密','接收端使用自己的私钥解密。TLS 1.3 通常使用临时密钥交换和证书签名建立密钥，再用对称机制保护正文。']
    ],i=>{
      let svg='';
      ['对称加密','公钥加密'].forEach((name,n)=>{
        const y=89+n*159,c=color(n?2:0);
        svg+=box(16,y-70,828,142,'var(--card)',Math.floor(i/3)===n?c:'var(--line)',14)+text(105,y-10,name,18,c,650)+text(105,y+18,n?'不同密钥':'同一密钥',14,'var(--muted)');
        ['发送端','加密传输','接收端'].forEach((t,k)=>{
          const x=275+k*217,start=3*n+k,active=i===start;
          if(k>0)svg+=line(x-143,y,x-73,y,c,'4 4')+glyph(x-108,y,'arrow',c,21);
          if(active&&k!==2)svg+=motion(x+71,y,x+144,y,c);
          const labels=n?['接收方公钥','密文','接收方私钥']:['密钥 K','密文与标签','密钥 K'];
          svg+=hit(start,labels[k],box(x-73,y-48,146,96,active?c:'var(--card)',c)+
            glyph(x,y-26,k===1?'mail':k===0?'key':'lock',active?'white':c,22)+
            text(x,y+2,t,14,active?'white':'var(--muted)')+text(x,y+27,labels[k],16,active?'white':c,650));
        });
      });
      return view(339,svg);
    },'两种加密模式分开展示。图中省略了参数和编码，仅说明密钥角色，不执行真实加密。');
  }
  function compare(noLoss){
    return scene([
      ['准备发送','将 A、B、C 视为三段连续字节与三份独立数据报。为突出交付行为，省略连接建立。'],
      ['第一份到达','两端应用都拿到了 A。TCP 接收端确认已经收到的连续字节。'],
      noLoss?['第二份到达','B 顺利到达。TCP 应用看到连续字节 AB，UDP 应用可单独读取 B 数据报。']:['第二份在途中丢失','TCP 与 UDP 都可能遇到丢包。此时两边的应用都还只读到 A。'],
      noLoss?['第三份到达','此次没有模拟丢包和乱序，三个 UDP 数据报都到达，TCP 交付 ABC。']:['第三份先到达','TCP 接收端可先缓存 C，等待缺口补齐。UDP 把 C 单独交给应用，应用若需要 B，就要自行处理缺失。'],
      noLoss?['比较交付边界','TCP 应用可能分多次读取 ABC，也可能一次读完。UDP 每个数据报有独立的边界。']:['TCP 重传成功','发送端检测到丢失并重传 B，TCP 接收方现在能够交付连续的 ABC。UDP 本身没有自动重传机制。']
    ],i=>{
      let svg='';
      ['TCP','UDP'].forEach((name,n)=>{
        const y=94+n*156,c=color(n),gap=!noLoss&&(n===1||i<4);
        svg+=box(18,y-71,824,140)+text(100,y-9,name,24,c,700)+text(100,y+20,n?'数据报':'字节流',14,'var(--muted)');
        ['A','B','C'].forEach((label,k)=>{
          const x=209+123*k,lost=gap&&k===1&&i>=2;
          const fg=i<=k?'var(--muted)':lost?color(5):c;
          svg+=hit(k+1,'发送 '+label,box(x-45,y-38,90,51,i===k+1?fg:'var(--card)',fg,9)+text(x,y-12,label,18,i===k+1?'white':fg,700)+text(x,y+35,i<=k?'等待':lost?'丢失':k===1&&!noLoss?'重传成功':k===2&&gap&&!n?'暂存':'到达',14,fg));
        });
        const delivered=k=>!k?'—':'A'+(k>=2&&(noLoss||(!n&&k===4))?(n?' · B':'B'):'')+
          (k>=3&&(n||noLoss||k===4)?(n?' · C':'C'):'');
        const current=delivered(i);
        svg+=line(510,y,608,y,c,'4 4')+glyph(596,y,'arrow',c)+text(725,y-26,'应用已读',14,'var(--muted)')+
          text(725,y+10,current,23,c,700);
        // Only animate bytes that really reach the application, not out-of-order TCP data.
        if(i&&current!==delivered(i-1))svg+=motion(510,y,608,y,c);
      });
      return view(341,svg);
    },'固定场景，未按真实时延绘制。TCP 连接也可能因持续丢包而失败，UDP 应用可以另行实现可靠传输。');
  }

  // Each leaf supplies a check or a reversible next action, never a command to change security settings.
  const faults=[
    ['Wi-Fi 已连但无法上网','本机获得有效地址与默认路由了吗？','查看系统网络详情。检查地址、前缀和默认网关，Windows 可运行 ipconfig /all。','同一 Wi-Fi 下其他设备也无法上网吗？','检查 DHCP 或网络准入。若只有 169.254.x.x 地址且没有可用的 IPv6 路由，重新连接后复查租约。','检查光猫和网关的上联指示及运营商公告。用已知正常网络复测相同网址。','检查本机是否需要门户登录，再看代理、DNS 和系统时间。尝试同一网络的其他已知正常服务。'],
    ['IP 可达但域名失败','nslookup 能返回预期地址吗？','运行 nslookup www.example.com，再把 www.example.com 换成目标域名，区分 NXDOMAIN 和查询超时。','仅一个浏览器失败吗？','查询超时先检查 DNS 服务可达性。若 NXDOMAIN，核对拼写与域名记录，确认是否需要连接组织网络。','对照该浏览器的安全 DNS、代理与扩展设置，使用干净的测试配置再试。','对比系统解析结果、hosts 文件和 IPv4/IPv6 路径。直接访问 IP 还可能因为虚拟主机或证书名而失败。'],
    ['网页加载缓慢','开发者工具中首字节等待占比最高吗？','打开 Network，重载一次，在 Timing 中比较 DNS、连接、等待与内容下载。','换到已知正常网络后仍然较慢吗？','连接阶段长先分开查看 DNS、TCP 和 TLS。下载阶段长就比较资源体积和吞吐量，渲染慢则查看主线程。','对照同站点静态文件，记录请求 ID 与耗时，检查服务端处理、缓存和数据库。','用同样的资源和缓存条件复测，确认原网络的排队、丢包与 Wi-Fi 信号。'],
    ['连接超时','浏览器已经收到 HTTP 状态码吗？','对自己的测试服务使用 curl -v --max-time 10 URL，查看最后完成的阶段。记录日志时隐藏凭据。','状态码是 504 吗？','按解析、建立连接、TLS 的顺序检查最后成功的阶段，确认目标地址、监听端口和允许的网络路径。','网关已经响应。核对回源地址、上游服务耗时和网关超时日志。','响应已经开始，检查响应体是否完整、是否为长连接，以及客户端的读取超时。'],
    ['HTTPS 证书异常','系统日期与时区正确吗？','打开浏览器证书详情，记录域名、有效期、签发者和具体错误。不要跳过证书警告。','证书覆盖当前域名且仍在有效期内吗？','通过可信时间服务校准系统时间，重新打开网页检查。','检查服务器是否发送完整的中间证书链，确认系统信任库和组织代理配置。','核对网址，站点管理员应更新匹配域名的有效证书，并确认各入口都部署成功。'],
    ['API 请求失败','Network 面板能看到响应状态码吗？','先查看请求方法、URL、预检请求和控制台错误。避免分享令牌、Cookie 或个人数据。','状态码在 400 到 499 之间吗？','查找浏览器拦截、CORS 预检失败、证书或连接错误，核对服务端允许的来源和方法。','检查路径、方法、授权范围和内容类型，按错误响应修正请求。429 需按服务端提示稍后重试。','5xx 时查网关与应用日志。若 2xx 仍报错，核对响应格式、解析方式和跨域响应头。'],
    ['本地端口被占用','相同协议与地址上能找到监听进程吗？','Windows 可用 netstat -ano，Linux 可用 ss -lntup，macOS 可用 lsof -nP -i，按端口和 PID 识别本机服务。','监听者是本项目的旧实例吗？','确认 IPv6 通配监听、容器端口映射、权限与保留端口。区分绑定失败和外部连接失败。','在该项目原控制台正常退出旧实例，再启动并检查监听状态。','保留现有服务，给新项目配置一个空闲端口，并同步修改本地客户端配置。'],
    ['延迟高或丢包','本地网关的时延也不稳定吗？','在获准网络对网关和目标做少量对照测量，并与实际请求耗时比较。ICMP 可能被限速。','改用有线连接后有改善吗？','对照不同时间段及目标的请求表现，检查上行占用、出口排队与远端服务。单一中间跳丢包不代表链路故障。','对比近距离和远距离的无线信号，检查信道拥挤、干扰和接入点负载。','检查网线、交换端口与网关负载，再暂停本机大流量任务复测。']
  ];
  function diagnose(mode,route){
    const [name,q1,check,q2,...answers]=faults[mode];
    const idx=route[0]===0?0:route[1]===1?1:2;
    const end=route[0]===0||route.length===2;
    const q=route.length?q2:q1;
    const title=end?'建议核查方向':q;
    const btn=(act,label)=>'<button type="button" data-action="'+act+'">'+label+icon('arrow')+'</button>';
    const tools=(end?btn('restart','重新排查'):btn('yes','是')+btn('no','否'))+(route.length?btn('back','返回上一步'):'');
    return {...scene([[title,end?answers[idx]:route.length?'根据刚才的观察继续核对。若不确定，可以返回重新检查。':check]],()=>{
      let out=text(430,25,name,17,color(0),650);
      const node=(x,y,t,w,on,choice)=> {
        const inner=box(x-w/2,y-24,w,48,on?color(0):'var(--card)',on?color(0):'var(--line)')+text(x,y,t,15,on?'white':'var(--ink)',600);
        return choice?hit(choice,t,inner,'choice'):inner;
      };
      const branch=(x,y,z,Y,yes,flag)=>line(x,y,z,Y,flag?color(0):'var(--lab-edge)','5 3')+box((x+z)/2-16,(y+Y)/2-13,32,26)+text((x+z)/2,(y+Y)/2,yes?'是':'否',14,color(0),600);
      out+=branch(430,89,181,182,false,route[0]===0)+branch(430,89,560,182,true,route[0]===1);
      out+=branch(560,182,407,287,false,end&&idx===2)+branch(560,182,714,287,true,end&&idx===1);
      out+=node(430,89,q1,510,!route.length)+node(181,182,'查看建议 A',184,end&&idx===0,'0')+
        node(560,182,q2,500,route[0]===1&&!end,'1')+node(407,287,'查看建议 C',180,end&&idx===2,'10')+node(714,287,'查看建议 B',180,end&&idx===1,'11');
      return view(342,out);
    },'点选流程图分支或回答下方问题。此工具只提供手动核查思路，不读取本机网络信息。'),tools};
  }
  const choices={
    home:['访问网站','读取 NAS'],enterprise:['员工访问应用','访客上网','访客访问内网'],
    request:['HTTP/1.1','HTTP/2','HTTP/3'],dns:['首次查询','递归缓存命中'],
    cdn:['命中缓存','回源','源站 A 异常'],compare:['第二份丢失','全部送达'],diagnose:faults.map(f=>f[0])
  };

  let cleanup;
  window.stopLab=()=>{cleanup?.();cleanup=null;};
  const startMode=(id,mode)=>id==='request'&&[0,1,2].includes(mode)?mode:0;
  window.mountLab=(container,requested,initialMode=0)=>{
    window.stopLab();
    const [id,title,desc,source]=catalog.find(row=>row[0]===requested)||catalog[0];
    const factory={packet,model,crypto,compare,diagnose,...sequences,...graphs}[id];
    const troubleshooting=id==='diagnose';
    let mode=startMode(id,initialMode),step=0,scale=1,timer=null,route=[],dataset=factory(mode,route);
    const cases=choices[id];
    const button=(name,label,ic=name,full=false)=>'<button type="button" data-action="'+name+'" title="'+label+'" aria-label="'+label+'">'+icon(ic)+(full?label:'')+'</button>';
    const scaleButtons=button('minus','缩小')+'<button type="button" data-action="fit" aria-label="恢复默认缩放" title="恢复默认缩放">100%</button>'+button('plus','放大')+button('full','全屏');
    const options=!cases?'':troubleshooting?'<label class="lab-select">现象<select aria-label="选择网络故障">'+cases.map((t,i)=>'<option value="'+i+'">'+t+'</option>').join('')+'</select></label>':
      '<div class="lab-switch">'+cases.map((t,n)=>'<button type="button" data-mode="'+n+'">'+t+'</button>').join('')+'</div>';
    container.innerHTML='<section class="lab-main"><header class="lab-head"><div><h2>'+title+'</h2><p>'+desc+'</p></div><span>原理模拟</span></header>'+
      '<div class="lab-canvas"><div class="lab-options">'+options+'<div class="lab-zoom">'+scaleButtons+'</div></div><div class="lab-scroll"><div class="lab-paper"></div></div></div>'+
      '<div class="lab-control">'+(troubleshooting?'':
        button('play','播放','play',true)+button('previous','上一步')+button('next','下一步')+button('reset','重置')+
        '<input type="range" min="1" value="1" step="1" aria-label="选择步骤"><output></output>')+'</div>'+
      '<div class="lab-detail" aria-live="polite"></div><footer class="lab-foot"><span></span>'+
      (source?rfc(source):'')+(id==='compare'?rfc(9293):'')+'</footer></section>';
    const root=container.firstElementChild,$=s=>root.querySelector(s),act=name=>$('[data-action="'+name+'"]');
    const paper=$('.lab-paper'),control=$('.lab-control'),range=$('.lab-control input'),detail=$('.lab-detail');
    const events=new AbortController(),opts={signal:events.signal};
    const toggle=(b,ic,label)=>{
      b.setAttribute('aria-label',label);b.title=label;b.innerHTML=icon(ic)+(b===act('play')?label:'');
    };
    function pause(){
      clearInterval(timer);timer=null;
      if(!troubleshooting)toggle(act('play'),'play','播放');
      paper.firstElementChild?.pauseAnimations?.();
    }
    function display(label,explain,tag){
      detail.innerHTML='<span>'+tag+'</span><div><h3>'+escapeHTML(label)+'</h3><p>'+escapeHTML(explain)+'</p></div>';
    }
    function draw(){
      const max=dataset.steps.length;
      const before=paper.querySelector(':focus');
      const focusIndex=before?[...paper.querySelectorAll('.lab-hit')].indexOf(before):-1;
      const previousAction=control.querySelector(':focus')?.dataset.action;
      paper.innerHTML=dataset.draw(step);
      if(focusIndex>=0)paper.querySelectorAll('.lab-hit')[focusIndex]?.focus({preventScroll:true});
      if(!timer)paper.firstElementChild.pauseAnimations?.();
      if(troubleshooting){
        control.innerHTML=dataset.tools;
        if(previousAction)(act(previousAction)||control.querySelector('button')).focus({preventScroll:true});
      }else{
        range.max=max;range.value=step+1;range.setAttribute('aria-valuetext',dataset.steps[step][0]);
        range.style.setProperty('--lab-pos',(100*step/(max-1))+'%');
        $('output').textContent=seq(step+1)+' / '+seq(max);
        act('previous').disabled=!step;act('next').disabled=step===max-1;
      }
      display(...dataset.steps[step],troubleshooting?'诊断':seq(step+1));
      $('.lab-foot span').textContent=dataset.hint;
      root.querySelectorAll('[data-mode]').forEach(b=>b.setAttribute('aria-pressed',+b.dataset.mode===mode));
      follow();
    }
    // Keep the active hop or message in view within the diagram, without moving the page.
    function follow(){
      const viewport=paper.parentElement;
      const focus=paper.querySelector('.lab-hit:focus')||paper.querySelector('[data-node] > circle')?.parentElement
          || (troubleshooting?paper.querySelector('[data-choice="'+route.join('')+'"]')||paper.querySelector('text')
             :paper.querySelector('[data-step="'+step+'"]'));
      if(focus && (viewport.scrollWidth>viewport.clientWidth||viewport.scrollHeight>viewport.clientHeight)){
        const outer=viewport.getBoundingClientRect(),rect=focus.getBoundingClientRect();
        if(rect.left<outer.left||rect.right>outer.right){
          viewport.scrollLeft+=(rect.left+rect.right-outer.left-outer.right)/2;
        }
        if(rect.top<outer.top||rect.bottom>outer.bottom){
          viewport.scrollTop+=(rect.top+rect.bottom-outer.top-outer.bottom)/2;
        }
      }
    }
    function start(){
      if(timer){pause();return;}
      if(step===dataset.steps.length-1)step=0;
      timer=setInterval(()=>{
        // Show the last transfer for a full interval before freezing its animation.
        if(step>=dataset.steps.length-1){pause();return;}
        step++;draw();
      },3200);
      toggle(act('play'),'pause','暂停');draw();
    }
    function go(i){pause();step=Math.min(dataset.steps.length-1,Math.max(0,i));draw();}
    function restart(m=mode,branch=[]){
      mode=m;route=branch;
      dataset=factory(mode,route);go(0);
    }
    function zoom(n){
      scale=Math.max(.5,Math.min(2,Math.round(n*4)/4));
      paper.style.width=(scale*100)+'%';
      paper.style.minWidth=(scale*630)+'px';
      act('fit').textContent=Math.round(scale*100)+'%';
      act('minus').disabled=scale===.5;act('plus').disabled=scale===2;
      follow();
    }
    function trackFull(){
      const on=document.fullscreenElement===root||root.classList.contains('lab-expanded');
      toggle(act('full'),on?'exit':'full',on?'退出全屏':'全屏');
      follow();
    }
    function expand(){
      root.classList.toggle('lab-expanded');trackFull();
      if(root.classList.contains('lab-expanded'))act('full').focus();
    }
    function full(){
      if(document.fullscreenElement===root)document.exitFullscreen().catch(()=>{});
      else if(root.classList.contains('lab-expanded')||!root.requestFullscreen)expand();
      else root.requestFullscreen().catch(()=>{if(!events.signal.aborted)expand();});
    }
    root.addEventListener('click',e=>{
      const el=e.target.closest('[data-action],[data-mode],[data-step],[data-node],[data-choice]');
      if(!el||el.disabled)return;
      const d=el.dataset;
      if(d.mode!=null)return restart(+d.mode);
      if(d.step!=null)return go(+d.step);
      if(d.choice!=null)return restart(mode,d.choice.split('').map(Number));
      if(d.node!=null){
        pause();
        const [,,name,,note]=dataset.nodes[d.node];
        display(name,note,'设备');
        root.querySelector('.lab-selected')?.classList.remove('lab-selected');
        el.classList.add('lab-selected');
        return;
      }
      ({
        play:start,reset:()=>go(0),next:()=>go(step+1),previous:()=>go(step-1),
        plus:()=>zoom(scale+.25),minus:()=>zoom(scale-.25),fit:()=>zoom(1),full,
        yes:()=>restart(mode,[...route,1]),no:()=>restart(mode,[...route,0]),
        restart:()=>restart(),back:()=>restart(mode,route.slice(0,-1))
      })[d.action]?.();
    },opts);
    root.addEventListener('keydown',e=>{
      if((e.key==='Enter'||e.key===' ')&&e.target.closest('.lab-hit')){
        e.preventDefault();e.target.dispatchEvent(new MouseEvent('click',{bubbles:true}));
      }
    },opts);
    document.addEventListener('keydown',e=>{if(e.key==='Escape'&&root.classList.contains('lab-expanded'))expand();},opts);
    document.addEventListener('fullscreenchange',trackFull,opts);
    $('select')?.addEventListener('change',e=>restart(+e.target.value),opts);
    range?.addEventListener('input',()=>go(+range.value-1),opts);
    cleanup=()=>{
      pause();events.abort();
      if(document.fullscreenElement===root)document.exitFullscreen().catch(()=>{});
      root.classList.remove('lab-expanded');
    };
    zoom(1);draw();
  };

  const ports=[
    [20,'TCP','FTP 数据','主动模式常用的服务端数据源端口'],[21,'TCP','FTP','文件传输控制连接'],
    [22,'TCP','SSH / SFTP','远程管理与安全文件传输'],[25,'TCP','SMTP','邮件服务器间传递'],
    [53,'UDP / TCP','DNS','传统域名查询与区域传送'],[67,'UDP','DHCPv4','服务端接收请求'],[68,'UDP','DHCPv4','客户端接收应答'],
    [80,'TCP','HTTP','常见的明文网页服务'],[110,'TCP','POP3','邮件收取'],[123,'UDP','NTP','网络时间同步'],
    [143,'TCP','IMAP','邮箱同步'],[161,'UDP','SNMP','网络设备管理查询'],
    [443,'TCP','HTTPS','基于 TLS 的 HTTP/1.1 或 HTTP/2'],[443,'UDP','HTTP/3','基于 QUIC 的 HTTPS'],
    [445,'TCP','SMB','网络文件共享'],[465,'TCP','邮件提交','使用隐式 TLS 的邮件提交'],
    [587,'TCP','SMTP Submission','邮件客户端提交，常配合 STARTTLS'],
    [853,'TCP','DNS over TLS','加密域名查询'],[853,'UDP','DNS over QUIC','加密域名查询'],
    [993,'TCP','IMAPS','隐式 TLS 邮箱同步'],[995,'TCP','POP3S','隐式 TLS 邮件收取'],
    [1883,'TCP','MQTT','物联网消息传递'],[3306,'TCP','MySQL','数据库连接'],[5432,'TCP','PostgreSQL','数据库连接'],
    [8080,'TCP','HTTP Alternate','备用 HTTP 服务'],[8883,'TCP','MQTT over TLS','加密物联网消息']
  ];
  window.PORTS=ports;
  function filterPorts(query,protocol=''){
    const tokens=query.toLowerCase().trim().split(/\s+/);
    return ports.filter(row=>row[1].includes(protocol)&&tokens.every(token=>{
      if(/^\d+$/.test(token))return String(row[0])===token;
      return row.join(' ').toLowerCase().includes(token);
    }));
  }
  const field=(id,label,v,extra='')=>'<label>'+label+'<input name="'+id+'" value="'+v+'" '+extra+'></label>';
  const select=(id,label,list,initial)=>'<label>'+label+'<select name="'+id+'">'+list.map((o,i)=>'<option value="'+i+'" '+(i===initial?'selected':'')+'>'+o+'</option>').join('')+'</select></label>';
  const cards=rows=>'<dl>'+rows.map(([t,v])=>'<div><dt>'+t+'</dt><dd>'+v+'</dd></div>').join('')+'</dl>';
  const tip=s=>'<p class="lab-tip">'+s+'</p>';
  const invalid=s=>'<p class="lab-error">'+s+'</p>';
  const dotted=n=>[24,16,8,0].map(k=>n>>>k&255).join('.');
  function subnet(value){
    const parts=value.trim().split('/');
    const octets=parts[0].split('.');
    if(octets.length!==4||octets.some(o=>!/^(0|[1-9]\d{0,2})$/.test(o)||+o>255))return invalid('IPv4 需有四段 0 到 255 的十进制数，请去除多余的前导零。');
    if(parts.length!==2||!/^(0|[1-9]\d?)$/.test(parts[1])||+parts[1]>32)return invalid('请输入 0 到 32 的前缀长度，如 192.168.1.37/24。');
    const n=+parts[1],size=2**(32-n),ip=octets.reduce((acc,o)=>acc*256+Number(o),0);
    const start=Math.floor(ip/size)*size,last=start+size-1,offset=n>=31?0:1;
    const notes=n===32?'单主机路由，前缀只匹配一个地址。':n===31?'按 RFC 3021 点对点链路计算，两端地址均可使用。 '+rfc(3021):
      '按普通 IPv4 子网扣除网络与广播地址，未排除特殊用途地址及本地保留。'+(ip===start||ip===last?' 当前输入位于子网边界，不能作为普通主机地址。':'');
    const bits=ip.toString(2).padStart(32,'0');
    return '<div class="lab-bits" aria-label="二进制 IPv4 地址">'+bits.match(/.{8}/g).map((s,j)=>'<span>'+Array.from(s,(b,i)=>i+8*j<n?'<b>'+b+'</b>':b).join('')+'</span>').join('')+'</div>'+
      '<small>蓝色为网络位 '+n+' bit，灰色为主机位 '+(32-n)+' bit</small>'+
      cards([['网络前缀',dotted(start)+'/'+n],['子网掩码',dotted(2**32-size)],['广播地址',n>=31?'不适用':dotted(last)],['地址总数',size.toLocaleString('zh-CN')],['可用地址数',(size-2*offset).toLocaleString('zh-CN')],['可用范围',n===32?dotted(start):dotted(start+offset)+' – '+dotted(last-offset)]])+tip(notes);
  }
  const fmt=n=>n<.001?n.toExponential(2):n.toLocaleString('zh-CN',{maximumFractionDigits:3});
  function bandwidth(size,units,speed,rate,eff){
    if(![size,speed,eff].every(n=>Number.isFinite(n)&&n>0)||eff>100)return invalid('文件大小和带宽必须大于 0，有效率需大于 0 且不超过 100%。');
    const bytes=size*[1e3,1e6,1e9,1e12,1024**2,1024**3][units],bps=speed*[1e3,1e6,1e9][rate],actual=bps*(eff/100);
    const ideal=bytes/bps*8,seconds=bytes/actual*8;
    if(![ideal,seconds,actual/8e6,bytes,bps].every(n=>Number.isFinite(n)&&n>0))return invalid('数值超出可计算范围。');
    const asTime=s=>s<60?fmt(s)+' 秒':Math.floor(Math.round(s)/3600)+' 时 '+Math.floor(Math.round(s)%3600/60)+' 分 '+(Math.round(s)%60)+' 秒';
    return cards([['理论速率',fmt(bps/8e6)+' MB/s'],['有效速率',fmt(actual/8e6)+' MB/s'],['理想用时',asTime(ideal)],['预计下载用时',asTime(seconds)]])+
      tip('下载用时 = 文件字节数 × 8 ÷ 有效带宽（bit/s）。1 GB = 10⁹ B，1 GiB = 2³⁰ B。有效率用于估算协议开销、拥塞和其他损耗。');
  }
  window.mountTools=container=>{
    window.stopLab();
    const block=(id,name,ic,fields)=>'<section class="lab-tool" id="'+id+'"><h2>'+icon(ic,24)+name+'</h2><div class="lab-inputs">'+fields+'</div><div class="lab-result" aria-live="polite"></div></section>';
    const numeric='type="number" min="0" step="any" inputmode="decimal"';
    container.innerHTML='<div class="lab-tools">'+block('subnet','IPv4 子网计算器','calc',field('addr','IPv4 地址 / 前缀长度','192.168.1.37/24','spellcheck="false" maxlength="30"')+
      '<label>前缀长度 <output>/24</output><input aria-label="前缀长度" type="range" name="prefix" min="0" max="32" value="24"></label>')+
      block('bandwidth','带宽与下载时间','speed',field('size','文件大小',1,numeric)+select('unit','文件单位',['KB','MB','GB','TB','MiB','GiB'],2)+field('speed','网络带宽',100,numeric)+select('rate','速率单位',['Kbps','Mbps','Gbps'],1)+field('eff','有效率 (%)',90,numeric+' max="100"'))+
      block('ports','常用端口速查','search',field('query','搜索端口、服务或用途','','type="search" placeholder="例如 443、DNS、邮件"')+select('protocol','传输协议',['全部','TCP','UDP'],0))+'</div>';
    const input=name=>container.querySelector('[name="'+name+'"]');
    const number=name=>Number(input(name).value);
    function update(section,trigger){
      const id=section.id,target=section.querySelector('.lab-result');
      if(id==='subnet'){
        const addr=input('addr'),prefix=input('prefix'),out=section.querySelector('output');
        if(trigger===prefix)addr.value=addr.value.trim().split('/')[0]+'/'+prefix.value;
        const parts=addr.value.trim().split('/');
        const valid=parts.length===2&&/^(?:[0-9]|[12]\d|3[0-2])$/.test(parts[1]);
        if(valid)prefix.value=parts[1];
        out.textContent=valid?'/'+prefix.value:'待输入';
        target.innerHTML=subnet(addr.value);
      }else if(id==='bandwidth'){
        target.innerHTML=bandwidth(...['size','unit','speed','rate','eff'].map(number));
      }else{
        const protocol=['','TCP','UDP'][number('protocol')];
        const filtered=filterPorts(input('query').value,protocol);
        target.innerHTML='<div class="lab-list" role="region" aria-label="端口查询结果" tabindex="0"><table><thead><tr><th>端口</th><th>传输</th><th>服务</th><th>常见用途</th></tr></thead><tbody>'+
          filtered.map(row=>'<tr>'+row.map(item=>'<td>'+item+'</td>').join('')+'</tr>').join('')+
          '</tbody></table></div>'+(filtered.length?'':tip('没有匹配项，请尝试其他名称或协议。'))+
          tip('共 '+filtered.length+' 条。列出常见使用方式，服务可以更改端口，不能只凭端口判断流量内容。<a href="https://www.iana.org/assignments/service-names-port-numbers" target="_blank" rel="noopener">IANA 端口注册表 ↗</a>');
      }
    }
    container.querySelectorAll('.lab-tool').forEach(section=>{
      section.addEventListener('input',e=>update(section,e.target));update(section);
    });
  };
})();
