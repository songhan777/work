const {registry}=require('./assemble.cjs'),{labs}=registry(),fs=require('node:fs'),path=require('node:path')
const ts=require(process.argv[2]||'typescript')
const dir=path.resolve('tmp/lab-check/examples')
fs.mkdirSync(dir,{recursive:true})
const names=labs.map((d,i)=>{
  const filename=String(i+1).padStart(2,'0')+'-'+d.id+'.ts'
  const intro=['前端算法技术手册  '+d.sec+'  '+d.title,d.summary,
    '时间 '+d.time+'    空间 '+d.space,d.note,'以下为界面输入，代码函数接收解析后的参数。',
    ...d.fields.map(([k,label,value,hint])=>label+'  '+value+'    '+(hint||''))]
  const tree=ts.createSourceFile(filename,d.code,ts.ScriptTarget.ES2022,true)
  const fns=tree.statements.filter(ts.isFunctionDeclaration).map(s=>s.name.text)
  if(!fns.length)throw Error('没有可导出的函数 '+filename)
  const source=intro.map(s=>'// '+s).join('\n')+'\n\n'+d.code+'\n\nexport { '+fns.join(', ')+' }\n'
  fs.writeFileSync(path.join(dir,filename),source)
  return path.join(dir,filename)
})
const opts={module:ts.ModuleKind.ESNext,target:ts.ScriptTarget.ES2022,strict:true,noEmit:true,skipLibCheck:true,types:[]}
const program=ts.createProgram(names,opts)
const errors=ts.getPreEmitDiagnostics(program)
console.log('TypeScript',ts.version,'strict',names.length,'files',errors.length,'diagnostics')
for(const d of errors){
  const file=d.file?.fileName
  console.log(file&&path.basename(file),file&&d.file.getLineAndCharacterOfPosition(d.start).line+1,ts.flattenDiagnosticMessageText(d.messageText,'\n'))
}
process.exitCode=+!!errors.length

