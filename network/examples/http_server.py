"""固定路由，不暴露工作目录。只供本机学习。"""
from http.server import BaseHTTPRequestHandler, ThreadingHTTPServer
from urllib.parse import urlsplit


class Handler(BaseHTTPRequestHandler):
    protocol_version = "HTTP/1.1"

    def do_GET(self):
        path = urlsplit(self.path).path
        if path == "/":
            body = (b'<!doctype html><title>Lab</title>'
                    b'<link rel="stylesheet" href="/style.css">'
                    b'<a href="/api">GET /api</a>')
            kind = "text/html"
        elif path == "/style.css":
            # 固定的静态资源由浏览器单独请求，不会从 URL 拼接磁盘路径。
            body = b"body { margin: 3rem; font: 1.2rem system-ui; } a { color: #245cf5; }"
            kind = "text/css"
        elif path == "/api":
            body = b'{"message":"hello","lesson":3}'
            kind = "application/json"
        else:
            self.send_error(404, "Unknown route")
            return
        self.send_response(200)
        self.send_header("Content-Type", kind + "; charset=utf-8")
        # 以实际发送的字节数标明正文边界，支持连接复用。
        self.send_header("Content-Length", str(len(body)))
        self.end_headers()
        self.wfile.write(body)


if __name__ == "__main__":
    with ThreadingHTTPServer(("127.0.0.1", 9126), Handler) as server:
        print("http://127.0.0.1:9126/", flush=True)
        server.serve_forever()
