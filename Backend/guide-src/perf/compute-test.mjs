// 在项目根目录运行 node perf/compute-test.mjs。两版分别核对业务预期，独立于压测计时。
import assert from 'node:assert/strict'
import { gunzipSync } from 'node:zlib'

const checks = {
  async lookup({ run }) {
    for (const i of [0, 39, 40]) {
      const prices = Array.from({ length: 238 }, (_, j) => 100 + 13 * ((419 * (i % 40) + 977 * j) % 6000))
      assert.deepEqual(await run(i), [...prices, prices[0], null])
    }
  },
  async topk({ run }) {
    // 用销量分桶，同分时保留编号升序，包括第 20 名所在的桶。
    for (const day of [0, 7]) {
      const buckets = Array.from({ length: 1000 }, () => [])
      let x = day + 1
      for (let id = 0; id < 15000; id++) {
        x = (1664525 * x + 1013904223) % 2 ** 32
        const sales = Math.floor(x / 65536) % 1000
        buckets[sales].push({ id, sales })
      }
      assert.deepEqual(await run(day), buckets.reverse().flat().slice(0, 20))
    }
  },
  async aggregate({ run }) {
    // 每个渠道 10,000 笔中有 8,000 笔已付。全退仍计笔数，净额为零。
    const totals = [[186709120, 186820138, 186820079], [186725762, 186835709, 186685392]]
    for (const [i, store] of [0, 3].entries()) {
      assert.deepEqual(await run(store), totals[i].map(netCents => ({ paidCount: 8000, netCents })))
    }
  },
  async parse({ run }) {
    for (const i of [0, 1, 19, 20]) {
      const fees = Array.from({ length: 32 }, (_, zone) => {
        const grams = 250 + (491 * (i % 20) + 101 * zone) % 4000
        return (i % 2 ? 600 : 550) + Math.floor((grams - 1) / 1000) * (50 + zone)
      })
      // 后两组分别刚好达到和超过包邮门槛。
      assert.deepEqual(await run(i), fees.concat(Array(64).fill(0)))
    }
  },
  async workers({ run }) {
    const seeds = [0, 1, 127, 479]
    const results = await Promise.all(seeds.map(i => run(i)))
    for (const [i, seed] of seeds.entries()) {
      // 缺货与积压的单位成本为 3 比 1，取第 75 百分位，平局取较低库存。
      const demand = Array.from({ length: 3000 }, (_, d) => (71 * d + seed * (d % 17)) % 128)
      const best = demand.sort((a, b) => a - b)[2249]
      const cost = demand.reduce((sum, x) => sum + Math.max(best - x, 3 * (x - best)), 0)
      assert.deepEqual(results[i], { seed, best, cost })
    }
  },
  async compress({ run }) {
    for (const i of [0, 1, 2, 3, 4]) {
      const body = await run(i)
      const { version, locale, items } = JSON.parse(gunzipSync(body))
      assert.deepEqual([version, locale, items.length], [i % 4 < 2 ? 1 : 2, i % 2 ? 'en' : 'zh', 2400])
      for (const sku of [0, 2399]) {
        assert.deepEqual(items[sku], { sku, title: (i % 2 ? 'Tea set ' : '茶具 ') + sku,
          collection: (43 * sku + version) % 71, image: '/v' + version + '/' + sku + '.webp' })
      }
      body.fill(0) // 第五次重取第一份文件，验证调用方不能改写缓存。
    }
  },
  async cache({ run, stats }, after) {
    // 填满 32 个位置，重访 12 后加入 44，此时应淘汰 13。
    for (const id of [...Array.from({ length: 32 }, (_, j) => 12 + j), 12, 44, 12, 13]) {
      const rows = JSON.parse(await run((id - 12) * 5))
      const expected = Array.from({ length: 75 }, (_, j) => {
        const k = 1 + j + Math.floor(j / 5)
        return { sku: id + '-' + k, text: '茶品详情 ' + k, visible: true }
      })
      assert.deepEqual(rows, expected)
    }
    assert.deepEqual(stats(), { '构建次数': after ? 34 : 36, '淘汰条目': after ? 2 : 0, '结束条目': after ? 32 : 0 })
  },
  async coalesce({ run, stats }, after) {
    for (const i of [0, 199, 0]) {
      const group = [3 * i, 3 * i + 1, 3 * i + 2].map(id => ({ id, sku: 'TEA-' + id }))
      const rows = await run(i)
      assert.deepEqual(rows, [...group, ...group, ...group, ...group])
      assert.ok(rows.every(Object.isFrozen))
    }
    assert.deepEqual(stats(), { '文件读取次数': after ? 9 : 36, '仍在等待的键': 0 })
  },
  async stream({ run, stats }, after) {
    // 固定 CSV 共 80,000 行，每行含换行符占 26 字节。
    assert.equal(await run(0), 'e8e01a58e9a8163cfd1034f8bfa7217510d14ca7123e45c5c1434ce82962ba86')
    assert.equal(stats()['累计读取字节'], 2080000)
    assert.ok(stats()['最大单块字节'] <= (after ? 131072 : 2080000))
  }
}

for (const [id, verify] of Object.entries(checks)) {
  const { default: test } = await import('./cases/' + id + '.mjs')
  for (const variant of ['before', 'after']) {
    const service = await test.setup(variant)
    try { await verify(service, variant === 'after') }
    finally { await service.close() }
  }
  console.log(id, '两版均符合业务预期')
}
