import socket
import sys
import threading


def receive(sock):
    try:
        with sock.makefile("rb") as stream:
            for line in stream:
                print(line.decode("utf-8", errors="replace").rstrip())
    except OSError as error:
        print("读取中断", error)
    print("连接已关闭，按回车退出")


host = sys.argv[1] if len(sys.argv) > 1 else "127.0.0.1"
name = input("昵称：").strip() or "访客"
with socket.create_connection((host, 9123), timeout=4) as sock:
    sock.settimeout(None)
    reader = threading.Thread(target=receive, args=(sock,), daemon=True)
    reader.start()
    print("已连接。输入消息，空行退出。")
    try:
        for text in sys.stdin:
            if not text.strip() or not reader.is_alive():
                break
            data = f"{name} > {text.strip()}\n".encode("utf-8")
            if len(data) <= 1024:
                sock.sendall(data)
            else:
                print("昵称和消息合计过长")
    except OSError as error:
        print("发送中断", error)
    finally:
        # 半关闭写方向，仍能接收服务端发来的最后几条消息。
        try:
            sock.shutdown(socket.SHUT_WR)
        except OSError:
            pass  # 对端可能已经先行退出。
        reader.join(2)
