"""教学聊天室，只发送练习消息。默认仅在本机接受连接。"""
import socketserver
import sys
import threading

peers = set()
lock = threading.Lock()


class ChatServer(socketserver.ThreadingTCPServer):
    # 主线程退出时不等待每个空闲连接的 120 秒读取超时。
    daemon_threads = True
    allow_reuse_address = sys.platform != "win32"


class Chat(socketserver.StreamRequestHandler):
    def handle(self):
        sock = self.request
        sock.settimeout(120)
        with lock:
            peers.add(sock)
        print("已连接", self.client_address, flush=True)
        try:
            while True:
                # TCP 只传字节。本例约定换行分隔，含换行每条最多 1024 字节。
                line = self.rfile.readline(1025)
                if not line.endswith(b"\n") or len(line) > 1024:
                    break
                # 在小型课堂实验里串行写入，避免两段消息交错。
                with lock:
                    for peer in list(peers):
                        try:
                            peer.sendall(line)
                        except OSError:
                            peers.discard(peer)
        except OSError:
            pass
        finally:
            with lock:
                peers.discard(sock)
            print("已断开", self.client_address, flush=True)


if __name__ == "__main__":
    host = sys.argv[1] if len(sys.argv) > 1 else "127.0.0.1"
    with ChatServer((host, 9123), Chat) as server:
        print("TCP", server.server_address, flush=True)
        try:
            server.serve_forever()
        except KeyboardInterrupt:
            print("聊天室已停止")
