// Small, self-contained chapter illustrations. Draw at 160 × 128.
let nextPlate = 0
export function plate(i) {
  if (!Number.isInteger(i) || i < 0 || i > 9) throw new RangeError('Unknown chapter')
  const prefix = 'guide-art-' + (++nextPlate) + '-'
  const ink = '#122f70', dark = '#0d2455', blue = '#2454ed', cyan = '#88d8ff',
    ice = '#dceaff', shadow = '#768fce', white = '#fff', orange = '#ff732b'
  const definitions = []
  function finish(name, top, mid, bottom, x = 34) {
    const id = prefix + name
    definitions.push('<linearGradient id="'+id+'" x2="'+x+'%" y2="100%"><stop stop-color="'+top+
      '"/><stop offset=".56" stop-color="'+mid+'"/><stop offset="1" stop-color="'+bottom+'"/></linearGradient>')
    return 'url(#'+id+')'
  }
  const enamel = finish('enamel', '#6cafff', '#2859fb', '#1638c5')
  const pearl = finish('pearl', '#ffffff', '#f0f7ff', '#bed7ff')
  const edge = finish('edge', '#d7e8ff', '#8ca9e0', '#627dbc')
  const amber = finish('amber', '#ffc158', '#ff7c26', '#fd4913')
  const screen = finish('screen', '#2652bf', '#103480', '#071d56')
  const attr = (f,s,w) => ' fill="'+f+'"'+(s?' stroke="'+s+'" stroke-width="'+w+'"':'')
  const p = (d,f,s,w=1.6) => '<path d="'+d+'"'+attr(f,s,w)+'/>'
  const line = (d,s=ink,w=1.6) => p(d,'none',s,w)
  const rect = (x,y,b,h,r,f,s,w=1.6) => '<rect x="'+x+'" y="'+y+'" width="'+b+'" height="'+h+'" rx="'+r+'"'+attr(f,s,w)+'/>'
  const dot = (x,y,r,f,s,w=1.6) => '<circle cx="'+x+'" cy="'+y+'" r="'+r+'"'+attr(f,s,w)+'/>'
  const ellipse = (x,y,rx,ry,f,alpha=1) => '<ellipse cx="'+x+'" cy="'+y+'" rx="'+rx+'" ry="'+ry+'" fill="'+f+'" opacity="'+alpha+'"/>'
  const g = (transform,items) => '<g transform="'+transform+'">'+items+'</g>'
  const rep = (n,draw) => Array.from({length:n},(_,j)=>draw(j)).join('')
  const shade = (x=81,y=108,rx=53,ry=10) => ellipse(x,y,rx,ry,'#3463c8',.1)+ellipse(x+1,y,rx*.76,ry*.68,'#1f4eae',.14)
  const tick = (x,y,c=white) => line('M'+x+' '+y+'l5 5 10-12',c,3.5)
  const lamp = (x,y,c=amber) => dot(x,y,3.6,c,ink,1.3)+dot(x-1,y-1.3,.92,white)
  const pad = (x,y,z) => g('translate('+x+' '+y+') scale('+z+')',
    rect(1,3,27,7,3,dark)+rect(0,0,27,7,3,edge,ink,1.4)+line('M5 2h15',white,1))
  const face = (x,y,k,body) => g('matrix(1 '+k+' 0 1 '+x+' '+y+')',body)
  const art = [
    // Bench instrument. The orange needle places the emphasis on measuring delivery time.
    () => shade()+line('M51 93v11m60-11v7',ink,7)+pad(41,101,.85)+pad(101,97,.85)+
      p('M26 34Q26 27 34 23L49 16Q54 14 61 15L125 25Q136 27 136 37V82Q136 92 128 96L115 102L36 92Q26 91 26 82Z',pearl,ink)+
      p('M107 42L134 33V82Q134 91 127 94L112 101Z',edge)+
      line('M119 44l11-5m-11 11 11-5m-11 11 11-5',ink,2.4)+
      face(23,24,.14,
        rect(0,0,93,71,12,pearl,ink,1.9)+rect(3,3,87,65,10,'none',white,1.6)+
        rect(8,8,77,45,7,dark,ink)+rect(10,10,73,41,6,screen)+
        line('M18 43a29 29 0 0 1 45-22',cyan,3.8)+line('M67 24q6 7 8 17',orange,3.8)+
        rep(9,j=>g('rotate('+(j*20-80)+' 46 44)',line('M46 21v3',ice,1.4)))+
        line('M47 43l17-18',white,2.6)+dot(47,43,4.4,amber,white,1.2)+
        lamp(15,61)+rect(25,59,19,4,2,shadow)+
        dot(78,61,7,dark)+dot(76,60,6,edge,ink,1)+line('M76 56v3',white,2.2))+
      p('M108 72l-12 22h11l-5 17 23-27h-12l7-12Z',amber,ink,1.7)+line('M110 75h5',white,1.5),
    // Requirements clipboard and its pen.
    () => shade(78,111,48,8)+g('rotate(-7 76 61)',
      face(33,14,.1,
        rect(5,3,78,94,9,ink,ink)+rect(0,0,78,94,9,enamel,ink,1.9)+
        rect(7,7,64,81,4,edge,ink,1.2)+rect(7,5,64,80,4,white,ink,1.2)+
        rect(21,-2,36,14,4,edge,ink)+rect(21,-5,36,14,4,pearl,ink)+
        dot(39,-1,5,pearl,ink,1.3)+dot(39,-1,2.5,ink)+
        rep(3,j=>g('translate(0 '+(j*20)+')',
          rect(15,20,11,11,2,j===2?ice:blue,j===2?shadow:ink,1)+
          (j===2?'':line('M17.5 25l2.7 3 4-5',white,1.8))+
          rect(32,20,30-j*3,3.5,1.5,ink)+rect(32,27,20+j*3,2.5,1,shadow))))+
      g('translate(110 28) rotate(24)',
        p('M-6 5Q-6-1 0-1Q6-1 6 5V58L0 72L-6 58Z',amber,ink)+
        rect(-6,6,12,8,1,edge,ink,1.2)+line('M-3 16v39','#ffcb6f',1.8)+
        p('M-6 58H6L0 72Z',pearl,ink,1.4)+p('M-2.8 66h5.6L0 72Z',dark))),
    // File entering an export tray.
    () => shade(79,106,57,11)+
      p('M27 72l29-16 77 12v23l-31 19-75-13Z',screen,ink,1.7)+
      p('M27 72l29-16 77 12-30 18Z',enamel,ink)+
      p('M40 71l17-8 61 7-17 10Z',dark,ink,1.2)+
      face(47,11,.15,
        p('M3 4L8 0H51L67 14V60L61 64H0Z',edge,ink)+
        p('M0 4H45L61 18V68H0Z',pearl,ink)+
        p('M45 4V18H61Z',edge,ink,1.3)+
        rect(7,12,23,4,2,blue)+rect(7,24,41,28,2,white,shadow,1.2)+
        rect(7,24,41,7,1,blue)+line('M20 31v21m15-21v21M7 38h41M7 45h41',shadow,1.3))+
      face(27,72,.18,rect(0,0,76,24,3,enamel,ink,1.7)+
        rect(20,6,34,9,3,dark,ink,1)+rect(21,6,32,4,1.5,edge)+lamp(66,11))+
      p('M108 35h13v14h10l-16.5 17L98 49h10Z',amber,ink,1.6)+line('M111 39v13h-5',white,1.45),
    // Mechanical alarm clock.
    () => shade(80,109,50,8)+
      line('M55 97l-7 12m57-13 7 10',ink,6)+line('M57 28Q78-9 105 27',ink,3.8)+
      rect(74,13,13,9,3,edge,ink)+
      g('rotate(-35 48 28)',p('M29 32a19 14 0 0 1 38 0Z',enamel,ink)+rect(27,31,42,5,2,pearl,ink))+
      g('rotate(34 113 28)',p('M94 32a19 14 0 0 1 38 0Z',enamel,ink)+rect(92,31,42,5,2,pearl,ink))+
      dot(86,64,43,edge,ink,1.9)+dot(75,65,44,pearl,ink,1.8)+
      dot(75,65,37,enamel,ink,1.3)+dot(75,65,33,white)+
      rep(12,j=>g('rotate('+(j*30)+' 75 65)',line('M75 36v'+(j%3?'2':'4'),j%3?shadow:ink,j%3?1.6:3)))+
      line('M75 46V65L60 72',ink,4.4)+line('M71 69l20-22',orange,2)+dot(75,65,4.6,amber,ink)+
      line('M28 46l-7-4m103 1 7-5',orange,3.1),
    // A blue box with a steel wrench and a driver.
    () => shade(80,107,59,10)+
      p('M24 61L50 48 133 61V91L108 110 24 96Z',screen,ink)+
      p('M24 61L50 48 133 61 108 77Z',enamel,ink)+
      p('M32 61L51 53 123 63 105 71Z',dark,ink)+
      g('rotate(-23 65 63)',p('M57 69V38Q45 31 50 17L55 12V25L65 30L73 24V11Q88 24 75 37L70 40V70Z',edge,ink,1.6)+
        p('M59 65V37Q46 30 52 16L55 12V25L65 30L73 24V11Q83 21 73 34L67 38V65Z',pearl,ink,1.3)+
        line('M63 41v21',shadow,2.4))+
      g('rotate(24 90 55)',rect(88,34,6,39,2,pearl,ink)+rect(82,8,18,35,7,amber,ink)+
        rect(81,39,20,6,2,amber,ink)+line('M87 16v17','#ffe6a0',2.5)+line('M95 16v17','#d94609',2.5))+
      face(24,61,.175,rect(0,0,84,34,5,enamel,ink,1.7)+rect(-1,-2,86,7,2,'#6398ff',ink)+
        rect(30,1,24,14,3,pearl,ink,1.5)+rect(36,6,12,4,1.5,ink)+
        rep(3,j=>line('M'+(11+5*j)+' 17v8',ice,1.8)))+
      line('M116 77l10-6v7l-10 6z',edge,2.2),
    // Authorization shield on a compact server.
    () => shade(79,107,59,10)+
      rep(3,j=>g('translate(0 '+(-j*23)+')',
        p('M28 76L54 59 120 68V88L94 105 28 96Z',edge,ink,1.8)+
        p('M28 76L54 59 120 68 94 85Z',pearl,ink,1.5)+
        face(28,76,.14,rect(0,0,66,20,4,pearl,ink)+
          rect(7,5,50,10,4,screen,ink,1.2)+lamp(14,10,j===1?amber:cyan)+
          rep(4,k=>line('M'+(37+4*k)+' 8v4',white,1.2)))))+
      p('M103 36Q111 42 133 44V67Q131 92 105 107L99 108Q73 99 72 69V49Q89 45 103 36Z',screen,ink)+
      p('M98 39Q113 48 127 48V69Q125 92 99 108Q70 96 70 70V50Q85 48 98 39Z',pearl,ink,1.7)+
      p('M98 46Q108 52 121 54V69Q120 89 99 101Q76 91 76 70V56Q88 54 98 46Z',enamel,ink,1.2)+
      line('M86 72l9 8 16-20',white,5.5),
    // Calibrated radar on an instrument screen.
    () => shade(80,108,55,8)+
      p('M52 107l18-10V82h21v14l20 8-15 8Z',edge,ink,1.6)+
      p('M52 107l18-10 40 7-15 6Z',pearl,ink,1.4)+
      p('M28 21L36 16Q40 13 46 14L128 24Q137 25 137 35V84Q137 91 126 95L120 96 31 84Z',edge,ink)+
      face(23,20,.12,
        rect(0,0,104,77,9,pearl,ink,1.9)+rect(6,6,92,57,6,screen,ink,1.7)+
        g('translate(44 34)',
          rep(3,j=>g('scale('+((j+1)/3)+')',line('M0-24L23-8 14 20-14 20-23-8Z','#80abff',1.1)))+
          line('M0 0V-24M0 0L23-8M0 0L14 20M0 0L-14 20M0 0L-23-8','#5f91f2',1)+
          p('M0-19L14-5 13 18-8 11-21-7Z','#568bff99',cyan,2)+
          [[0,-19],[14,-5],[13,18],[-8,11],[-21,-7]].map(([x,y])=>dot(x,y,2.4,white)).join(''))+
        rep(3,j=>rect(78,18+j*10,[11,8,14][j],4,1.5,j===1?orange:cyan))+
        lamp(92,70)+line('M12 70h14m5 0h7',shadow,2)),
    // Safety barricade and caution sign.
    () => shade(82,110,59,9)+
      face(31,53,.09,
        pad(-4,45,1.1)+pad(67,45,1.1)+
        rect(6,3,9,44,2,edge,ink)+rect(76,3,9,44,2,edge,ink)+
        rect(-8,0,108,26,4,pearl,ink,1.8)+
        rep(5,j=>p('M'+(-6+j*19)+' 24l10-22h10l-10 22Z',enamel))+
        dot(-3,6,1.8,ink)+dot(95,20,1.8,ink))+
      g('rotate(-7 82 47)',
        p('M78 14Q83 8 89 13L122 63Q126 73 117 76H52Q43 72 47 64Z',ink,ink)+
        p('M73 14Q79 6 85 14L118 64Q122 72 114 73H45Q37 72 41 64Z',amber,ink,1.9)+
        line('M77 20Q79 17 81 20L110 65H48Z','#fff5d6',2.4)+
        rect(75,29,8,21,3,ink)+dot(79,57,4,ink))+
      line('M119 15l6-6m-2 15 10-3M40 20l-8-6',orange,3),
    // Three steps and a small signal flag.
    () => shade(79,107,62,11)+
      p('M98 43L129 49V98L106 111 75 105V58Z',screen,ink)+
      p('M98 43L129 49 106 63 75 58Z',pearl,ink)+
      p('M75 58L106 63V111L75 105Z',enamel,ink)+
      p('M70 58L101 64V104L78 116 47 110V72Z',edge,ink)+
      p('M70 58L101 64 78 78 47 72Z',pearl,ink)+
      p('M47 72L78 78V116L47 110Z',enamel,ink)+
      p('M42 78L73 84V104L50 117 19 111V92Z',edge,ink)+
      p('M42 78L73 84 50 98 19 92Z',pearl,ink)+
      p('M19 92L50 98V117L19 111Z',enamel,ink)+
      ellipse(101,52,9,3.8,ink)+line('M101 52V12',ink,4)+line('M100 49V12',ice,1.15)+
      p('M103 13Q112 9 121 15T140 16L134 25 139 33Q129 38 120 32T103 30Z',amber,ink)+
      dot(101,11,3,pearl,ink)+
      line('M31 75L46 57 56 59 71 37M61 38l11-2-1 11',ice,6)+
      line('M31 75L46 57 56 59 71 37M61 38l11-2-1 11',blue,3.8),
    // Calendar with three highlighted milestones.
    () => shade(80,109,55,9)+
      p('M43 15L119 25Q125 26 126 33L139 94 119 102 95 94Z',edge,ink,1.7)+
      face(29,20,.125,
        rect(4,-3,89,79,9,edge,ink,1.7)+rect(0,3,89,79,8,edge,ink,1.6)+
        rect(0,0,89,78,8,pearl,ink,1.7)+p('M0 23V8Q0 0 8 0H81Q89 0 89 8V23Z',enamel,ink)+
        rep(3,j=>g('translate('+(16+28*j)+' 0)',
          dot(0,11,5,ink)+rect(-3.5,-10,7,23,3.5,edge,ink,1.3)+line('M-1.5-6V8',white,1.6)))+
        rep(15,j=>rect(9+15*(j%5),30+14*Math.floor(j/5),10,8,1.8,[1,8,10].includes(j)?blue:shadow)) )+
      dot(115,91,22,ink,ink)+dot(112,90,22,amber,ink,1.9)+
      line('M101 90l8 8 14-17',white,4.6)
  ]
  const body=art[i]()
  const defs=definitions.filter(d=>body.includes('#'+d.split('"')[1]+')')).join('')
  return '<svg class="chapter-plate" xmlns="http://www.w3.org/2000/svg" aria-hidden="true" focusable="false" viewBox="0 0 160 128" stroke-linecap="round" stroke-linejoin="round"><defs>'+defs+'</defs>'+body+'</svg>'
}
