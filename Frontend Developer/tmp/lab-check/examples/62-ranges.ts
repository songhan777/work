// 前端算法技术手册  06.4  复用电子表格前缀范围
// 逐行计算累计值，用上一个范围的结果替代重复求和。
// 时间 O(n)    空间 O(n) 保存全部结果
// 每行只做一次加法，工作区 O(1)。独立扫描每个范围要访问 n(n+1)/2 个数。仅适用于可组合的聚合。
// 以下为界面输入，代码函数接收解析后的参数。
// A 列数值  10 8 -3 6 1 4    1 至 12 个整数，−999 至 999

function sums(a:number[]) {
  const out:number[]=[]
  let acc=0
  for (const x of a) {
    acc+=x
    out.push(acc)
  }
  return out
}

export { sums }
