import assert from 'node:assert/strict'
import parallel from './cases/parallel.mjs'
import keepalive from './cases/keepalive.mjs'
import gzip from './cases/gzip.mjs'
import projection from './cases/projection.mjs'
import multiplex from './cases/multiplex.mjs'

// 两版各自核对已知答案，避免同一处错误让两版同时通过。
async function check(example, calls, connections, verify) {
  const bytes = []
  for (const [index, variant] of ['before', 'after'].entries()) {
    const env = await example.setup(variant)
    try {
      await verify(env.run)
      const stats = env.stats()
      assert.equal(stats['HTTP 请求数'], calls)
      assert.equal(stats['新建 TCP 连接数'], connections[index])
      assert.ok(stats['响应体总字节'] > 0)
      bytes.push(stats['响应体总字节'])
    } finally {
      await env.close()
    }
  }
  if ([gzip, projection].includes(example)) assert.ok(bytes[1] < bytes[0])
  else assert.equal(bytes[0], bytes[1])
  console.log('PASS', example.id)
}

await check(parallel, 2, [1, 2], async run => {
  assert.deepEqual(await run(2), {
    product: { id: '2', cents: 902 }, shipping: { id: '2', days: 3 }
  })
})

await check(keepalive, 3, [3, 1], async run => {
  for (const i of [7, 29, 32]) {
    assert.deepEqual(await run(i), { id: String(i), state: 'SHIPPED' })
  }
})

await check(gzip, 1, [1, 1], async run => {
  const { page, items } = await run(4)
  assert.equal(page, 4)
  assert.equal(items.length, 48)
  assert.deepEqual(items[47], {
    sku: 'TEA-47', title: '春茶 47', cents: 1891,
    details: '产地编号 5，存放于阴凉干燥处。'.repeat(9)
  })
})

await check(projection, 2, [1, 1], async run => {
  const last = await run(5)
  assert.equal(last.length, 40)
  assert.deepEqual(last[39], { sku: 'SKU-239', title: '礼盒 239', cents: 3439 })
  assert.deepEqual((await run(6))[0], { sku: 'SKU-0', title: '礼盒 0', cents: 3200 })
})

await check(multiplex, 3, [1, 1], async run => {
  assert.deepEqual(await Promise.all([run(30), run(31), run(63)]), [
    { sku: 30, stock: 30 }, { sku: 31, stock: 0 }, { sku: 63, stock: 1 }
  ])
})
