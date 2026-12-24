// 前端算法技术手册  04.2  树状数组更新与前缀和
// 改变一行高度，找出要更新的区间。再从右向左拆出一个前缀。
// 时间 O(log n)    空间 O(1) 工作区
// n 为行数。以 1 为起点的树状数组已建好，占 O(n) 空间。每次更新跳向覆盖更大区间的父格，求和每次去掉下标最低的一个 1。
// 以下为界面输入，代码函数接收解析后的参数。
// 每行高度  20 35 25 40 25 15 20 40    1 至 12 行，每行 1 至 200 px
// 更改第几行  3    从 1 开始
// 高度增量  10    可为负，更新后高度仍须为正
// 前几行求和  7    0 至总行数

function updateAndSum(bit:number[],at:number,
                      delta:number,count:number) {
  let sum = 0
  for(let j=at; j<bit.length; j+=j&-j) {
    bit[j] += delta
  }
  for(let j=count; j>0; j-=j&-j) {
    sum += bit[j]
  }
  return sum
}

export { updateAndSum }
