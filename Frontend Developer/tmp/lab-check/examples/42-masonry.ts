// 前端算法技术手册  05.1  瀑布流最低列分配
// 等宽卡片依次放进当前最低的列，平局时选择最左列。
// 时间 O(nc)    空间 O(c)
// n 张卡片各扫描 c 列，只保留列高。若列数很多，维护最小堆可降至 O(c + n log c)。
// 以下为界面输入，代码函数接收解析后的参数。
// 卡片高度  4, 7, 3, 5, 4, 6, 5, 8    1～20，最多 14 张
// 列数  3    2～6 列

function masonry(a: number[], cols: number) {
  const bottom = Array<number>(cols).fill(0)
  for (const height of a) {
    let k = 0
    for (let i = 1; i < cols; i++) {
      if (bottom[i] < bottom[k]) k = i
    }
    bottom[k] += height
  }
  return bottom
}

export { masonry }
