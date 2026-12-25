import { mkdtemp, writeFile, readFile, unlink, rmdir } from 'node:fs/promises'
import { join } from 'node:path'
import { tmpdir } from 'node:os'

export default {
  id: 'coalesce', n: 200, concurrency: 1,
  async setup(variant) {
    const dir = await mkdtemp(join(tmpdir(), 'catalog-'))
    const path = join(dir, 'public.json')
    const rows = Array.from({ length: 600 }, (_, id) => ({ id, sku: 'TEA-' + id }))
    await writeFile(path, JSON.stringify(rows))
    const pending = new Map()
    let reads = 0
    async function before(id) {
      reads++
      const list = JSON.parse(await readFile(path, 'utf8'))
      return Object.freeze(list[id])
    }
    function after(id) {
      if (!pending.has(id)) {
        const task = before(id).finally(() => pending.delete(id))
        pending.set(id, task)
      }
      return pending.get(id)
    }
    const load = variant === 'before' ? before : after
    return {
      run(i) {
        // 一批 12 位顾客，同时查看 3 种商品，按顾客顺序返回。
        return Promise.all(Array.from({ length: 12 }, (_, j) => load((3 * i + j % 3) % 600)))
      },
      stats: () => ({ '文件读取次数': reads, '仍在等待的键': pending.size }),
      async close() { await unlink(path); await rmdir(dir) }
    }
  }
}
