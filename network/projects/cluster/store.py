"""内网数据服务。单线程依次处理写入，SQLite 文件由容器卷保存。"""
from http.server import BaseHTTPRequestHandler, HTTPServer
import sqlite3


class Store(BaseHTTPRequestHandler):
    def do_POST(self):
        if self.path != "/hit":
            return self.send_error(404)
        with db:
            db.execute("UPDATE stats SET visits = visits + 1 WHERE id = 1")
            n = db.execute("SELECT visits FROM stats WHERE id = 1").fetchone()[0]
        body = str(n).encode()
        self.send_response(200)
        self.send_header("Content-Length", str(len(body)))
        self.end_headers()
        self.wfile.write(body)


if __name__ == "__main__":
    db = sqlite3.connect("/state/counters.db")
    with db:
        db.execute("CREATE TABLE IF NOT EXISTS stats(id INTEGER PRIMARY KEY, visits INTEGER)")
        db.execute("INSERT OR IGNORE INTO stats VALUES(1, 0)")
    HTTPServer(("0.0.0.0", 8001), Store).serve_forever()
