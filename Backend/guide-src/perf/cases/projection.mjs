import http from 'node:http'
import { once } from 'node:events'

// 只服务于实验客户端，双方约定一种编码或直接传输。
async function loopback(handler, { keepAlive = true, codec } = {}) {
  let calls = 0, bytes = 0, connections = 0, active = 0, peak = 0
  const server = http.createServer(async (req, res) => {
    calls++
    peak = Math.max(peak, ++active)
    try {
      const json = JSON.stringify(await handler(req.url))
      const useCodec = codec && req.headers['accept-encoding'] === codec.name
      const body = useCodec ? await codec.encode(json) : Buffer.from(json)
      res.setHeader('Content-Type', 'application/json')
      res.setHeader('Content-Length', body.length)
      res.setHeader('Vary', 'Accept-Encoding')
      if (useCodec) res.setHeader('Content-Encoding', codec.name)
      res.end(body)
    } catch (error) {
      res.destroy(error)
    } finally {
      active--
    }
  })
  server.on('connection', () => connections++)
  server.listen(0, '127.0.0.1')
  await once(server, 'listening')
  const port = server.address().port
  const agent = new http.Agent({ keepAlive, maxSockets: 8 })
  async function get(path) {
    const headers = {
      'Connection': keepAlive ? 'keep-alive' : 'close',
      'Accept-Encoding': codec?.name ?? 'identity'
    }
    const res = await new Promise((resolve, reject) => {
      const options = { host: '127.0.0.1', port, path, agent, headers,
        signal: AbortSignal.timeout(5000) }
      http.get(options, resolve).once('error', reject)
    })
    const chunks = []
    for await (const chunk of res) chunks.push(chunk)
    const body = Buffer.concat(chunks)
    if (!res.complete || res.statusCode !== 200 ||
        body.length !== Number(res.headers['content-length']) ||
        (res.headers['content-encoding'] ?? 'identity') !== headers['Accept-Encoding']) {
      throw new Error('HTTP 响应校验失败')
    }
    bytes += body.length
    const raw = codec ? await codec.decode(body) : body
    return JSON.parse(raw.toString('utf8'))
  }
  function stats() {
    return { 'HTTP 请求数': calls, '新建 TCP 连接数': connections,
      '响应体总字节': bytes, '服务端同时处理峰值': peak }
  }
  async function close() {
    agent.destroy()
    await new Promise((resolve, reject) => {
      server.close(error => error ? reject(error) : resolve())
      server.closeAllConnections()
    })
  }
  return { get, stats, close }
}

export default {
  id: 'projection', n: 400, concurrency: 6,
  async setup(variant) {
    const products = Array.from({ length: 240 }, (_, i) => ({
      sku: 'SKU-' + i, title: '礼盒 ' + i, cents: 3200 + i,
      description: ('编号 ' + i + '，附包装清单与冲泡指南。').repeat(10),
      images: Array.from({ length: 6 }, (_, j) => '/media/' + i + '/' + j)
    }))
    function page(path) {
      const start = (Number(path.split('/').at(-1)) % 6) * 40
      return products.slice(start, start + 40)
    }
    function card({ sku, title, cents }) {
      return { sku, title, cents }
    }
    const before = path => page(path)
    const after = path => page(path).map(card)
    const { get, stats, close } = await loopback(
      variant === 'before' ? before : after)
    async function run(i) {
      const data = await get('/cards/' + i)
      return variant === 'before' ? data.map(card) : data
    }
    return { run, stats, close }
  }
}
