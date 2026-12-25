// 在项目根目录执行 node perf/catalog.mjs，只监听本机回环地址。
import assert from 'node:assert/strict'
import { createHash } from 'node:crypto'
import { once } from 'node:events'
import { readFileSync, writeFileSync } from 'node:fs'
import http from 'node:http'
import { DatabaseSync } from 'node:sqlite'

const n = 512, concurrency = 8, warmup = 64
const start = new Date().toISOString()
const source = readFileSync(new URL(import.meta.url), 'utf8').replaceAll('\r\n', '\n')
const hash = createHash('sha256').update(source).digest('hex')

// 分数随编号单调不减，同分再按编号倒序，每类恰好每隔 16 个编号出现一次。
function expected(group) {
  return Array.from({ length: 32 }, (_, rank) => {
    const id = 11984 + group - 16 * rank
    return { id, title: '春茶' + id, cents: 500 + (13 * id) % 1000 }
  })
}

async function measure(stage, count) {
  const begin = performance.now()
  const db = new DatabaseSync(':memory:')
  const server = http.createServer()
  const agent = new http.Agent({ keepAlive: true, maxSockets: concurrency })
  try {
    db.exec('CREATE TABLE product(id INTEGER PRIMARY KEY, category, score, title, cents, details)')
    db.prepare(`WITH RECURSIVE seq(i) AS (
      SELECT 0 UNION ALL SELECT i + 1 FROM seq WHERE i < 11999
    ) INSERT INTO product SELECT i, i % 16, i / 64, '春茶' || i, 500 + (13 * i) % 1000, ?
      FROM seq`).run('产地与冲泡说明，避光干燥保存。'.repeat(12))
    if (stage !== 'A') db.exec('CREATE INDEX listing ON product(category, score DESC, id DESC)')
    const slim = stage === 'C' || stage === 'D'
    const sql = `SELECT ${slim ? 'id,title,cents' : '*'} FROM product
      WHERE category = ? ORDER BY score DESC, id DESC LIMIT 32`
    const plan = db.prepare('EXPLAIN QUERY PLAN ' + sql).all(0)
    assert.equal(plan.some(r => r.detail.includes('USING INDEX listing')), stage !== 'A')
    const query = db.prepare(sql)
    let calls = 0, bytes = 0, hits = 0
    const cache = new Map()
    server.on('request', (req, res) => {
      const match = /^\/catalog\?group=([0-9]|1[0-5])$/.exec(req.url)
      if (req.method !== 'GET' || !match) return res.writeHead(400).end()
      const group = Number(match[1])
      let body = cache.get(group)
      if (body) hits++
      else {
        calls++
        body = Buffer.from(JSON.stringify(query.all(group)))
        // 只读快照，仅接受 0–15。每阶段从空缓存开始，首查成本计入耗时。
        if (stage === 'D' && cache.size < 16) cache.set(group, body)
      }
      res.writeHead(200, { 'Content-Type': 'application/json', 'Content-Length': body.length })
      res.end(body)
    })
    server.listen(0, '127.0.0.1')
    await once(server, 'listening')
    const base = 'http://127.0.0.1:' + server.address().port + '/catalog?group='
    async function get(group) {
      const options = { agent, signal: AbortSignal.timeout(5000) }
      const res = await new Promise((resolve, reject) => {
        http.get(base + group, options, resolve).once('error', reject)
      })
      const chunks = []
      for await (const chunk of res) chunks.push(chunk)
      const body = Buffer.concat(chunks)
      assert.equal(res.statusCode, 200)
      assert.equal(body.length, Number(res.headers['content-length']))
      bytes += body.length
      const rows = JSON.parse(body.toString('utf8'))
      return slim ? rows : rows.map(({ id, title, cents }) => ({ id, title, cents }))
    }
    const cards = new Array(count), ns = new Array(count)
    let next = 0
    async function client() {
      while (next < count) {
        const i = next++
        const t = process.hrtime.bigint()
        cards[i] = await get(i % 16)
        ns[i] = Number(process.hrtime.bigint() - t)
      }
    }
    const t0 = performance.now()
    const states = await Promise.allSettled(Array.from({ length: concurrency }, client))
    const ms = performance.now() - t0
    for (const s of states) if (s.status === 'rejected') throw s.reason
    for (let i = 0; i < count; i++) assert.deepStrictEqual(cards[i], expected(i % 16))
    assert.equal(calls, stage === 'D' ? 16 : count)
    assert.equal(calls + hits, count)
    const stats = { '响应体总字节': bytes, 'SQL 次数': calls,
      '缓存命中数': hits, '缓存条目数': cache.size }
    return { stage, setupMs: t0 - begin, ms, ns, stats }
  } finally {
    agent.destroy()
    if (server.listening) {
      const closed = once(server, 'close')
      server.close()
      server.closeAllConnections()
      await closed
    }
    db.close()
  }
}

for (const stage of 'ABCD') await measure(stage, warmup)
const rounds = []
for (const order of ['ABCD', 'BCDA', 'CDAB', 'DABC']) {
  const row = []
  for (const stage of order) row.push(await measure(stage, n))
  rounds.push(row)
  console.log(...row.map(r => r.stage + ' ' + r.ms.toFixed(1) + ' ms'))
}
const report = { start, end: new Date().toISOString(), node: process.version,
  hash, n, concurrency, warmup, rounds }
for (const stage of 'ABCD') {
  const runs = rounds.flat().filter(item => item.stage === stage)
  const ns = runs.flatMap(r => r.ns).sort((a, b) => a - b)
  const p95 = ns[Math.ceil(ns.length * 0.95) - 1] / 1e6
  const rate = ns.length * 1000 / runs.reduce((sum, r) => sum + r.ms, 0)
  console.log(stage, 'P95', p95.toFixed(4), 'ms', rate.toFixed(1), '次/秒')
}
const out = 'catalog-' + Date.now() + '.json'
writeFileSync(out, JSON.stringify(report) + '\n', { flag: 'wx' })
console.log('四个版本逐条核对通过，原始记录已保存到', out)
