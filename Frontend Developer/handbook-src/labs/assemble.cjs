const fs=require('node:fs'),p=require('node:path'),vm=require('node:vm')
const {stripTypeScriptTypes:strip}=require('node:module')
const read=n=>fs.readFileSync(p.resolve(__dirname,n),'utf8').trim().replace(/\r/g,'')
const output=n=>p.resolve(__dirname,'../../output',n)
function compile(src){
  // .lab contains ordinary TypeScript with instrumentation in comments.
  // Show the uninstrumented algorithm, execute the same body in the browser.
  return src.replace(/\/\*MODEL\*\/([\s\S]*?)\/\*END\*\//g,(_,chunk)=>{
    const parts=chunk.split('// @source\n')
    if(parts.length!==2)throw Error('missing source '+chunk.slice(0,80))
    const [prepare,body]=parts
    const [source,go]=body.split('// @call\n')
    if(!go)throw Error('missing call '+chunk.slice(0,80))
    let code=[],live=[]
    const lines=source.trim().split('\n')
    for (const [i,l] of lines.entries()){
      if (l.trimStart().startsWith('//~')) { live.push(l.replace('//~','')); continue }
      const [s,mark]=l.split('//>')
      if(s.trim()||!mark) {
        code.push(s.trimEnd())
        live.push(s.trimEnd())
      }
      if(mark){
        const next=lines[i+1]?.trim()||''
        const n=code.length+(next.startsWith('return ')||mark.startsWith('^')?1:0)
        live.push('  show('+n+','+mark.replace(/^\^/,'')+')')
      }
    }
    const js=strip(live.join('\n'),{mode:'strip'})
    return 'code:'+JSON.stringify(code.join('\n'))+',run(v,emit){\n'+prepare+js+'\n'+go+'\n}'
  })
}
function source(){
  const files=['core.js','extras.js','graphs.lab','async.js','lists.lab','advanced.js','spatial.js','more-graphics.js','engineering.lab','compute.js']
  return read('shared.js')+'\n'+files.filter(f=>fs.existsSync(p.join(__dirname,f))).map(f=>'\n;(()=>{\n'+(f.endsWith('.lab')?compile(read(f)):read(f))+'\n})()\n').join('')+
    '\nlabs.sort((a,b)=>a.sec.localeCompare(b.sec, "en",{numeric:true}))\n'
}
function registry(){
  return vm.runInNewContext(source()+'\n;({labs,trace})',{console,Intl},{timeout:4000})
}
function tests({labs,trace}){
  for (let d of labs) {
    try{
      if(d.fields.length!==d.alt.length)throw Error('missing alternate inputs')
      strip(d.code)
      const examples=[d.defaults,d.alt].map(test=>trace(d,test))
      for(const arr of examples) {
        if(arr.some(f=>f.lines.some(n=>!d.lines[n-1]?.trim())))throw Error('highlighting blank')
        if(arr.some(f=>/(\bNaN\b|\bundefined\b|<script\b|onerror=)/i.test(f.html)))throw Error('unexpected content')
      }
      console.log(d.id,d.title,examples.map(x=>x.length).join('/'),examples[0].at(-1).msg.slice(0,60))
    }catch(e){console.error(d.id,e);process.exitCode=1}
  }
}
module.exports={registry,source,read,output,tests}
if(require.main===module)tests(registry())

