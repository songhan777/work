import http from 'node:http'
import http2 from 'node:http2'
import { once } from 'node:events'
import { setTimeout as wait } from 'node:timers/promises'

export default {
  id: 'multiplex', n: 144, concurrency: 8,
  async setup(variant) {
    const h2 = variant === 'after'
    let requests = 0, connections = 0, active = 0, peak = 0, bytes = 0
    async function serve(req, res) {
      requests++
      peak = Math.max(peak, ++active)
      try {
        const sku = Number(req.url.split('/').at(-1))
        await wait(4) // 用相同的定时器模拟每次查询库存的等待
        const body = Buffer.from(JSON.stringify({ sku, stock: sku % 31 }))
        res.writeHead(200, { 'content-type': 'application/json', 'content-length': body.length })
        res.end(body)
      } catch (error) {
        res.destroy(error)
      } finally {
        active--
      }
    }
    const server = h2 ? http2.createServer(serve) : http.createServer(serve)
    const sockets = new Set()
    server.on('connection', socket => {
      connections++
      sockets.add(socket)
      socket.once('close', () => sockets.delete(socket))
    })
    server.listen(0, '127.0.0.1')
    await once(server, 'listening')
    const origin = 'http://127.0.0.1:' + server.address().port
    const agent = h2 ? null : new http.Agent({ keepAlive: true, maxSockets: 1 })
    let session, sessionError
    async function before(path, signal) {
      const request = http.get(origin + path, { agent, signal })
      const [res] = await once(request, 'response')
      if (res.httpVersion !== '1.1') throw Error('协议不符')
      return { stream: res, status: res.statusCode, headers: res.headers }
    }
    async function after(path, signal) {
      // 首个请求才建立 h2c 会话，后续请求在这条连接上各开一个流。
      if (!session) {
        session = http2.connect(origin)
        session.on('error', error => { sessionError = error })
      }
      if (sessionError) throw sessionError
      const stream = session.request({ ':method': 'GET', ':path': path }, { signal })
      const [headers] = await once(stream, 'response')
      return { stream, status: headers[':status'], headers }
    }
    const send = h2 ? after : before
    async function run(i) {
      const { stream, status, headers } = await send('/stock/' + i, AbortSignal.timeout(5000))
      const chunks = []
      for await (const part of stream) chunks.push(part)
      const body = Buffer.concat(chunks)
      if (status !== 200 || body.length !== Number(headers['content-length'])) throw Error('响应不完整')
      const result = JSON.parse(body.toString('utf8'))
      if (result.sku !== i || result.stock !== i % 31) throw Error('库存响应错配')
      bytes += body.length
      return result
    }
    function stats() {
      if (connections !== 1 || sessionError) throw sessionError ?? Error('应只建立一条 TCP 连接')
      return { 'HTTP 请求数': requests, '新建 TCP 连接数': connections,
        '服务端同时处理峰值': peak, '响应体总字节': bytes }
    }
    async function close() {
      agent?.destroy()
      session?.destroy()
      await new Promise((resolve, reject) => {
        server.close(error => error ? reject(error) : resolve())
        for (const socket of sockets) socket.destroy()
      })
    }
    return { run, stats, close }
  }
}
