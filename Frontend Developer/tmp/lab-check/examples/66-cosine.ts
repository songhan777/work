// 前端算法技术手册  07.4  向量归一化与精确近邻
// 在单位圆上比较文档与查询的方向。逐项计算点积，保留首个最高分。
// 时间 O(nd)    空间 O(d) 附加
// n 份文档，d 个维度，演示取 d=2。归一化将向量投到单位圆。分数相等时取先出现者，浮点运算可能产生极小差异。若单位向量已缓存，扫描只需 O(1) 附加空间。
// 以下为界面输入，代码函数接收解析后的参数。
// 二维文档向量  1 0; 0 1; -2 1; 5 6    分号分隔 1–8 组，坐标为 −99 至 99 的整数
// 查询向量  3 4    两个整数，不能为零向量

function unit(a: number[]) {
  const len = Math.sqrt(a.reduce((s,x)=>s+x*x,0))
  if (!len) throw Error('不能归一化零向量')
  return a.map(x => x / len)
}
function nearest(docs: number[][], q: number[]) {
  const u = unit(q)
  let id = -1, best = -Infinity
  for (let i = 0; i < docs.length; i++) {
    const a = unit(docs[i])
    let s = 0
    for (let j = 0; j < u.length; j++)
      s += u[j] * a[j]
    if (s > best) { best = s; id = i }
  }
  return { id, best }
}

export { unit, nearest }
