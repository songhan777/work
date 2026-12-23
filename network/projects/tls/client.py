import ssl
import sys
from http.client import HTTPSConnection
from pathlib import Path

# 默认只在当前连接信任实验用证书。公网选项使用系统信任链。
if sys.argv[1:] == ["public"]:
    host, port, path = "www.example.com", 443, "/"
    context = ssl.create_default_context()
else:
    host, port, path = "localhost", 9443, "/api"
    cert = Path(__file__).resolve().with_name("local-cert.pem")
    context = ssl.create_default_context(cafile=str(cert))

connection = HTTPSConnection(host, port, timeout=5, context=context)
try:
    connection.connect()
    print(host, connection.sock.version())
    connection.request("GET", path)
    response = connection.getresponse()
    print(response.status, response.read(120).decode(errors="replace"))
finally:
    connection.close()
