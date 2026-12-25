import { DatabaseSync } from 'node:sqlite'
import assert from 'node:assert/strict'

// 用固定的整数序列造数，建表与填充不计入请求耗时。
function fill(db, rows, insert) {
  db.prepare(`WITH RECURSIVE seq(v) AS (
    SELECT 0 UNION ALL SELECT v + 1 FROM seq WHERE v + 1 < ?
  ) ${insert}`).run(rows)
}

function ordersDb(rows, buyers) {
  const db = new DatabaseSync(':memory:')
  db.exec(`CREATE TABLE orders(
    id INTEGER PRIMARY KEY, buyer INTEGER NOT NULL,
    created_ms INTEGER NOT NULL, cents INTEGER NOT NULL
  )`)
  // 每位买家每毫秒有 13 笔订单，用 id 打破时间相同的并列。
  fill(db, rows, `INSERT INTO orders
    SELECT v + 1, v % ${buyers}, 1767225600000 + v / ${buyers} / 13,
           100 + (v * 17) % 9999 FROM seq`)
  return db
}

const indexSql = 'CREATE INDEX buyer_time ON orders(buyer, created_ms DESC, id DESC)'
const listSql = 'SELECT id, created_ms, cents FROM orders WHERE buyer = ?'
const sortSql = 'ORDER BY created_ms DESC, id DESC'

export default {
  id: 'cursor', n: 400, concurrency: 1,
  async setup(variant) {
    const db = ordersDb(110000, 2)
    db.exec(indexSql)
    const endOfPage = db.prepare(`${listSql} ${sortSql} LIMIT 1 OFFSET ?`)
    // 两组都在计时前记录 8 个上页末行，模拟前一页响应已经提供的游标。
    const starts = Array.from({ length: 8 }, (_, k) => {
      const offset = 50000 + 100 * k
      const buyer = k % 2
      const edge = endOfPage.get(buyer, offset - 1)
      assert.ok(edge)
      return { buyer, offset, edge }
    })
    const byOffset = db.prepare(`${listSql} ${sortSql} LIMIT 100 OFFSET ?`)
    const byCursor = db.prepare(`${listSql} AND (created_ms, id) < (?, ?)
      ${sortSql} LIMIT 100`)
    let calls = 0
    return {
      run(i) {
        const { buyer, offset, edge } = starts[i % starts.length]
        calls++
        return variant === 'before'
          ? byOffset.all(buyer, offset)
          : byCursor.all(buyer, edge.created_ms, edge.id)
      },
      close() { db.close() },
      stats() { return { 'SQL 次数': calls, '预设翻页位置数': starts.length } }
    }
  }
}
