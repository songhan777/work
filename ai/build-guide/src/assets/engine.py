"""Small isometric SVG scene. Its connections and levels are animated independently."""
import math

def light(id_,colors,x='0',y='0',ex='1',ey='0'):
    stops=''.join(f'<stop offset="{i/(len(colors)-1):.4f}" stop-color="#{v}"/>' for i,v in enumerate(colors))
    return f'<linearGradient id="eng-{id_}" x1="{x}" y1="{y}" x2="{ex}" y2="{ey}">{stops}</linearGradient>'

def diamond(x,y,r):
    h=round(.53*r,1)
    a=round(r*.082,2);b=round(h*.082,2)
    return (f'M{x-a} {y-h+b} Q{x} {y-h-b} {x+a} {y-h+b} L{x+r-a} {y-b} Q{x+r+a} {y} {x+r-a} {y+b} '
            f'L{x+a} {y+h-b} Q{x} {y+h+b} {x-a} {y+h-b} L{x-r+a} {y+b} Q{x-r-a} {y} {x-r+a} {y-b} Z')

def plate(x,y,r,h,skin='metal',top='top',edge='#89cce2',glass=False):
    d=diamond(x,y,r)
    out=f'<path d="{diamond(x,y+h,r)}" fill="#031321" stroke="#071122" stroke-width="1.5"/>'
    out+=f'<path d="{d}" fill="url(#eng-{skin})" transform="translate(0 {h})"/>'
    out+=f'<path d="M{x-r} {y}l{r} {-r*.42} {r} {r*.42}v{h}l{-r} {r*.47} {-r} {-r*.47}Z" fill="url(#eng-{skin})"/>'
    for ny in (h-1,2):
        out+=f'<path d="{diamond(x,y+ny,r)}" fill="none" stroke="{edge}" stroke-width=".85" opacity="{.83 if glass else .47}"/>'
    out+=f'<path d="{d}" fill="url(#eng-{top})" stroke="{edge}" stroke-width="1.25"/>'
    out+=f'<path d="{diamond(x,y,r-6)}" fill="none" stroke="#e5ffff" opacity=".32" stroke-width=".75"/>'
    if r>70:
        for sign in (-1,1):
            for i in range(4,int(r)-9,4):
                k=x+sign*i
                out+=f'<path d="M{k} {y+(r-i)*.53+3:.2f}v{h-6}" stroke="#afffff" opacity=".16" stroke-width=".8"/>'
            for i in [22,29,36,89,96,103]:
                if i<r-6:
                    k=x+sign*i
                    out+=f'<path d="M{k} {y+(r-i)*.53+h/2-2:.2f}v4" stroke="#79fff4" stroke-width="2.2" stroke-linecap="round"/>'
    return out

