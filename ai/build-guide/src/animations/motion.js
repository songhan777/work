/* Motion is optional. Static DOM is the accessible first paint. */
;(() => {
 const gs=window.gsap, st=window.ScrollTrigger, reduce=matchMedia('(prefers-reduced-motion: reduce)');
 const low=navigator.connection?.saveData || navigator.hardwareConcurrency<=2 || navigator.deviceMemory<=2;
 let pref='auto', playing=true, inView=true, printing=false, loaded=false, loop, entry, raf;
 const hero=$('.hero31'), control=$('#anim31'), chip=$('.eng-levitate'), scene=$('.engine31'), g=gs&&st;
 try {pref=localStorage.getItem('fde31.motion')||'auto'} catch {}
 if(g)gs.registerPlugin(st);
 window.fdeMotion=()=>!!g && !reduce.matches && pref!=='off' && !(low&&pref==='auto') && !printing;
 window.fdeMotionPref=(value)=>{
  if(value){pref=value;try{localStorage.setItem('fde31.motion',value)}catch{} apply()}
  return pref;
 };
 function run(){
   if(!loop)return;
   loop.paused(!playing||!window.fdeMotion()||document.hidden||!inView||!!document.querySelector('dialog[open]'));
 }
 function pause(){
   const label=playing?'暂停首屏动画':'播放首屏动画';
   control.title=label;control.setAttribute('aria-label',label);
   control.querySelector('path').setAttribute('d',playing?'M8 5v14M16 5v14':'M6 3.8v16.4L20 12Z');
   run()
 }
 control.onclick=()=>{playing=!playing;pause()};
 const cleanup=()=>{
   entry?.progress(1);loop?.revert();loop=null;
   if(gs){gs.killTweensOf(scene);gs.set(scene,{clearProps:'transform'})}
 };
 function apply(){
   const on=window.fdeMotion();
   root.classList.toggle('fdeStill',!on);
   if(on && !loop){
    loop=gs.timeline({repeat:-1,paused:true})
      .to(chip,{y:-7,duration:2.4,ease:'sine.inOut',yoyo:true,repeat:1},0)
      .to('.eng-chip',{y:-5,duration:1.2,ease:'sine.inOut',yoyo:true,repeat:3},0)
      .to('.eng-trace',{attr:{'stroke-dashoffset':'-=200'},duration:4.8,ease:'none'},0)
      .fromTo('.eng-pod',{opacity:.88},{opacity:1,duration:.55,stagger:1.15,yoyo:true,repeat:0},0);
    pause()
   }else if(!on)cleanup();
   document.dispatchEvent(new CustomEvent('fde:motion',{detail:{enabled:on}}));
 }
 function intro(){
   if(!window.fdeMotion()||loaded||scrollY>90||location.hash&&location.hash!=='#start')return;
   loaded=true;
   entry=gs.timeline({defaults:{ease:'power3.out',duration:.68},onComplete:()=>{
     gs.set('.heroText>*,.scene31,.entry31,.eng-pod',{clearProps:'transform,opacity'})
   }})
     .from('.heroText>*',{y:14,opacity:.35,stagger:.065},0)
     .from('.scene31',{scale:.96,opacity:.35,duration:.95},0)
     .from('.eng-pod',{y:9,opacity:.2,stagger:.067},.08)
     .from('.entry31',{y:10,opacity:.45,stagger:.045},.22);
   for (const n of all('[data-count]')){
    const count={n:0};
    entry.to(count,{n:+n.dataset.count,duration:.68,onUpdate:()=>n.textContent=Math.round(count.n)},.08)
   }
 }
 new IntersectionObserver(([rec])=>{inView=rec.isIntersecting;run()}).observe(hero);
 for(const d of all('dialog'))new MutationObserver(run).observe(d,{attributes:true,attributeFilter:['open']});
 document.addEventListener('toggle',ev=>{if(ev.target.matches('dialog'))run()},true);
 document.addEventListener('visibilitychange',run);
 reduce.addEventListener('change',apply);
 window.addEventListener('beforeprint',()=>{printing=true;apply()});
 window.addEventListener('afterprint',()=>{printing=false;apply()});
 apply();
 if(!g)return;
 intro();
 if(matchMedia('(pointer:fine)').matches){
   hero.addEventListener('pointermove',e=>{
     if(!window.fdeMotion()||!playing||raf)return;
     raf=requestAnimationFrame(()=>{
       raf=0;if(!window.fdeMotion())return;
       const rect=hero.getBoundingClientRect(),x=e.clientX-rect.left,y=e.clientY-rect.top;
       hero.style.setProperty('--gx',x+'px');hero.style.setProperty('--gy',y+'px');
       gs.to(scene,{x:(x/rect.width-.5)*12,y:(y/rect.height-.5)*9,duration:.65,ease:'power2.out',overwrite:'auto'})
     })
   },{passive:true});
   hero.addEventListener('pointerleave',()=>{if(window.fdeMotion())gs.to(scene,{x:0,y:0,duration:.6,overwrite:'auto'})})
 }
 // Animate only the currently visible heading. Keep all text visible for anchor jumps and print.
 let lastSection;
 function reveal(el){
   if(!window.fdeMotion()||el===lastSection||el.getBoundingClientRect().bottom<0)return;
   lastSection=el;
   gs.fromTo(el,{y:7,opacity:.65},{y:0,opacity:1,duration:.45,ease:'power2.out',overwrite:true,clearProps:'opacity,transform'})
 }
 if(!reduce.matches && !low){
   for(const title of all('.read>section>h2')){
     st.create({trigger:title,start:'top 92%',once:true,onEnter:()=>reveal(title)})
   }
   let previous=$('.read').clientHeight,tm;
   new ResizeObserver(()=>{const h=$('.read').clientHeight;if(h===previous||printing)return;previous=h;clearTimeout(tm);tm=setTimeout(()=>{if(!printing)st.refresh()},240)}).observe($('.read'));
 }
 for(const b of all('[data-dept]'))b.addEventListener('click',()=>{if(window.fdeMotion())gs.fromTo('#demoans',{y:5,opacity:.45},{y:0,opacity:1,duration:.34,clearProps:'opacity,transform',overwrite:true})});
 for(const d of [$('#search'),$('#drawer31')])new MutationObserver(()=>{
    if(d.open && window.fdeMotion())gs.fromTo(d,{y:10,scale:.99,opacity:.55},{y:0,scale:1,opacity:1,duration:.24,ease:'power2.out',clearProps:'transform,opacity',overwrite:true})
 }).observe(d,{attributes:true,attributeFilter:['open']});
 $('#theme').addEventListener('click',()=>{if(window.fdeMotion())gs.fromTo('#theme svg',{rotation:-60,scale:.76},{rotation:0,scale:1,duration:.39,ease:'power2.out',clearProps:'transform'})});
})();
