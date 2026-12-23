"""以本地证书启动 HTTPS，复用 URL 处理逻辑。"""
import ssl
from http.server import ThreadingHTTPServer
from pathlib import Path
import sys

here = Path(__file__).resolve().parent
sys.path.insert(0, str(here.parents[1] / "examples"))
from http_server import Handler

context = ssl.SSLContext(ssl.PROTOCOL_TLS_SERVER)
context.minimum_version = ssl.TLSVersion.TLSv1_2
context.load_cert_chain(here / "local-cert.pem", here / "local-key.pem")
with ThreadingHTTPServer(("127.0.0.1", 9443), Handler) as server:
    server.socket = context.wrap_socket(server.socket, server_side=True)
    print("https://localhost:9443/api", flush=True)
    server.serve_forever()
