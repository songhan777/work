// 前端算法技术手册  01.3  小顶堆选 Top K
// 容量固定时，根节点是当前入选的最低分。跟踪上浮和下沉，判断新分数是否值得保留。
// 时间 维护 O(n log(k+1))    空间 O(min(n,k))
// n 为分数个数。k 为零直接返回。k 为正时，单次调整沿一条堆路径。最终将 m 个入选项降序显示，另计排序成本。
// 以下为界面输入，代码函数接收解析后的参数。
// 分数流  5 2 7 1 6 9 3    最多 16 个整数，范围 −99 到 99
// 保留个数 k  3    0 到 15 的整数

function topK(a: readonly number[], k: number) {
  if (!Number.isInteger(k) || k < 0)
    throw RangeError('k')
  const h: number[] = []
  if (!k) return h
  for (const x of a) {
    if (h.length < k) {
      let i = h.push(x) - 1
      while (i > 0) {
        const p = Math.floor((i - 1) / 2)
        if (h[p] <= h[i]) break
        ;[h[i], h[p]] = [h[p], h[i]]
        i = p
      }
    } else if (x > h[0]) {
      let i = 0
      h[0] = x
      while (2 * i + 1 < k) {
        let c = 2 * i + 1
        if (c + 1 < k && h[c+1] < h[c]) c++
        if (h[c] >= h[i]) break
        ;[h[i], h[c]] = [h[c], h[i]]
        i = c
      }
    }
  }
  return h.sort((a, b) => b - a)
}

export { topK }
