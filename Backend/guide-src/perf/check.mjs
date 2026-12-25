import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { ids, file, fingerprint, rounds, summarize } from './bench.mjs'

export async function check(report, complete = false) {
  assert.equal(report.runner, fingerprint(new URL('./bench.mjs', import.meta.url)), '压测器已变更，请重新压测')
  const keys = report.cases.map(c => c.id)
  if (complete) assert.deepEqual(keys, ids)
  assert.ok(keys.length && new Set(keys).size === keys.length)
  const valid = n => Number.isFinite(n) && n >= 0
  for (const c of report.cases) {
    assert.ok(ids.includes(c.id))
    assert.equal(c.hash, fingerprint(file(c.id)), c.id + ' 源码与压测不匹配')
    const { default: test } = await import(file(c.id))
    assert.deepEqual([c.id, c.concurrency, c.n], [test.id, test.concurrency, test.n])
    assert.equal(c.warmup, Math.min(c.n, Math.max(c.concurrency * 2, Math.ceil(c.n / 10))))
    assert.equal(c.pairs.length, rounds)
    for (const [i, p] of c.pairs.entries()) {
      assert.equal(p.first, i % 2 ? 'after' : 'before')
      assert.equal(p.matched, c.n)
      for (const r of [p.before, p.after]) {
        assert.ok(valid(r.setupMs) && valid(r.ms) && r.ms > 0)
        assert.equal(r.ns.length, c.n)
        assert.ok(r.ns.every(n => valid(n) && Number.isInteger(n) && n <= r.ms * 1e6 + 1))
        assert.ok(Object.values(r.stats).every(valid))
        assert.deepEqual(Object.keys(r.stats).sort(), Object.keys(c.pairs[0].before.stats).sort())
      }
    }
    for (const v of ['before', 'after']) {
      const metric = summarize(c.pairs.map(p => p[v]))
      assert.ok(metric.p50 > 0 && metric.p50 <= metric.p95 && metric.p95 <= metric.p99)
      if (import.meta.main) console.log(c.id, v, metric)
    }
  }
}
export function checkCatalog(report) {
  assert.equal(report.hash, fingerprint(new URL('./catalog.mjs', import.meta.url)))
  assert.deepEqual([report.n, report.concurrency, report.warmup], [512, 8, 64])
  const data = report.rounds.flat()
  assert.deepEqual(report.rounds.map(row => row.map(r => r.stage).join('')), ['ABCD','BCDA','CDAB','DABC'])
  for (const r of data) {
    assert.equal(r.ns.length, report.n)
    assert.ok(r.ms > 0 && r.setupMs >= 0 && r.ns.every(n => Number.isInteger(n) && n > 0 && n <= r.ms * 1e6))
    const cached = r.stage === 'D'
    assert.equal(r.stats['SQL 次数'], cached ? 16 : report.n)
    assert.equal(r.stats['缓存命中数'], cached ? report.n - 16 : 0)
    assert.equal(r.stats['缓存条目数'], cached ? 16 : 0)
    assert.ok(r.stats['响应体总字节'] > 0)
    assert.deepEqual(r.stats, data.find(x => x.stage === r.stage).stats)
  }
  const bytes = report.rounds[0].map(r => r.stats['响应体总字节'])
  assert.ok(bytes[0] === bytes[1] && bytes[1] > bytes[2] && bytes[2] === bytes[3])
  if (import.meta.main) for (const key of 'ABCD') {
    console.log(key, summarize(data.filter(r => r.stage === key)))
  }
}
if (import.meta.main) {
  const path = process.argv[2] ?? new URL('./baseline.json', import.meta.url)
  const report = JSON.parse(readFileSync(path, 'utf8'))
  if (report.cases) {
    await check(report, !process.argv[2])
    console.log('通过源码、轮次、样本和统计检查', report.cases.length)
  }
  if (!process.argv[2] || !report.cases) {
    checkCatalog(process.argv[2] ? report : JSON.parse(readFileSync(new URL('./catalog.json', import.meta.url))))
    console.log('商品列表四个版本检查通过')
  }
}
