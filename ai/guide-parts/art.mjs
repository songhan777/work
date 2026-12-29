// Isometric illustration. Everything is vector geometry, generated at build time.
function points(a){return a.map(x=>x.join(',')).join(' ')}
const fmt=n=>+n.toFixed(2)
const map=(x,y,z)=>[fmt(340+x-y),fmt(z+(x+y)*.50)]
const mkpath=(p,c,w=1,a=1,more='')=>'<path d="'+p+'" fill="none" stroke="'+c+'" stroke-width="'+w+'" opacity="'+a+'" '+more+'/>'
const dot=([x,y],r,c,alpha=1)=>'<circle cx="'+x+'" cy="'+y+'" r="'+r+'" fill="'+c+'" opacity="'+alpha+'"/>'
const poly=(p,c,s='none',o=1)=>'<polygon fill="'+c+'" stroke="'+s+'" opacity="'+o+'" points="'+points(p)+'"/>'
function chip(x,y,r,kind){
 const pt=(u,v,z=0)=>[x+(u-v)*r,y+(u+v)*r*.51+z*r]
 const A=pt(-1,-1),B=pt(1,-1),C=pt(1,1),D=pt(-1,1),E=pt(-1,1,2.12),F=pt(1,1,2.12),G=pt(1,-1,2.12)
 return '<g stroke-width=".8" stroke-linejoin="round">'+dot([x,y+r],r*4,kind?'url(#aureole)':'url(#bloom)',.55)+poly([D,C,F,E],kind?'url(#cubeleft)':'#4f42bb',kind?'#78fcfb':'#9c94ff')+poly([B,C,F,G],kind?'#127896':'#35238d',kind?'#36bcdf':'#8a74ff')+poly([A,B,C,D],kind?'#88faff':'url(#cubetop)',kind?'#ddffff':'#dcd6ff')+'</g>'
}
function plane(z,r,h,id,edge,shine,fillstroke){
 const corners=[map(-r,-r,z),map(r,-r,z),map(r,r,z),map(-r,r,z)]
 const right=340+2*r,left=340-2*r
 const d='M'+(left+10)+' '+(z-5)+'L330 '+(z-r+5)+'Q340 '+(z-r)+' 350 '+(z-r+5)+'L'+(right-10)+' '+(z-5)+'Q'+(right+3)+' '+z+' '+(right-10)+' '+(z+5)+'L350 '+(z+r-5)+'Q340 '+(z+r)+' 330 '+(z+r-5)+'L'+(left+10)+' '+(z+5)+'Q'+(left-3)+' '+z+' '+(left+10)+' '+(z-5)+'Z'
 const side='M'+left+' '+z+'h'+(r*4)+'v'+h+'Q'+right+' '+(z+h+2)+' '+(right-10)+' '+(z+h+6)+'L350 '+(z+r+h-4)+'Q340 '+(z+r+h)+' 330 '+(z+r+h-4)+'L'+(left+10)+' '+(z+h+6)+'Q'+left+' '+(z+h+2)+' '+left+' '+(z+h)+'Z'
 let sides='<path d="'+side+'" fill="url(#'+edge+')" stroke="'+fillstroke+'" stroke-width=".95"/>'
 let face='<path d="'+d+'" fill="url(#'+id+')" stroke="'+shine+'" stroke-width="1.6"/>'
 return sides + face + mkpath(d,shine,3,.48,'filter="url(#soft)"')+mkpath(d,shine,.95)
}
export function cover(){
 let out='<svg xmlns="http://www.w3.org/2000/svg" class="art" viewBox="0 0 680 516" fill="none" aria-hidden="true" stroke-linecap="round" stroke-linejoin="round"><defs>'
 const grads={
 surface:['#5f46fc','#9a87ff','#6653ed','#3220a2'], side:['#735bfa','#3923b4','#9074ff','#201472','#462dd7'],
 ice:['#103568','#247cbc','#31e3fd','#12669d'],iceedge:['#42e4fa','#037baf','#47efff','#0e5d89','#3bdaff'],
 silicon:['#172754','#373782','#171e52','#111636'],sedge:['#4a44a9','#242355','#423b95','#101331','#383b8b'],
 wire:['#4432c4','#ae8fff','#759ffe','#3846da'],metal:['#f6f4ff','#cecfff','#fff'],cubetop:['#6c5bff','#beb2ff'],cubeleft:['#31eefa','#088cc4'],
 flash:['#9980ff','#d4d0ff','#fff','#a596ff'],trace:['#161d40','#717bf9','#88d4ff','#6654ea','#171b41']}
 for(const [id,colors] of Object.entries(grads)){
   out+='<linearGradient id="'+id+'" x2="100%" y2="'+(['surface','ice','silicon','cubetop','cubeleft','metal'].includes(id)?'58%':'0%')+'">'+colors.map((c,i)=>'<stop offset="'+(100*i/(colors.length-1))+'%" stop-color="'+c+'"/>').join('')+'</linearGradient>'
 }
 for(const [id,c] of Object.entries({bloom:'#6b48ff',aureole:'#12daff',mist:'#b6abff'})){
  out+='<radialGradient id="'+id+'"><stop stop-color="'+c+'"/><stop offset="100%" stop-color="'+c+'" stop-opacity="0"/></radialGradient>'
 }
 out+='<filter id="soft" x="-100%" y="-100%" width="300%" height="300%"><feGaussianBlur stdDeviation="3.6"/></filter><filter id="haze" x="-60%" y="-60%" width="220%" height="220%"><feGaussianBlur stdDeviation="13"/></filter></defs>'
 out+='<ellipse cx="341" cy="258" rx="319" ry="233" fill="url(#bloom)" opacity=".29"/>'
 for(let t=-14;t<=14;t++){
  for(let j=-14;j<=14;j++){
   const [x,y]=map(t*22,j*22,282)
   if(x>26 && x<664 && y>8 && y<504)out+=dot([x,y],.88,'#aaadff',fmt(.38*Math.max(0,1-((x-340)/345)**2-((y-255)/271)**2)))
  }
 }
 for(const s of [1,-1]){
   out+='<g transform="translate('+(s===1?0:680)+' 0) scale('+s+' 1)">'
   for(let i=0;i<7;i++){
    const y=317+i*14,x=448-i*19
    const pts=[[x,y],[x+94,y+47],[x+129,y+29],[x+181,y+55],[Math.min(x+249,670),y+55-(Math.min(x+249,670)-x-181)*.50]]
    if(i%2)pts.splice(2,2,[x+128,y+64],[x+187,y+34.5])
    const d='M'+pts.map(e=>e.join(' ')).join('L')
    out+=mkpath(d,i===1||i===4?'#6185ff':'#6652cf',i%2?1.3:.85,.7-i*.045)
    out+=dot(pts[i%2?2:3],2.1,i===1?'#65dcff':'#9687ff',.92)
   }
   for(let j=0;j<4;j++){
    const x=482+j*18,y=288-j*11,p=[[x,y],[x+60,y-30],[x+60,y-53],[x+60+35+j*4,y-70.5-2*j]]
    out+=mkpath('M'+p.map(e=>e.join(' ')).join('L'),'#8173ff',1,.7-j*.1)
    out+=dot(p[3],j==1?3:1.8,j%2?'#67ecff':'#a496ff')
   }
   out+='</g>'
 }
 out+='<ellipse cx="340" cy="375" rx="223" ry="109" fill="url(#bloom)" opacity=".45"/>'
 out+=plane(335,116,17,'silicon','sedge','#7279ee','#6161db')
 for(const s of [1,-1])for(let j=0;j<21;j++){
   const x=340+s*(22+j*9.45),y=451-(22+j*9.45)*.50
   out+=mkpath('M'+x+' '+(y+4)+'v8',j%5===0?'#55e8ff':'#8c87e2',2.4,.85)
 }
 for(let i=0;i<4;i++) {
   const side=i%2?1:-1,sign=i>=2?1:-1
   for(let j=-8;j<=8;j++){
     let pts=[[j*10,50],[j*10,79],[j*11,90],[j*11,103]].map(([x,y])=>map(...(sign>0?[x,y*side]:[y*side,x]),335))
     out+=mkpath('M'+pts.map(e=>e.join(' ')).join('L'),j%3?'#717dff':'#5deaff',1,.65)
     out+=dot(pts.at(-1),1.6,'#a3b7ff',.8)
   }
 }
 out+='<ellipse cx="340" cy="318" rx="196" ry="98" fill="url(#aureole)" opacity=".67"/>'
 for(let i=0;i<2;i++)out+=poly([[143,293+i*8],[340,392+i*8],[537,293+i*8],[340,195+i*8]],'none','#56e8ff',.48)
 out+=plane(268,105,11,'ice','iceedge','#91ffff','#50e6ff')
 out+=poly([[150,268],[340,363],[530,268],[340,173]],'#0e2666','#afffff',.75)
 out+=poly([[159,268],[340,358.5],[521,268],[340,177.5]],'none','#86ffff',.62)
 for(const s of [1,-1])for(let i=0;i<10;i++){
    const y=360-i*7,x=340+s*(17+i*14)
    out+=mkpath('M'+x+' '+y+'l'+(s*6)+' -3','#b2ffff',1.4,.85)
 }
 out+='<path d="M150 267 340 363 530 267 530 181 150 181Z" fill="#3de8ff" opacity=".12" filter="url(#haze)"/>'
 for(const i of [0,1,2,3,4,5]){
  const x=[151,197,266,414,483,529][i],y=362-Math.abs(340-x)*.5
  out+=mkpath('M'+x+' '+y+'v-78','#6aefff',.9,.72,'stroke-dasharray="2 5"')+dot([x,y],2.5,'#dbffff')
 }
 out+='<ellipse cx="340" cy="239" rx="206" ry="112" fill="#080536" opacity=".7" filter="url(#haze)"/>'
 out+=plane(174,109,24,'surface','side','#f3eaff','#a491ff')
 for(const s of [1,-1]){
  out+=mkpath('M'+(340+s*14)+' 294l'+(s*191)+' -95.5','#c6b9ff',1.2,.55)
  for(let i=0;i<4;i++){let x=340+s*(145+i*12),y=294-(145+i*12)*.5;out+=dot([x,y],2.5,'#9beaff')+dot([x,y],6,'url(#aureole)',.7)}
 }
 out+='<g transform="matrix(1 .5 -1 .5 340 174)"><rect x="-99" y="-99" width="198" height="198" rx="8" stroke="#d9d6ff" stroke-width="1" opacity=".58"/><rect x="-92" y="-92" width="184" height="184" rx="6" stroke="#ddd0ff" stroke-dasharray="1 5" opacity=".54"/>'
 for(let i of [-1,1])for(let j of [-1,1])out+=dot([i*84,j*84],2.6,'#ede4ff',.84)
 out+='</g><ellipse cx="279" cy="149" rx="162" ry="87" fill="url(#mist)" opacity=".63"/>'
 const code='M-39 -31 L-68 0 -39 31 M12 -52 L-12 52 M39 -31 L68 0 39 31'
 for(let i=10;i>=0;i--){
   out+='<g transform="matrix(1 .5 -1 .5 340 '+(170+i)+')">'+mkpath(code,i===0?'#fff':i===10?'#3927ad':'#c8c0ff',14,1)+'</g>'
 }
 const cubes=[[123,119,10,1],[547,98,16,0],[595,282,9,1],[93,320,14,0],[460,415,7,1]]
 for(const [x,y,r,b] of cubes){
  out+=mkpath('M'+x+' '+y+'v'+(r*5.6),b?'#63e7ff':'#a697ff',1,.65,'stroke-dasharray="2 5"')
  out+=chip(x,y,r,b)
 }
 for(let [x,y,r] of [[219,70,4],[59,240,4],[615,167,5],[504,47,3],[552,400,4],[236,420,3],[409,80,4],[141,388,3]]){
  out+=mkpath('M'+(x-r)+' '+y+'h'+(2*r)+'M'+x+' '+(y-r)+'v'+(r*2),'#adaeff',1.4,.92)
 }
 return out+'</svg>'
}
