// 前端算法技术手册  09.1  交互耗时分位数
// 先将延时从小到大排列，再用最近秩法定位百分位。保留所有慢样本。
// 时间 本例 O(n²)    空间 O(n)
// 为展示插入过程，本例用插入排序并复制样本。生产可用高效比较排序或选择算法。秩从 1 开始，小样本的 p95 可能就是最大值。
// 以下为界面输入，代码函数接收解析后的参数。
// 延时样本 / ms  81 204 99 102 78 88 340 92 101 80    1 至 16 个整数，0 至 9999
// 百分位  95    1 至 100，整数

function percentile(a:number[], p:number) {
  const b=a.slice()
  for(let i=1;i<b.length;i++) {
    let j=i
    const x=b[i]
    while(j>0 && b[j-1]>x) {
      b[j]=b[j-1]
      j--
    }
    b[j]=x
  }
  const rank=Math.ceil(p*b.length/100)
  return b[rank-1]
}

export { percentile }
