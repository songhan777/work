// 前端算法技术手册  04.2  可变行高反查
// 从最高二进制位试探，在高度预算内尽可能多地越过完整行。
// 时间 O(log n)    空间 O(1) 工作区
// n 为行数。以 1 为起点的树状数组已建好，占 O(n) 空间。每个二进制位只试一次。正行高使前缀单调。完整消耗所有行时返回哨兵 n。
// 以下为界面输入，代码函数接收解析后的参数。
// 每行高度  20 35 25 40 25 15 20 40    1 至 12 行，每行 1 至 200 px
// 滚动位置  55    0 至 5000 px，恰在边界时进入下一行

function locate(bit:number[], y:number) {
  let i=0, step=1
  while (step*2 < bit.length) step*=2
  for (; step; step=Math.floor(step/2)) {
    const j=i+step
    if(j<bit.length && bit[j]<=y) {
      y-=bit[j]
      i=j
    }
  }
  return i
}

export { locate }
