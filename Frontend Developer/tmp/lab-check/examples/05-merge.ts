// 前端算法技术手册  01.2  稳定归并排序
// 每轮合并相邻有序段。相等时优先取左边，观察原下标如何保持先后次序。
// 时间 O(n log n)    空间 O(n)
// n 为元素数，每轮写入 n 项，段宽从 1 开始倍增。两个数组交换角色，不依赖递归栈。
// 以下为界面输入，代码函数接收解析后的参数。
// 输入序列  6 3 5 3 8 1 7 2    最多 12 个整数，范围 −99 到 99

function mergeSort(a: number[]) {
  const n = a.length
  let src = [...a], dst = new Array<number>(n)
  for (let w = 1; w < n; w *= 2) {
    for (let l = 0; l < n; l += w * 2) {
      const m = Math.min(l + w, n)
      const r = Math.min(l + 2 * w, n)
      let i = l, j = m
      for (let t = l; t < r; t++) {
        const left = j === r ||
          (i < m && src[i] <= src[j])
        dst[t] = left ? src[i++] : src[j++]
      }
    }
    ;[src, dst] = [dst, src]
  }
  return src
}

export { mergeSort }
