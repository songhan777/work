// 前端算法技术手册  04.3  Bitap 精确子串匹配
// 用 Shift-And 同时推进多个前缀。每一位表示相应长度的前缀恰好在当前字符处结束。
// 时间 O(n + m)    空间 O(σ)
// n、m 为文本与模式码元数，σ 为模式中的不同码元个数，Map 平均读写按常数估计。单字位运算限定短模式，仅演示精确匹配，不含 Fuse.js 的错字容忍或打分。
// 以下为界面输入，代码函数接收解析后的参数。
// 文本  ababaabab    最多 28 个 UTF-16 码元，允许留空
// 模式  aab    最多 12 个 UTF-16 码元，允许留空

function shiftAnd(text: string, p: string) {
  if (!p.length) return 0
  if (p.length > 31) throw RangeError('pattern')
  const mask = new Map<string, number>()
  for (let i = 0; i < p.length; i++) {
    const old = mask.get(p[i]) ?? 0
    mask.set(p[i], old | (1 << i))
  }
  const target = 1 << (p.length - 1)
  let state = 0
  for (let i = 0; i < text.length; i++) {
    const next = (state << 1) | 1
    state = next & (mask.get(text[i]) ?? 0)
    if (state & target) return i - p.length + 1
  }
  return -1
}

export { shiftAnd }
