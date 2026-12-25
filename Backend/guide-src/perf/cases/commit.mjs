import { DatabaseSync } from 'node:sqlite'
import { mkdtempSync, rmdirSync, unlinkSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import assert from 'node:assert/strict'

export default {
  id: 'commit', n: 100, concurrency: 1,
  async setup(variant) {
    const dir = mkdtempSync(join(tmpdir(), 'receipts-'))
    const path = join(dir, 'import.db')
    const db = new DatabaseSync(path)
    assert.equal(db.prepare('PRAGMA journal_mode=WAL').get().journal_mode, 'wal')
    db.exec('PRAGMA synchronous=FULL; CREATE TABLE receipt(id INTEGER PRIMARY KEY, cents INTEGER)')
    const insert = db.prepare('INSERT INTO receipt VALUES (?, ?)')
    const read = db.prepare('SELECT id, cents FROM receipt WHERE id BETWEEN ? AND ? ORDER BY id')
    let commits = 0
    function before(base) {
      for (let i = base; i < base + 12; i++) {
        insert.run(i, 200 + i * 3)
        commits++
      }
    }
    function after(base) {
      db.exec('BEGIN IMMEDIATE')
      try {
        for (let i = base; i < base + 12; i++) insert.run(i, 200 + i * 3)
        db.exec('COMMIT')
        commits++
      } catch (err) {
        if (db.isTransaction) db.exec('ROLLBACK')
        throw err
      }
    }
    const write = variant === 'before' ? before : after
    return {
      run(i) {
        const base = 12 * i
        write(base)
        const rows = read.all(base, base + 11)
        assert.equal(rows.length, 12)
        return rows
      },
      stats: () => ({ '已提交写事务': commits, '累计插入行': db.prepare('SELECT count(*) n FROM receipt').get().n }),
      close() { db.close(); unlinkSync(path); rmdirSync(dir) }
    }
  }
}
