// Node.js 24 · 在项目根目录执行 node perf/bench.mjs，末尾可加一个或多个实验名。
import assert from 'node:assert/strict'
import os from 'node:os'
import { readFileSync, writeFileSync } from 'node:fs'
import { createHash } from 'node:crypto'
import { DatabaseSync } from 'node:sqlite'
import { performance } from 'node:perf_hooks'

export const ids = [
  'parallel', 'keepalive', 'multiplex', 'projection', 'gzip', 'compress',
  'lookup', 'topk', 'aggregate', 'parse', 'workers',
  'index', 'cursor', 'batch', 'prepare', 'commit',
  'cache', 'coalesce', 'stream', 'summary'
]
export const rounds = 6
export const file = id => new URL('./cases/' + id + '.mjs', import.meta.url)
export function fingerprint(url) {
  const source = readFileSync(new URL(url), 'utf8').replaceAll('\r\n', '\n')
  return createHash('sha256').update(source).digest('hex')
}
export function summarize(samples) {
  const ns = samples.flatMap(r => r.ns).sort((a, b) => a - b)
  const percentile = p => ns[Math.ceil(ns.length * p / 100) - 1] / 1e6
  const seconds = samples.reduce((sum, r) => sum + r.ms, 0) / 1000
  return { count: ns.length, rate: ns.length / seconds,
    p50: percentile(50), p95: percentile(95), p99: percentile(99) }
}

// 固定在途操作数。每个槽位完成一项再取下一项，按输入编号保存结果。
async function measure(test, variant, n) {
  const begin = performance.now()
  const service = await test.setup(variant)
  const setupMs = performance.now() - begin
  const values = new Array(n), ns = new Array(n)
  let next = 0
  async function client() {
    while (next < n) {
      const i = next++
      const t = performance.now()
      const value = await service.run(i)
      ns[i] = Math.round((performance.now() - t) * 1e6)
      values[i] = value
    }
  }
  try {
    const start = performance.now()
    const clients = Array.from({ length: test.concurrency }, client)
    const states = await Promise.allSettled(clients)
    const ms = performance.now() - start
    for (const s of states) if (s.status === 'rejected') throw s.reason
    assert.equal(next, n)
    assert.ok(values.every(v => v !== undefined))
    return { values, data: { setupMs, ms, ns, stats: service.stats() } }
  } finally {
    await service.close()
  }
}

async function compare(test) {
  const { id, n, concurrency } = test
  const warmup = Math.min(n, Math.max(concurrency * 2, Math.ceil(n / 10)))
  const result = { id, hash: fingerprint(file(id)), n, concurrency, warmup, pairs: [] }
  for (let r = 0; r <= rounds; r++) {
    const size = r === 0 ? warmup : n
    const first = r % 2 ? 'before' : 'after'
    const second = first === 'before' ? 'after' : 'before'
    const a = await measure(test, first, size)
    const b = await measure(test, second, size)
    for (let i = 0; i < size; i++) {
      assert.deepStrictEqual(a.values[i], b.values[i], id + ' 结果不一致，轮次 ' + r + ' 输入 ' + i)
    }
    if (r) result.pairs.push({ first, matched: size, [first]: a.data, [second]: b.data })
  }
  for (const v of ['before', 'after']) {
    const s = summarize(result.pairs.map(p => p[v]))
    console.log(id, v, s.count, '次', s.rate.toFixed(1), '次/秒', 'P95', s.p95.toFixed(5), 'ms')
  }
  return result
}

if (import.meta.main) {
  const selected = process.argv.length > 2 ? process.argv.slice(2) : ids
  assert.ok(selected.every(id => ids.includes(id)) && new Set(selected).size === selected.length,
    '请选用不重复的实验名 ' + ids.join(' '))
  const db = new DatabaseSync(':memory:')
  const sqlite = db.prepare('SELECT sqlite_version() AS version').get().version
  db.close()
  const cpu = os.cpus()
  const report = { start: new Date().toISOString(), runner: fingerprint(import.meta.url),
    env: { platform: os.platform(), release: os.release(), arch: os.arch(),
      cpu: cpu[0].model.trim(), threads: cpu.length, ram: os.totalmem(),
      node: process.version, v8: process.versions.v8, sqlite }, cases: [] }
  for (const id of selected) {
    const { default: test } = await import(file(id))
    assert.equal(test.id, id)
    report.cases.push(await compare(test))
  }
  report.end = new Date().toISOString()
  const out = 'perf-' + Date.now() + '.json'
  writeFileSync(out, JSON.stringify(report) + '\n', { flag: 'wx' })
  console.log('全部结果一致，原始记录已保存到', out)
}
