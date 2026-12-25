import { gzipSync } from 'node:zlib'

export default {
  id: 'compress', n: 320, concurrency: 1,
  async setup(variant) {
    // 本例只测静态资源的 gzip 变体。文件路径同时区分内容版本和语言。
    const assets = new Map()
    for (const version of [1, 2]) {
      for (const locale of ['zh', 'en']) {
        const items = Array.from({ length: 2400 }, (_, sku) => ({
          sku, title: (locale === 'zh' ? '茶具 ' : 'Tea set ') + sku,
          collection: (sku * 43 + version) % 71, image: '/v' + version + '/' + sku + '.webp'
        }))
        const path = '/v' + version + '/' + locale + '/catalog.json'
        assets.set(path, Buffer.from(JSON.stringify({ version, locale, items })))
      }
    }
    const paths = [...assets.keys()]
    const encode = source => gzipSync(source, { level: 6 })
    const compressed = new Map()
    let stored = 0, dynamic = 0, bytes = 0
    if (variant === 'after') {
      for (const [path, source] of assets) {
        const body = encode(source)
        compressed.set(path, body)
        stored += body.length
      }
    }
    function run(i) {
      const path = paths[i % paths.length]
      let body
      if (variant === 'before') {
        body = encode(assets.get(path))
        dynamic++
      } else {
        body = compressed.get(path)
      }
      bytes += body.length
      // 两版都交付独立的字节副本，调用方改写返回值不会污染缓存。
      return Buffer.from(body)
    }
    function stats() {
      return { '准备阶段压缩次数': compressed.size, '计时阶段压缩次数': dynamic,
        '预压缩文件总字节': stored, '交付压缩总字节': bytes }
    }
    return { run, stats, close() {} }
  }
}
