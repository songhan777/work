const fs = require('node:fs')
const read=f=>fs.readFileSync('handbook-src/'+f,'utf8')
const blocks=n=>[...read('0'+n+'.md').matchAll(/```ts\r?\n([\s\S]*?)\r?\n```/g)].map(x=>x[1])
let file = '// 前端算法技术手册   |   离线练习   |   Node.js 24.24.0\n// 运行 node algorithms.mts。预期有各组通过提示和总结果。\n'
let i=0
function part(title,arr,tail){
  file+='\n// '+title+'\n\n'+arr.join('\n\n')+'\n\n'+read(tail+'-tail.txt')+'\n'
  i+=arr.length
}
part('01、02  基础算法和节点重排',[...blocks(1),blocks(2)[1]],'lab')
part('03  缓存与请求共享',blocks(3).slice(0,2),'net')
part('04  列表、索引、编辑距离和树',blocks(4),'list')
part('05  几何、采样与动画',blocks(5),'geo')
part('06、07  文本位置、依赖图与向量匹配',[blocks(6)[0],blocks(6)[2],blocks(7).find(x=>x.includes('function nearest('))],'end')
fs.writeFileSync('output/algorithms.mts',file)
console.log(i,'blocks')
for(let n=1;n<=7;n++)for(const b of blocks(n)) require('node:module').stripTypeScriptTypes(b)

