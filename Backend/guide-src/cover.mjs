function slab(y,top,side,edge){
 return `<g transform="translate(225 ${y})">
 <path d="M-92 0v20q0 5 5 8L-7 69q7 4 14 0l80-41q5-3 5-8V0Z" fill="url(#${side})" stroke="${edge}" stroke-width="1.1"/>
 <path d="M-87-6L-8-47Q0-51 8-47L87-6Q98 0 87 6L8 47Q0 51-8 47L-87 6Q-98 0-87-6Z" fill="url(#${top})" stroke="${edge}" stroke-width="1.5"/>
 <path d="M-71-3L-6-37Q0-40 6-37L71-3Q78 0 71 3L6 37Q0 40-6 37L-71 3Q-78 0-71-3Z" stroke="${edge}" opacity=".45" fill="none"/>
 <g fill="#afffee" transform="matrix(1,.52,0,1,-78,22)">
 <rect x="0" width="17" height="4" rx="1"/><rect x="21" width="4" height="4" rx="1"/><rect x="29" width="4" height="4" rx="1"/></g>
 <path d="M16 54l58-30" stroke="${edge}" stroke-width="2" opacity=".65"/></g>`
}
export const cover=`<svg class="coverArt" viewBox="0 0 420 260" aria-hidden="true"><defs>
<linearGradient id="c1" x2=".92" y2=".35"><stop stop-color="#239b9f"/><stop offset="1" stop-color="#58e3bb"/></linearGradient>
<linearGradient id="c2" x2=".84" y2=".67"><stop stop-color="#136283"/><stop offset="1" stop-color="#086963"/></linearGradient>
<linearGradient id="c3" x2="1" y2=".24"><stop stop-color="#345283"/><stop offset="1" stop-color="#2788b3"/></linearGradient>
<linearGradient id="c4"><stop stop-color="#122d58"/><stop offset=".5" stop-color="#174170"/><stop offset=".51" stop-color="#122f59"/><stop offset="1" stop-color="#185179"/></linearGradient>
<pattern id="mesh" width="58" height="30" patternUnits="userSpaceOnUse"><path d="M0 0 58 30M0 30 58 0" stroke="#71dbec" stroke-opacity=".135" stroke-width=".7"/></pattern></defs>
<path fill="url(#mesh)" d="M0 0H420V260H0Z"/>
<g fill="none" stroke-linecap="round" stroke-width="1.3">
<path d="M33 87l61 32v30l96 50M43 202l85-44M126 232l-38-20 105-54M250 222l38 20 62-32v-34l72-37M304 120l62-32V59l54-28M223 2l143 74M120 24l42 22v21" stroke="#36b4d4" opacity=".64"/>
<path d="M62 64l144 75M289 164l95 49M244 137l122-63M86 168l129-67" stroke="#56e7c9" opacity=".76" stroke-dasharray="4 5"/></g>
${[[33,87],[94,119],[126,232],[43,202],[350,176],[366,59],[120,24],[384,213],[62,64],[288,242],[86,168]].map(([x,y])=>`<circle cx="${x}" cy="${y}" r="6" fill="#3be4db" opacity=".18"/><circle cx="${x}" cy="${y}" r="2.6" fill="#70f4cf"/>`).join('')}
<path d="M110 178L225 118 340 178 225 238Z" stroke="#52cfda" stroke-opacity=".5" fill="#38c4ea" fill-opacity=".08" stroke-dasharray="4 5"/>
${slab(156,'c3','c4','#448fd2')}${slab(113,'c3','c4','#67d7ff')}${slab(70,'c1','c2','#8fffe0')}
<g transform="translate(225 70) scale(1 .55)" fill="none" stroke="#e1fff8" stroke-linecap="round" stroke-linejoin="round" stroke-width="6"><path d="M-16-13 -32 0 -16 13M16-13 32 0 16 13M6-22 -6 22"/></g>
</svg>`