def render():
    out=['''<svg class="engine31" viewBox="0 0 640 480" xmlns="http://www.w3.org/2000/svg" role="img" aria-label="企业知识服务演示。资料入库后按权限检索，模型依据引文作答，工单交给人工审批。">
<defs>
<radialGradient id="eng-halo"><stop stop-color="#0affda" stop-opacity=".54"/><stop offset="1" stop-color="#00e5c5" stop-opacity="0"/></radialGradient>
<radialGradient id="eng-shine"><stop stop-color="#fff"/><stop offset=".2" stop-color="#88fffd"/><stop offset="1" stop-color="#00fdeb" stop-opacity="0"/></radialGradient>
<pattern id="eng-grid" patternUnits="userSpaceOnUse" width="54" height="28.62"><path d="M0 0L54 28.62M0 28.62L54 0" stroke="#80e6ef" opacity=".16" stroke-width=".55"/></pattern>
<pattern id="eng-dot" patternUnits="userSpaceOnUse" width="12" height="6.36"><circle r=".8" cx="6" cy="3.18" fill="#d6ffff" opacity=".45"/></pattern>
<filter id="eng-blur" x="-50%" y="-70%" width="200%" height="240%"><feGaussianBlur stdDeviation="5"/></filter>
''']
    for key,ls in [('metal','32637b 0c3049 214259 16415d 8bbed3 124760 09263b 11324c 225c77'),('rim','77f5f2 186f81 1ac3c6 6fffee d7fff9 45dace 09767e 16d6ca 8bfbe7'),('aqua','56e4db 218e94 114d62 2b6a7e 78f5e7 1bbfb2 094658 066977 0ed6c3')]:
        out.append(light(key,ls.split()))
    for key,ls in [('top','44798e 12364d 062738 346890'),('lid','dcfffa 59ffdd 1fe7ca 069eaa 29ebd7'),('glass','a6fff7 46c9cc 0b677c 24e7c6'),('mid','65bebe 077583 14405b 07b7b8'),('ice','c3f6ff 6afffc 34e9c8')]:
        out.append(light(key,ls.split(),ex='.32',ey='1'))
    out+=['''<linearGradient id="eng-beam" x2="0" y2="1"><stop stop-color="#7cfff0" stop-opacity="0"/><stop offset="1" stop-color="#14f9db" stop-opacity=".8"/></linearGradient>
</defs><ellipse cx="322" cy="249" rx="276" ry="218" fill="url(#eng-halo)" opacity=".38"/>
<path d="M0 0h640v480H0Z" fill="url(#eng-grid)" opacity=".5"/>
<g fill="none" stroke="#5090ac" opacity=".45" stroke-width=".9">''']
    for r in (175,204,250,268,316,405):
        out.append(f'<path d="{diamond(320,261,r)}" stroke-dasharray="{4 if r%2 else 0} 3"/>')
    out.append('</g>')
    # Etched motherboard traces and contact pads
    for side in [-1,1]:
        for i in range(24):
            x=320+side*(154+6*(i%9)); y=155+8.1*i
            dx=side*(35+i%4*10); dy=dx*.53*side*(-1 if i<12 else 1)
            l=side*(18+9*(i%3))
            out.append(f'<path d="M{x} {y:.2f}l{dx} {dy}h{l}l{dx} {dy}" stroke="#4294ad" opacity=".28" stroke-width="1" fill="none"/><circle cx="{x+dx*2+l}" cy="{y+dy*2:.2f}" r="1.7" fill="#52b4bc" opacity=".7"/>')
    for i in range(72):
        x=14+(i*97%606);y=23+(i*i*17+11*i)%420
        out.append(f'<circle cx="{x}" cy="{y}" r="{1.1 if i%4 else 1.65}" fill="#91e3ff" opacity="{.6 if i%7 else 1}"/>')
    for x,y in [(59,218),(168,63),(400,62),(493,267),(583,401),(170,371),(382,434),(289,105),(258,58)]:
        out.append(f'<path d="M{x-4} {y}h8m-4 -4v8" stroke="#a4dcee" opacity=".7"/>')
    pods=[(100,150,'资料入库','01','M101 166 l51 27 0 26 95 50'),(96,321,'权限检索','02','M98 332l48 25 66 -35 25 0 70 -37'),(540,147,'模型作答','03','M390 260l88 -47 0 -26 62 -33'),(536,325,'人工审批','04','M351 290l59 31 33 0 64 34 42 -22')]
    for j,(_,_,_,_,d) in enumerate(pods):
        for n in [-7,0,7]:
            out.append(f'<path d="{d}" transform="translate(0 {n})" fill="none" stroke="{"#2beed0" if n==0 else "#3c95a4"}" stroke-width="{1.7 if n==0 else 1}" stroke-linejoin="round"/>')
        out.append(f'<path class="eng-trace" d="{d}" fill="none" pathLength="100" stroke="#f0fffd" stroke-width="3" stroke-linecap="round" stroke-dasharray="12 88" stroke-dashoffset="{j*21}"/>')
    out.append('<ellipse cx="320" cy="310" rx="203" ry="106" fill="url(#eng-halo)"/>')
    out.append(plate(320,287,142,23))
    out.append(plate(320,277,134,9,'rim','mid','#80fcea',True))
    out.append(plate(320,259,138,14))
    out.append(f'<path d="{diamond(320,259,108)}" fill="url(#eng-dot)" stroke="#6affee"/>')
    for i in range(-9,10):
        x=320+i*10;y=292-abs(i)*3
        out.append(f'<path d="M{x} {y}v-{83+(i*67)%64}" stroke="url(#eng-beam)" stroke-width="{1 if i%3 else 2}"/>')
    out.append('<g class="eng-levitate">')
    out.append(plate(320,215,128,15,'aqua','mid','#58eddb',True))
    out.append(f'<path d="{diamond(320,215,114)}" stroke="#5dfff3" fill="url(#eng-dot)"/>')
    out.append(f'<path d="{diamond(320,202,112)}" stroke="#9affef" stroke-width="1" opacity=".8" fill="none"/>')
    out.append(f'<path d="{diamond(320,189,108)}" stroke="#51fbe7" stroke-width="3" fill="#26cbbf" opacity=".65" filter="url(#eng-blur)"/>')
    out.append(plate(320,169,121,14,'rim','glass','#aefff7',True))
    out.append(f'<path d="{diamond(320,169,99)}" fill="#063d50" opacity=".62" stroke="#c6ffff" stroke-width="1.3"/>')
    out.append(f'<path d="{diamond(320,169,92)}" fill="url(#eng-dot)" stroke="#5ecfc9"/>')
    out.append('<g class="eng-chip">')
    out.append(plate(320,136,84,19,'aqua','lid','#e2ffff',True))
    # Raised inlaid monogram on the chip
    out.append('''<g transform="matrix(1.25 .6625 -1.25 .6625 320 136)">
    <path d="M-23 -23H23V-11H-10V-4H17V8H-10V23H-23Z" fill="#098580" transform="translate(2 2)"/>
    <path d="M-23 -23H23V-11H-10V-4H17V8H-10V23H-23Z" fill="#f6ffff"/></g>
    <ellipse cx="320" cy="179" rx="31" ry="5" fill="url(#eng-shine)"/></g></g>''')
    symbols=[
      'M-15 -18H5L15 -8V18H-15ZM5 -18v10h10M-8 0H8M-8 8H4',
      'M0 -19L17 -12V0Q16 12 0 20Q-16 12 -17 0V-12ZM-8 0L-2 6L9 -6',
      'M-4 -19Q-2 -3 13 0Q-2 3 -4 19Q-7 3 -21 0Q-7 -3 -4 -19ZM14 -17v11M8 -11H20M14 9v8M10 13H18',
      'M-19 0A19 19 0 1 0 19 0A19 19 0 1 0 -19 0ZM-9 0L-2 7L10 -6']
    for j,(x,y,text,num,d) in enumerate(pods):
        out.append(f'<g class="eng-pod" data-stage="{j}">')
        out.append(f'<path d="{diamond(x,y+27,69)}" fill="#031523" stroke="#327189"/>')
        out.append(plate(x,y+12,63,11,'metal','top','#5995b4'))
        out.append(plate(x,y+7,59,5,'rim','mid','#64f5dc'))
        out.append(plate(x,y-3,61,10,'metal','top','#8dc4d1'))
        out.append(f'<path d="{symbols[j]}" transform="matrix(1 .53 -1 .53 {x} {y-4})" stroke="#96fff0" stroke-width="2.8" fill="none" stroke-linejoin="round" stroke-linecap="round"/>')
        lx=x;ly=y-75 if j in [0,2] else y+92
        out.append(f'<path d="M{lx} {ly+(13 if ly<y else -27)}V{y+(-47 if ly<y else 57)}" stroke="#6ce7d5"/><text x="{lx}" y="{ly}" text-anchor="middle" font-size="16" fill="#daf5fc" font-weight="540"><tspan fill="#56e5c8" font-family="Consolas,monospace">{num} </tspan>{text}</text></g>')
    return ''.join(out)+'</svg>'
