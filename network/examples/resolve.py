"""经操作系统解析器查询。默认使用本机名称，指定公网域名时需联网。"""
import socket
import sys

host = sys.argv[1] if len(sys.argv) > 1 else "localhost"
try:
    records = socket.getaddrinfo(host, 443, type=socket.SOCK_STREAM)
except socket.gaierror as error:
    sys.exit(f"解析失败 {error}")

seen = set()
for family, _, _, _, address in records:
    ip = address[0]
    if ip not in seen:
        print("IPv6" if family == socket.AF_INET6 else "IPv4", ip)
        seen.add(ip)
