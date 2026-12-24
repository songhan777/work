// 前端算法技术手册  10.3  建索引的成本临界点
// 改变建表与每次查询的成本，找出索引方案首次严格节省时间的查询次数。
// 时间 公式 O(1) · 序列 O(n)    空间 含输出 O(n)
// 假设无更新、单次查询成本固定，临界点只需一次除法。额外记录 n 次净节省值用于绘图。示例为近似值，真实批次见正文。
// 以下为界面输入，代码函数接收解析后的参数。
// 建表 / μs  6357    0 至 50000
// 扫描 / μs  421    1 至 5000
// 索引 / μs  1    0 至 5000
// 查询次数  30    1 至 120 次

function balance(b:number,s:number,q:number,n:number) {
  const saving=s-q
  const first=saving>0 ? Math.floor(b/saving)+1 : Infinity
  const gains:number[]=[]
  for (let k=1;k<=n;k++) {
    const net=k*s-(b+k*q)
    gains.push(net)
  }
  return {first,gains}
}

export { balance }
