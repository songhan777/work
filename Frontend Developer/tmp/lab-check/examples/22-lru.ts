// 前端算法技术手册  03.2  LRU 缓存淘汰
// 将命中的键移到队尾，超出容量时淘汰最久未使用的键。
// 时间 典型每次 O(1)    空间 O(C)
// C 为容量。演示利用 Map 的插入顺序。假设键长度有界，哈希读写和取首项均摊常数，JS 规范不承诺此界。最终导出键数组另需 O(C) 时间和空间。
// 以下为界面输入，代码函数接收解析后的参数。
// 访问序列  +A +B A +C B A +D    +A 写入，A 读取。键为 1–3 位字母或数字，最多 18 步
// 容量  2    1–8 个键

function lru(ops: string[], capacity: number) {
  const q = new Map<string, true>()
  let hits = 0
  for (const op of ops) {
    const write = op.startsWith('+')
    const k = write ? op.slice(1) : op
    const found = q.has(k)
    if (!write && !found) continue
    if (!write) hits++
    q.delete(k)
    q.set(k, true)
    if (q.size > capacity) {
      q.delete(q.keys().next().value!)
    }
  }
  return { keys: [...q.keys()], hits }
}

export { lru }
