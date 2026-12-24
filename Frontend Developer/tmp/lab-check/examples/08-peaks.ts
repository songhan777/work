// 前端算法技术手册  01.4  单调队列找滑窗峰值
// 只保留仍可能成为峰值的索引。队首负责过期，队尾淘汰被新值超过的候选。
// 时间 O(n)    空间 O(w)
// n 为样本数，w 为窗口宽度。每个索引入队一次，最多移出一次。环形数组可复用，结果数组另计。
// 以下为界面输入，代码函数接收解析后的参数。
// 采样值  3 1 2 5 4 2 1 6    最多 14 个整数，范围 −99 到 99
// 窗口宽度  3    1 到 16 的整数

function peaks(a: number[], w: number) {
  if (!Number.isInteger(w) || w < 1)
    throw RangeError('w')
  if (w > a.length) return []
  const q = new Array<number>(w)
  const out: number[] = []
  let l = 0, r = 0
  for (let i = 0; i < a.length; i++) {
    while (l < r && q[l % w] <= i - w) l++
    while (l < r && a[q[(r - 1) % w]] <= a[i])
      r--
    q[r++ % w] = i
    if (i >= w - 1) out.push(a[q[l % w]])
  }
  return out
}

export { peaks }
