"""两个终端分别运行 server 和 client 模式。"""
import socket
import sys
from time import monotonic

TARGET = ("127.0.0.1", 9124)


def serve(sock):
    # 定期回到 Python，Windows 终端也能在空闲时用 Ctrl+C 停止。
    sock.settimeout(0.5)
    while True:
        try:
            message, sender = sock.recvfrom(65535)
            print(sender, message, flush=True)
            if len(message) <= 1024:
                sock.sendto(b"ACK " + message, sender)
        except (TimeoutError, ConnectionResetError):
            continue


def exchange(sock, target, index, timeout=2):
    message = f"sample {index}".encode()
    sock.sendto(message, target)
    # 整个等待过程共用一个截止时间，迟到的 ACK 不会重置计时器。
    deadline = monotonic() + timeout
    while True:
        remaining = deadline - monotonic()
        if remaining <= 0:
            raise TimeoutError
        sock.settimeout(remaining)
        reply, sender = sock.recvfrom(65535)
        if sender == target and reply == b"ACK " + message:
            return reply.decode()
        print("忽略来自其他端点或序号不匹配的回复", sender)


def main():
    with socket.socket(socket.AF_INET, socket.SOCK_DGRAM) as sock:
        if sys.argv[1:] == ["server"]:
            sock.bind(TARGET)
            print("UDP", TARGET, flush=True)
            serve(sock)
        elif sys.argv[1:] == ["client"]:
            for i in range(3):
                try:
                    print(TARGET, exchange(sock, TARGET, i))
                except TimeoutError:
                    print("未在两秒内收到匹配的回复", i)
                except (ConnectionResetError, ConnectionRefusedError):
                    print("本机报告端口不可达，请检查服务端")
        else:
            sys.exit("请输入 server 或 client")


if __name__ == "__main__":
    try:
        main()
    except KeyboardInterrupt:
        print("UDP 示例已停止")
