// 在项目根目录运行 node perf/sql-test.mjs。独立验算每个输入，不采集性能数据。
import assert from 'node:assert/strict'

function expected(id, i) {
  if (id === 'index' || id === 'cursor') {
    // 同一买家的订单按固定步长交错写入，按时间和 ID 倒序等价于反向取数。
    const buyers = id === 'index' ? 120 : 2
    const perBuyer = id === 'index' ? 300 : 55000
    const offset = id === 'index' ? 0 : 50000 + (i % 8) * 100
    return Array.from({ length: 100 }, (_, j) => {
      const rank = perBuyer - 1 - offset - j
      const v = rank * buyers + i % buyers
      return { id: v + 1, created_ms: 1767225600000 + Math.floor(rank / 13),
        cents: 100 + v * 17 % 9999 }
    })
  }
  if (id === 'batch') {
    const cart = i % 200
    return Array.from({ length: 64 }, (_, pos) => {
      const sku = (cart * 13 + pos % 16) % 2048
      const qty = 1 + (cart * 64 + pos) % 3
      return { pos, sku, qty, totalCents: sku % 11 === 0 ? null : (100 + sku * 5) * qty }
    })
  }
  if (id === 'prepare') {
    let totalCents = 0
    for (let j = 0; j < 100; j++) totalCents += 100 + (31 * i + j) % 10000
    return { paid: 100, totalCents }
  }
  if (id === 'commit') {
    return Array.from({ length: 12 }, (_, j) => {
      const receiptId = 12 * i + j
      return { id: receiptId, cents: 200 + 3 * receiptId }
    })
  }
  assert.equal(id, 'summary')
  const shop = i * 37 % 80
  let n = 0, cents = 0
  for (let order = shop; order < 80000; order += 80) {
    n++
    cents += 100 + order % 7000
  }
  return { shop, n, cents }
}

for (const id of ['index', 'cursor', 'batch', 'prepare', 'commit', 'summary']) {
  const { default: test } = await import('./cases/' + id + '.mjs')
  assert.equal(test.id, id)
  for (const variant of ['before', 'after']) {
    const service = await test.setup(variant)
    try {
      for (let i = 0; i < test.n; i++) {
        const value = await service.run(i)
        // node:sqlite 的行对象没有原型，先转换成普通记录再严格比较。
        const actual = Array.isArray(value) ? value.map(row => ({ ...row })) : { ...value }
        assert.deepStrictEqual(actual, expected(id, i), `${id} ${variant} 输入 ${i}`)
      }
      if (id === 'commit') {
        assert.deepStrictEqual(service.stats(), {
          '已提交写事务': test.n * (variant === 'before' ? 12 : 1),
          '累计插入行': test.n * 12
        })
      }
      if (id === 'prepare') {
        assert.throws(() => service.run(0), /UNIQUE constraint failed/)
        assert.deepStrictEqual({ ...service.run(test.n) }, expected(id, test.n))
      }
    } finally {
      await service.close()
    }
  }
  console.log(id, '两版均通过独立验算，每版输入数', test.n)
}
