import { DatabaseSync } from 'node:sqlite'

export default {
  id: 'prepare', n: 800, concurrency: 1,
  async setup(variant) {
    const db = new DatabaseSync(':memory:')
    db.exec(`CREATE TABLE payments(batch INTEGER, line INTEGER, cents INTEGER NOT NULL,
      PRIMARY KEY(batch, line))`)
    const sql = 'INSERT INTO payments(batch, line, cents) VALUES (?, ?, ?)'
    const receipt = db.prepare(`SELECT COUNT(*) AS paid, SUM(cents) AS totalCents
      FROM payments WHERE batch = ?`)
    let prepares = 0, writes = 0, commits = 0
    function compile() {
      prepares++
      return db.prepare(sql)
    }
    return {
      run(i) {
        db.exec('BEGIN')
        try {
          const shared = variant === 'after' ? compile() : null
          try {
            for (let line = 0; line < 100; line++) {
              const stmt = shared ?? compile()
              try {
                stmt.run(i, line, 100 + (i * 31 + line) % 10000)
                writes++
              } finally {
                if (!shared) stmt.close?.()
              }
            }
          } finally {
            shared?.close?.()
          }
          db.exec('COMMIT')
          commits++
        } catch (err) {
          db.exec('ROLLBACK')
          throw err
        }
        return receipt.get(i)
      },
      close() { db.close() },
      stats() {
        return { 'INSERT 编译次数': prepares, '写入行数': writes, '提交次数': commits }
      }
    }
  }
}
