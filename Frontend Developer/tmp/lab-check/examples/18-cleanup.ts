// 前端算法技术手册  02.4  响应式依赖清理
// 切换价格和库存两个分支。更新没有被读取的字段，验证计算是否仍会触发。
// 时间 每次求值 O(d + r)    空间 O(d + r)
// d 为旧依赖数，r 为本次读取次数。Map 平均读写按 O(1) 估算。用布尔标记模拟依赖版本，只展示一个即时求值的订阅者，省略批调度与深度监听。
// 以下为界面输入，代码函数接收解析后的参数。
// 写入操作  S P Q S Q P    S 切换分支，P 价格加 1，Q 库存加 1。最多 16 次
// 初始价格  39    0 至 999
// 初始库存  8    0 至 999

function demo(ops: string[], price: number,
              qty: number) {
  let showPrice = true, value = 0
  const deps = new Map<string, boolean>()
  function evaluate() {
    for (const k of deps.keys()) deps.set(k, false)
    deps.set('S', true)
    deps.set(showPrice ? 'P' : 'Q', true)
    value = showPrice ? price : qty
    for (const [k, used] of deps) {
      if (!used) deps.delete(k)
    }
  }
  evaluate()
  for (const op of ops) {
    if (op === 'S') showPrice = !showPrice
    if (op === 'P') price++
    if (op === 'Q') qty++
    if (deps.has(op)) evaluate()
  }
  return value
}

export { demo }
