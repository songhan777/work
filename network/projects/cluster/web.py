"""无状态后端。由 Compose 提供实例名和服务名解析。"""
from http.client import HTTPConnection, HTTPException
from http.server import BaseHTTPRequestHandler, ThreadingHTTPServer
import json
import os


class Web(BaseHTTPRequestHandler):
    def do_GET(self):
        if self.path != "/api":
            return self.send_error(404)
        store = HTTPConnection("store", 8001, timeout=3)
        try:
            store.request("POST", "/hit", body=b"")
            response = store.getresponse()
            if response.status != 200:
                return self.send_error(502)
            count = int(response.read())
        except (OSError, HTTPException, ValueError):
            return self.send_error(503, "Store unavailable")
        finally:
            store.close()
        data = {"worker": os.environ["INSTANCE"], "visits": count}
        body = json.dumps(data).encode()
        self.send_response(200)
        self.send_header("Content-Type", "application/json")
        self.send_header("Content-Length", str(len(body)))
        self.send_header("Cache-Control", "no-store")
        self.end_headers()
        self.wfile.write(body)


if __name__ == "__main__":
    ThreadingHTTPServer(("0.0.0.0", 8000), Web).serve_forever()
