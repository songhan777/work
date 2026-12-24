// 前端算法技术手册  01.2  快速排序
// 取区间末项作基准。先把较小项移到左边，再递归处理左右两侧。
// 时间 平均 O(n log n)，最坏 O(n²)    空间 平均 O(log n)，最坏 O(n)
// n 为长度。原地划分，额外空间来自递归栈。平均值按随机排列的互异元素估计，末项作为基准在有序或全相等时会退化。
// 以下为界面输入，代码函数接收解析后的参数。
// 输入序列  6 3 5 3 8 1 7 2    最多 12 个整数，范围 −99 到 99

function quickSort(a: number[]) {
  function sort(l: number, r: number) {
    if (r <= l) return
    const pivot = a[r]
    let i = l
    for (let j = l; j < r; j++) {
      if (a[j] < pivot) {
        ;[a[i], a[j]] = [a[j], a[i]]
        i++
      }
    }
    ;[a[i], a[r]] = [a[r], a[i]]
    sort(l, i - 1)
    sort(i + 1, r)
  }
  sort(0, a.length - 1)
  return a
}

export { quickSort }
