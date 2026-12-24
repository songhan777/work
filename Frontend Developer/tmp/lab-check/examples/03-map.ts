// 前端算法技术手册  01.1  按 ID 建立索引
// 先扫描，再建 Map 查相同目标。比较读取次数和一次性建表工作。
// 时间 扫描 O(nq) · 建表查询 O(n+q)    空间 索引 O(n)
// n 为记录数，q 为查询数。按哈希均摊常数估计，另有 O(q) 结果。一次哈希访问和数值比较的实耗不同，可在 10.3 代入实测值。
// 以下为界面输入，代码函数接收解析后的参数。
// 记录 ID  18 5 13 7 9 21 3 11    1 至 14 个互异非负整数
// 查询序列  11 7 12    最多 8 项，0 至 999

function byId(ids:number[], queries:number[]) {
  const linear:number[]=[], indexed:number[]=[]
  const map=new Map<number,number>()
  for (const x of queries) {
    let i=0
    while (i<ids.length) {
      if (ids[i]===x) break
      i++
    }
    linear.push(i===ids.length ? -1 : i)
  }
  ids.forEach((x,i)=>{
    map.set(x,i)
  })
  for (const x of queries) {
    indexed.push(map.get(x) ?? -1)
  }
  return {linear,indexed}
}

export { byId }
