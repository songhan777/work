/* Original isometric network scene, drawn in vector layers. */
window.logo = `<svg viewBox="0 0 40 42" width="36" height="38" aria-hidden="true">
<path fill="#265cf6" d="M18 1a4 4 0 0 1 4 0l15 8.5q2 1.2 0 2.5l-15 8.5a4 4 0 0 1-4 0L3 12q-2-1.3 0-2.5z"/>
<path fill="#629dff" d="m2 16 15.5 8.8q1 .5 1 1.6v14L4 32Q2 31 2 29Z"/>
<path fill="#1246d7" d="m38 16-15.5 8.8q-1 .5-1 1.6v14L36 32q2-1 2-3z"/>
<path fill="#f2fbff" d="m20 6 8.8 4.8-8.8 5-8.8-5z"/></svg>`;

window.networkScene = () => {
 const grad=(id,c1,c2,x=1,y=1)=>`<linearGradient id="${id}" x2="${x}" y2="${y}"><stop stop-color="${c1}"/><stop offset="1" stop-color="${c2}"/></linearGradient>`;
 const stack=(y,top=false)=>`<g transform="translate(265 ${y})">
 <path d="M-68 0v22q0 4 5 7l56 30q7 4 14 0l56-30q5-3 5-7V0Z" fill="url(#edge)"/>
 <path d="M-68 0v22q0 4 5 7l56 30q4 2 7 2V33Z" fill="url(#leftFace)"/>
 <path d="M-64 -5 -7 -35q7-4 14 0L64 -5q8 5 0 10L7 35q-7 4-14 0L-64 5q-8-5 0-10Z" fill="url(#${top?'ice':'mid'})" stroke="#f5fdff" stroke-width="1.3"/>
 <path d="M-56 16l28 15" stroke="#366ae4" stroke-width="4.5" stroke-linecap="round"/>
 <path d="M-56 17l28 15" stroke="#1645bb" stroke-width="2.2" stroke-linecap="round"/>
 <g fill="#cafffa" transform="skewY(28)"><ellipse cx="-18" cy="46" rx="2.3" ry="2.6"/><ellipse cx="-10" cy="46" rx="2.3" ry="2.6"/></g>
 <g transform="skewY(-28)" stroke="#174dce" stroke-linecap="round" stroke-width="2.2">${Array.from({length:8},(_,i)=>`<path d="M${18+i*4} 43v8"/>`).join('')}</g>
 <path d="M8 36l55-29" stroke="#95f8ff" stroke-width="1.4"/>
 ${top?`<path d="M-45 0 0-24 45 0 0 24Z" fill="#d7eaff" stroke="white" stroke-width="1.2"/><path d="M-32 0 0-17 32 0 0 17Z" fill="url(#royal)"/><path d="M-18 0 0-9 18 0 0 9Z" fill="#e3fdff"/>`:''}</g>`;
 const cloud="M-44 1C-63-7-57-38-37-40C-33-71-2-80 16-68C27-61 33-50 33-39C47-41 57-29 57-15C57-4 49 4 38 4H-36Q-41 4-44 1";
 const shield="M0-46Q21-37 40-37V-8Q40 30 0 54Q-40 30-40-8V-37Q-21-37 0-46Z";
 const wires=['M263 167 133 99 133 72','M260 166 170 215 112 185','M271 165 357 212 444 166 444 120','M266 164 383 102 383 80 458 41','M248 157 103 238 36 203','M200 141 163 160 32 91','M386 196 443 226 526 181'];
 const chip=(x,y,s)=>`<g transform="translate(${x} ${y}) scale(${s})"><path fill="url(#cyan)" d="M0 -12 21-1 0 11-21-1z"/><path fill="#5083ff" d="M0 11v20l-21-12V-1z"/><path fill="#2558ea" d="M0 11v20l21-12V-1z"/></g>`;
 return `<svg class="network-art" viewBox="0 0 536 270" fill="none" xmlns="http://www.w3.org/2000/svg" aria-hidden="true">
 <defs>
 ${grad('ice','#fff','#bad9ff',.25,1)}${grad('royal','#689fff','#073ce0',.6,1)}
 ${grad('mid','#478fff','#91ebff')}${grad('edge','#538bff','#0734bf',1,0)}
 ${grad('leftFace','#e8f6ff','#7faaff',1,.35)}${grad('cyan','#e2ffff','#60dfff')}
 ${grad('base','#5cc8ff','#3e72fa')}${grad('blueGlass','#84ecff','#1361f4',.85,.9)}
 ${grad('shiny','#fff','#d2ecff',.35,.95)}${grad('screen','#2659ea','#55d6ff',1,.9)}
 <filter id="blurShadow" x="-60%" y="-100%" width="220%" height="300%"><feGaussianBlur stdDeviation="8"/></filter>
 <pattern id="iso" width="78" height="42" patternUnits="userSpaceOnUse"><path d="M0 21 39 0 78 21 39 42Z" stroke="#467ff7" stroke-opacity=".15" stroke-width=".8"/><circle cx="39" cy="0" r="1.7" fill="#648def" opacity=".42"/></pattern>
 <radialGradient id="gridFade"><stop stop-color="#fff"/><stop offset=".67" stop-color="#fff" stop-opacity=".85"/><stop offset="1" stop-color="#fff" stop-opacity="0"/></radialGradient>
 <mask id="fademask"><rect x="-60" width="665" height="288" fill="url(#gridFade)"/></mask>
 </defs>
 <rect x="-60" width="665" height="288" fill="url(#iso)" mask="url(#fademask)"/>
 <g stroke-linejoin="round" stroke-linecap="round">${wires.map((d,i)=>`<path d="${d}" stroke="#fff" stroke-width="4" opacity=".85"/><path d="${d}" stroke="#568cff" stroke-width="1.7" ${i>2?'stroke-dasharray="5 5"':''}/>`).join('')}</g>
 ${[[36,203],[103,238],[458,41],[32,91],[443,226],[357,212],[383,102],[170,215]].map(([x,y])=>`<ellipse cx="${x}" cy="${y}" rx="5" ry="3.3" fill="#4a87ff" stroke="#fff" stroke-width="1.5"/>`).join('')}
 <g fill="#2c68ed" opacity=".27" filter="url(#blurShadow)"><ellipse cx="263" cy="185" rx="90" ry="42"/><ellipse cx="429" cy="159" rx="52" ry="19"/><ellipse cx="105" cy="203" rx="69" ry="22"/><ellipse cx="126" cy="106" rx="43" ry="10"/></g>
 <g transform="translate(265 164)"><path d="M-92 0v10q0 4 6 8l78 41q8 4 16 0l78-41q6-3 6-8V0Z" fill="url(#base)"/><path d="M-87-6 -8-47q8-4 16 0L87-6q10 6 0 12L8 47q-8 4-16 0L-87 6q-10-6 0-12Z" fill="url(#ice)" stroke="white" stroke-width="2"/><path d="M-78 0 0-41 78 0 0 41Z" fill="url(#blueGlass)"/></g>
 ${stack(137)}${stack(104)}${stack(71,true)}
 <g transform="translate(125 94) skewY(-9) scale(.85)"><path d="${cloud}" fill="url(#base)" transform="translate(-10 -5)"/><path d="${cloud}" fill="url(#shiny)" stroke="white" stroke-width="2"/><path d="M-21-32Q0-51 21-32m-33 10q12-11 24 0" stroke="#3473f8" stroke-width="6" stroke-linecap="round"/><circle cy="-12" r="3.7" fill="#3473f8"/></g>
 <g transform="translate(422 108) skewY(-13)">
 <path d="${shield}" transform="translate(-10 -6)" fill="url(#royal)" stroke="#3976e9" stroke-width="4" stroke-linejoin="round"/>
 <path d="${shield}" fill="url(#blueGlass)" stroke="#f5ffff" stroke-width="3" stroke-linejoin="round"/>
 <path d="${shield}" transform="scale(.84)" fill="url(#royal)" stroke="#b6f7ff" stroke-width="1.2"/>
 <path d="M-10-2v-8a10 10 0 0120 0v8" stroke="#fff" stroke-width="5.5"/><rect x="-16" y="-4" width="32" height="25" rx="5" fill="url(#shiny)"/><circle cy="6" r="3.6" fill="#427eff"/><path d="M0 7v7" stroke="#427eff" stroke-width="3.4"/></g>
 <g transform="translate(102 186)">
 <path d="M-70 0 -7-33 70 5v6q0 3-5 6L14 44q-5 3-11 0l-69-37q-4-2-4-7Z" fill="url(#edge)"/><path d="M-70 0 -9-33 70 7 10 40Z" fill="url(#ice)" stroke="#fff" stroke-width="1.5"/>
 <g transform="translate(-7 -29) matrix(.97 .5 -1.05 .55 0 0)" fill="#6494ed"><rect x="27" y="33" width="20" height="10" rx="2"/>${Array.from({length:4},(_,i)=>`<path d="M6 ${i*7+6}h56" stroke="#5485e7" stroke-width="5" stroke-dasharray="6 1.2"/>`).join('')}</g>
 <path d="M-70 0 -78-58q-1-8 7-6L-5-30q5 3 6 9L9 40Z" fill="url(#royal)" stroke="#5091ff" stroke-width="1.5"/>
 <path d="M-74-59 -9-25Q-5-23-4-19L3 31 -65-4Z" fill="url(#screen)" stroke="#1d53c4" stroke-width="2"/>
 <g transform="matrix(.93 .48 .13 1 -63 -47)" stroke-linecap="round" stroke-width="3"><path d="M0 0h18M6 9h26M6 18h15M0 27h31" stroke="#fff"/><path d="M25 0h16M39 9h7M29 18h21" stroke="#8dfaff"/></g>
 </g>${chip(336,31,.4)}${chip(485,135,.54)}${chip(205,218,.39)}${chip(40,100,.27)}
 <g fill="#fff">${[0,1,2].map((idx)=>`<circle r="3.8" stroke="#3e8cff" stroke-width="1.8" class="signal" style="offset-path:path('${wires[idx]}');animation-delay:-${idx*1.25}s"/>`).join('')}</g>
 </svg>`;
};
