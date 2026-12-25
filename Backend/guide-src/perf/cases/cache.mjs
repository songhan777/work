import { performance } from 'node:perf_hooks'

export default {
  id: 'cache', n: 3000, concurrency: 1,
  async setup(variant) {
    // 静态快照。公开商品文案允许复用，库存和结算价不在其中。
    const catalog = Array.from({ length: 128 }, (_, id) =>
      JSON.stringify(Array.from({ length: 90 }, (_, j) =>
        ({ sku: id + '-' + j, text: '茶品详情 ' + j, visible: j % 6 !== 0 }))))
    const lru = new Map()
    let builds = 0, evictions = 0
    function before(id) {
      builds++
      const rows = JSON.parse(catalog[id])
      return JSON.stringify(rows.filter(r => r.visible))
    }
    function after(id) {
      const key = 'public:v1:zh:' + id
      const hit = lru.get(key)
      lru.delete(key)
      if (hit && hit.until > performance.now()) {
        lru.set(key, hit) // 更新最近访问顺序，不续期
        return hit.body
      }
      const body = before(id)
      if (lru.size >= 32) {
        lru.delete(lru.keys().next().value)
        evictions++
      }
      lru.set(key, { body, until: performance.now() + 30000 })
      return body
    }
    const get = variant === 'before' ? before : after
    return {
      run(i) { return get(i % 5 ? i % 12 : 12 + (i / 5) % 116) },
      stats: () => ({ '构建次数': builds, '淘汰条目': evictions, '结束条目': lru.size }),
      close() { lru.clear() }
    }
  }
}
