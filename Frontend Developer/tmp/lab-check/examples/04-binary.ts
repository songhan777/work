// 前端算法技术手册  01.2  下界二分
// 定位第一个不小于目标的位置。遇到相等的值，继续向左找。
// 时间 O(log n)    空间 O(1)
// n 为数组长度。候选区间每次至少缩小一半，只需几个下标。返回 n 表示插入数组末尾。
// 以下为界面输入，代码函数接收解析后的参数。
// 有序数组  3 7 12 12 15 23 34 40    非降序，最多 14 个整数，可留空
// 目标值  12    −99 到 99 的整数

function lowerBound(a: readonly number[], x: number) {
  let lo = 0, hi = a.length
  while (lo < hi) {
    const mid = lo + Math.floor((hi - lo) / 2)
    if (a[mid] < x) lo = mid + 1
    else hi = mid
  }
  return lo
}

export { lowerBound }
