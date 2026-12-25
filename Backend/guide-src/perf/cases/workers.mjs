import { Worker, isMainThread, parentPort } from 'node:worker_threads'
import { once } from 'node:events'

// 在 128 个库存补货方案中选一项，按 3000 个需求情境累计缺货与积压成本。
function simulate(seed) {
  let cost = Infinity, best = -1
  for (let stock = 0; stock < 128; stock++) {
    let total = 0
    for (let day = 0; day < 3000; day++) {
      const demand = (day * 71 + (day % 17) * seed) % 128
      const delta = stock - demand
      total += delta < 0 ? -3 * delta : delta
    }
    if (total < cost) { cost = total; best = stock }
  }
  return { seed, best, cost }
}
if (!isMainThread) {
  parentPort.on('message', i => parentPort.postMessage(simulate(i)))
  parentPort.postMessage('ready')
}

export default {
  id: 'workers', n: 480, concurrency: 4,
  async setup(variant) {
    const pool = [], idle = []
    const close = () => Promise.all(pool.map(w => w.terminate()))
    if (variant === 'after') {
      try {
        await Promise.all(Array.from({ length: 4 }, async () => {
          const w = new Worker(new URL(import.meta.url))
          pool.push(w)
          await once(w, 'message')
          idle.push(w)
        }))
      } catch (err) { await close(); throw err }
    }
    function before(i) { return simulate(i) }
    async function after(i) {
      const w = idle.pop()
      if (!w) throw new Error('超出实验并发上限')
      const response = once(w, 'message', { signal: AbortSignal.timeout(5000) })
      w.postMessage(i)
      const [result] = await response
      idle.push(w)
      return result
    }
    return { run: variant === 'before' ? before : after,
      stats: () => ({ '工作线程数': pool.length }), close }
  }
}
