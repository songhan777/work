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
  id: 'index', n: 600, concurrency: 1,
  async setup(variant) {
    const db = ordersDb(36000, 120)
    if (variant === 'after') db.exec(indexSql)
    const sql = `${listSql} ${sortSql} LIMIT 100`
    const plan = db.prepare('EXPLAIN QUERY PLAN ' + sql).all(0)
    const scan = plan.some(row => row.detail.includes('SCAN orders'))
    const sort = plan.some(row => row.detail.includes('TEMP B-TREE'))
    const search = plan.some(row => row.detail.includes('USING INDEX buyer_time'))
    assert.equal(scan && sort, variant === 'before')
    assert.equal(search && !sort, variant === 'after')
    const query = db.prepare(sql)
    let calls = 0
    return {
      run(i) {
        calls++
        return query.all(i % 120)
      },
      close() { db.close() },
      stats() {
        return { 'SQL 次数': calls, '计划含全表扫描': Number(scan),
          '计划含临时排序': Number(sort), '计划用联合索引': Number(search) }
      }
    }
  }
}
