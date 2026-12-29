;(()=>{
  "use strict";
  const root=document.querySelector(".atlas");
  if(!root||root.dataset.ready)return;
  root.dataset.ready="true";
  const $=(selector,context=root)=>context.querySelector(selector);
  const all=(selector,context=root)=>[...context.querySelectorAll(selector)];
  const tabs=all(".at-tabs [role=tab]"),pages=all(".at-sheet");
  const links=[
    [[0,1],[1,2],[1,3],[3,4]],
    [[0,1],[1,2],[2,3],[3,4],[3,1,"loop"]],
    [[0,3],[1,3],[2,3],[3,4]],
    [[0,1],[0,2],[1,3],[2,3],[3,4]],
    [[0,1],[1,2],[2,3],[3,4]]
  ];
  const prev=$(".at-prev"),play=$(".at-play"),next=$(".at-next"),out=$(".at-out"),fit=$(".at-fit"),inc=$(".at-in");
  const prefs=window.matchMedia("(prefers-reduced-motion: reduce)");
  const motion=()=>!prefs.matches&&typeof window.anime==="function"&&typeof window.canAnimate==="function"&&window.canAnimate();
  let which=0,step=0,zoom=1,timer=null,frame=0;
  const page=()=>pages[which],board=()=>$(".at-board",page()),nodes=()=>all(".at-node",page());
  const svg=(tag,attrs)=>{
    const el=document.createElementNS("http://www.w3.org/2000/svg",tag);
    Object.entries(attrs).forEach(([attr,v])=>el.setAttribute(attr,v));
    return el;
  };
  function draw(animate=false){
    const plot=board(),layer=$(".at-lines",plot),box=plot.getBoundingClientRect();
    if(box.width<2||box.height<2)return;
    const style=getComputedStyle(plot);
    const vertical=style.getPropertyValue("--at-vertical").trim()==="1";
    const em=parseFloat(style.fontSize);
    const rects=nodes().map(n=>{
      const b=n.getBoundingClientRect();
      return {cx:b.left-box.left+b.width/2,cy:b.top-box.top+b.height/2,x:b.left-box.left,y:b.top-box.top,r:b.right-box.left,b:b.bottom-box.top};
    });
    layer.replaceChildren();
    layer.setAttribute("viewBox","0 0 "+box.width+" "+box.height);
    for(const [from,to,back] of links[which]){
      const a=rects[from],b=rects[to];
      const now=step===from||(!back&&step===to);
      const g=svg("g",{class:now?"at-now":from<step&&to<step&&!back?"at-made":""});
      let d,x,y,angle;
      if(back){
        if(vertical){
          const right=box.width-em*.88;
          x=b.r+3;y=b.cy;angle=180;
          d="M"+a.r+" "+a.cy+"H"+right+"V"+y+"H"+x;
        }else{
          const bottom=box.height-em*.88;
          x=b.cx;y=b.b+3;angle=-90;
          d="M"+a.cx+" "+a.b+"V"+bottom+"H"+x+"V"+y;
        }
        const label=svg("text",{
          x:vertical?box.width-em*1.45:(a.cx+b.cx)/2,
          y:vertical?(a.cy+b.cy)/2:box.height-em*1.22,
          "font-size":em*.84,"text-anchor":"middle",fill:"currentColor",
          "writing-mode":vertical?"vertical-rl":"horizontal-tb"
        });
        label.textContent="未通过";
        g.append(label);
      }else if(vertical){
        x=b.cx;y=b.y-3;angle=90;
        const middle=(a.b+y)/2;
        if(a.cx===b.cx)d="M"+x+" "+a.b+"V"+y;
        else{
          const landing=Math.abs(b.cx-a.cx)>5&&b.r-b.x>a.r-a.x+5?b.cx+Math.sign(a.cx-b.cx)*em*1.5:b.cx;
          x=landing;
          d="M"+a.cx+" "+a.b+"C"+a.cx+" "+middle+" "+x+" "+middle+" "+x+" "+y;
        }
      }else{
        x=b.x-3;y=b.cy;angle=0;
        const middle=(a.r+x)/2;
        if(Math.abs(a.cy-b.cy)<1)d="M"+a.r+" "+a.cy+"H"+x;
        else{
          const landing=links[which].filter(edge=>edge[1]===to&&!edge[2]).length>1;
          if(landing)y+=Math.sign(a.cy-b.cy)*em*1.2;
          d="M"+a.r+" "+a.cy+"C"+middle+" "+a.cy+" "+middle+" "+y+" "+x+" "+y;
        }
      }
      const line=svg("path",{d,fill:"none",stroke:"currentColor","stroke-width":zoom*(now?2:1.45),"stroke-linecap":"round"});
      const head=svg("path",{d:"M-7 -4 0 0 -7 4Z",transform:"translate("+x+" "+y+") rotate("+angle+") scale("+zoom+")",fill:"currentColor"});
      if(back)line.setAttribute("stroke-dasharray",4*zoom+" "+4*zoom);
      g.append(line,head);
      layer.append(g);
      if(animate&&step===to&&!back&&motion()){
        const length=line.getTotalLength();
        line.setAttribute("stroke-dasharray",length+" "+length);
        window.anime({targets:line,strokeDashoffset:[length,0],duration:330,easing:"easeOutQuad"});
      }
    }
  }
  const updateZoom=()=>{
    root.style.setProperty("--at-z",String(zoom));
    fit.textContent=Math.round(zoom*100)+"%";
    out.disabled=zoom<=1;inc.disabled=zoom>=2;
    fit.disabled=zoom===1;
  };
  function align(){
    const win=$(".at-window",page()),node=nodes()[step];
    const box=win.getBoundingClientRect(),b=node.getBoundingClientRect();
    if(!box.width)return;
    if(zoom===1){win.scrollLeft=0;win.scrollTop=0}
    if(b.left<box.left+4||b.right>box.right-4)win.scrollLeft+=b.left-box.left+(b.width-box.width)/2;
    if(b.top<box.top+4||b.bottom>box.bottom-4)win.scrollTop+=b.top-box.top+(b.height-box.height)/2;
  }
  const redraw=()=>{cancelAnimationFrame(frame);frame=requestAnimationFrame(()=>{draw();align()})};
  function stop(){
    clearTimeout(timer);timer=null;
    play.classList.remove("at-playing");
    $("span",play).textContent=step===4?"重播":"演示";
    play.setAttribute("aria-label",step===4?"从头演示":"自动演示后续步骤");
  }
  function show(i,animate=true){
    step=Math.max(0,Math.min(4,Number.isInteger(i)?i:0));
    nodes().forEach((n,k)=>{
      n.classList.toggle("at-done",k<step);
      n.setAttribute("aria-pressed",String(k===step));
    });
    all(".at-step",page()).forEach((el,k)=>el.classList.toggle("at-here",k===step));
    $(".at-pos").textContent=(step+1)+" / 5";
    prev.disabled=step===0;next.disabled=step===4;
    if(timer===null||step===4)stop();
    draw(animate);
    align();
  }
  function choose(index,atStep=0){
    if(!Number.isInteger(index)||index<0||index>=pages.length)return;
    stop();
    which=index;
    tabs.forEach((tab,k)=>{
      tab.setAttribute("aria-selected",String(k===which));
      tab.tabIndex=k===which?0:-1;
      pages[k].classList.toggle("at-on",k===which);
    });
    show(atStep,false);
  }
  function tick(){
    if(!root.getClientRects().length||document.hidden||timer===null)return stop();
    show(step+1);
    if(step<4)timer=setTimeout(tick,6500);
  }
  tabs.forEach((tab,i)=>{
    tab.addEventListener("click",()=>choose(i));
    tab.addEventListener("keydown",e=>{
      const k=({"ArrowLeft":(i+4)%5,"ArrowRight":(i+1)%5,"Home":0,"End":4})[e.key];
      if(!Number.isInteger(k))return;
      e.preventDefault();choose(k);tabs[k].focus();
    });
    all(".at-node",pages[i]).forEach((n,k)=>n.addEventListener("click",()=>{stop();show(k)}));
  });
  play.addEventListener("click",()=>{
    if(timer!==null)return stop();
    if(step===4)show(0);
    play.classList.add("at-playing");
    $("span",play).textContent="暂停";
    play.setAttribute("aria-label","暂停演示");
    timer=setTimeout(tick,6500);
  });
  prev.addEventListener("click",()=>{stop();show(step-1)});
  next.addEventListener("click",()=>{stop();show(step+1)});
  for(const [control,delta] of [[out,-.25],[fit,0],[inc,.25]]){
    control.addEventListener("click",()=>{
      zoom=delta===0?1:Math.max(1,Math.min(2,zoom+delta));
      updateZoom();draw();align();
    });
  }
  document.addEventListener("visibilitychange",()=>{if(document.hidden)stop()});
  window.addEventListener("beforeprint",stop);
  window.addEventListener("afterprint",redraw);
  if("ResizeObserver" in window){
    const size=new ResizeObserver(redraw);
    all(".at-board").forEach(el=>size.observe(el));
  }else window.addEventListener("resize",redraw);
  if("IntersectionObserver" in window)new IntersectionObserver(entries=>{if(!entries[0].isIntersecting)stop()}).observe(root);
  window.atlasSelect=choose;
  updateZoom();choose(0);
})();
