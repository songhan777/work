import { mkdtemp, writeFile, readFile, unlink, rmdir } from 'node:fs/promises'
import { createReadStream } from 'node:fs'
import { createHash } from 'node:crypto'
import { join } from 'node:path'
import { tmpdir } from 'node:os'

export default {
  id: 'stream', n: 100, concurrency: 1,
  async setup(variant) {
    const dir = await mkdtemp(join(tmpdir(), 'export-'))
    const path = join(dir, 'orders.csv')
    await writeFile(path, 'TEA-001,2026-01-01,2,5000\n'.repeat(80000))
    let max = 0, bytes = 0
    function add(hash, chunk) {
      max = Math.max(max, chunk.length)
      bytes += chunk.length
      hash.update(chunk)
    }
    async function before() {
      const hash = createHash('sha256')
      add(hash, await readFile(path))
      return hash.digest('hex')
    }
    async function after() {
      const hash = createHash('sha256')
      const input = createReadStream(path, { highWaterMark: 128 * 1024 })
      for await (const chunk of input) add(hash, chunk)
      return hash.digest('hex')
    }
    return {
      run: variant === 'before' ? before : after,
      stats: () => ({ '最大单块字节': max, '累计读取字节': bytes }),
      async close() { await unlink(path); await rmdir(dir) }
    }
  }
}
