import { DatabaseSync } from 'node:sqlite'

// 用固定的整数序列造数，建表与填充不计入请求耗时。
function fill(db, rows, insert) {
  db.prepare(`WITH RECURSIVE seq(v) AS (
    SELECT 0 UNION ALL SELECT v + 1 FROM seq WHERE v + 1 < ?
  ) ${insert}`).run(rows)
}

export default {
  id: 'batch', n: 1600, concurrency: 1,
  async setup(variant) {
    const db = new DatabaseSync(':memory:')
    db.exec(`CREATE TABLE products(sku INTEGER PRIMARY KEY, cents INTEGER, active INTEGER);
      CREATE TABLE lines(cart INTEGER, pos INTEGER, sku INTEGER, qty INTEGER,
        PRIMARY KEY(cart, pos))`)
    fill(db, 2048, `INSERT INTO products
      SELECT v, 100 + v * 5, v % 11 != 0 FROM seq`)
    // 每车 64 行，同一 SKU 可分多行购买，部分商品已下架。
    fill(db, 200 * 64, `INSERT INTO lines SELECT v / 64, v % 64,
      (v / 64 * 13 + v % 16) % 2048, 1 + v % 3 FROM seq`)
    const lines = db.prepare('SELECT pos, sku, qty FROM lines WHERE cart = ? ORDER BY pos')
    const single = db.prepare('SELECT cents FROM products WHERE active = 1 AND sku = ?')
    const binds = Array(64).fill('?').join(',')
    const many = db.prepare(`SELECT sku, cents FROM products WHERE active = 1 AND sku IN (${binds})`)
    let calls = 0
    return {
      run(i) {
        const items = lines.all(i % 200)
        calls++
        let prices
        if (variant === 'after') {
          const rows = many.all(...items.map(item => item.sku))
          calls++
          prices = new Map(rows.map(product => [product.sku, product.cents]))
        }
        return items.map(({ pos, sku, qty }) => {
          if (!prices) calls++
          const price = prices ? prices.get(sku) : single.get(sku)?.cents
          return { pos, sku, qty, totalCents: price === undefined ? null : price * qty }
        })
      },
      close() { db.close() },
      stats() { return { 'SQL 次数': calls } }
    }
  }
}
