"""离线比较两个 IPv4 接口。示例地址可替换为自有设备的实际配置。"""
import ipaddress
import sys

values = sys.argv[1:] or ["192.168.20.10/24", "192.168.20.30/24"]
if len(values) != 2:
    sys.exit("请输入两组 地址/前缀")
try:
    a, b = map(ipaddress.IPv4Interface, values)
except ValueError as error:
    sys.exit(str(error))
for dev, other in ((a, b), (b, a)):
    print(dev.ip, "网络", dev.network, "掩码", dev.netmask)
    print("按直连前缀判断", other.ip in dev.network)

if a.ip == b.ip:
    print("两台设备地址重复，请检查配置")
elif a.network != b.network:
    print("两端网络或前缀长度不同，请对照实际路由表")
else:
    print("前缀一致。仍要检查二层隔离和防火墙。")
