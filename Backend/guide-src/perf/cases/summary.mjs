import { DatabaseSync } from 'node:sqlite'
import { createServer, get, Agent } from 'node:http'
import { once } from 'node:events'
import assert from 'node:assert/strict'

export default {
  id: 'summary', n: 480, concurrency: 6,
  async setup(variant) {
    const db = new DatabaseSync(':memory:')
    db.exec(`
      CREATE TABLE orders(id INTEGER PRIMARY KEY, shop INTEGER, cents INTEGER);
      CREATE INDEX by_shop ON orders(shop);
      CREATE TABLE totals(shop INTEGER PRIMARY KEY, n INTEGER, cents INTEGER);
    `)
    const insert = db.prepare('INSERT INTO orders VALUES (?, ?, ?)')
    const upsert = db.prepare(`
      INSERT INTO totals VALUES (?, 1, ?)
      ON CONFLICT(shop) DO UPDATE SET n=n+1, cents=cents+excluded.cents
    `)
    // 追加式订单流水。明细主键拒绝重复写入，汇总与明细同一事务。
    function append(id, shop, cents) {
      insert.run(id, shop, cents)
      if (variant === 'after') upsert.run(shop, cents)
    }
    db.exec('BEGIN')
    try {
      for (let i = 0; i < 80000; i++) append(i, i % 80, 100 + i % 7000)
      db.exec('COMMIT')
    } catch (e) { db.exec('ROLLBACK'); db.close(); throw e }
    const before = db.prepare('SELECT count(*) n, sum(cents) cents FROM orders WHERE shop=?')
    const after = db.prepare('SELECT n, cents FROM totals WHERE shop=?')
    const read = variant === 'before' ? before : after
    for (let id = 0; id < 80; id++) assert.deepStrictEqual(read.get(id), before.get(id))

    // 独立的本机实验入口，只接受固定范围的合成门店编号。
    let requests = 0, bytes = 0
    const server = createServer((req, res) => {
      const id = Number(req.url.slice(1))
      if (!Number.isInteger(id) || id < 0 || id >= 80) {
        res.writeHead(400).end()
        return
      }
      const body = JSON.stringify({ shop: id, ...read.get(id) })
      requests++
      bytes += Buffer.byteLength(body)
      res.writeHead(200, { 'Content-Type': 'application/json' }).end(body)
    })
    server.listen(0, '127.0.0.1')
    await once(server, 'listening')
    const port = server.address().port
    const agent = new Agent({ keepAlive: true, maxSockets: 6 })
    async function run(i) {
      const path = '/' + (i * 37 % 80)
      const req = get({ host: '127.0.0.1', port, path, agent, signal: AbortSignal.timeout(5000) })
      const [res] = await once(req, 'response')
      let body = ''
      for await (const chunk of res) body += chunk
      assert.ok(res.complete && res.statusCode === 200)
      return JSON.parse(body)
    }
    async function close() {
      agent.destroy()
      const closed = once(server, 'close')
      server.close()
      await closed
      db.close()
    }
    return { run, close, stats: () => ({ 'HTTP 请求数': requests,
      '响应体总字节': bytes, '建数阶段额外汇总写入': variant === 'after' ? 80000 : 0 }) }
  }
}
