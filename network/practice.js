// 由 tools/practice-build.js 从示例源码与教学数据生成。
window.SAMPLES = [
  {
    "id": "tcp",
    "title": "TCP 多人聊天室",
    "lang": "Python",
    "goal": "让两位用户在同一台电脑的不同终端聊天，观察连接、消息边界和退出过程。",
    "concept": "TCP 提供有序字节流，应用用换行符划分消息。每个连接由一个线程负责接收，线程共享在线用户集合。",
    "env": "Python 3.10+ 标准库。以下命令从项目根目录执行，macOS 或 Linux 可将 python 换成 python3。 需要三个终端。",
    "files": [
      {
        "name": "examples/chat/server.py",
        "code": "\"\"\"教学聊天室，只发送练习消息。默认仅在本机接受连接。\"\"\"\nimport socketserver\nimport sys\nimport threading\n\npeers = set()\nlock = threading.Lock()\n\n\nclass ChatServer(socketserver.ThreadingTCPServer):\n    # 主线程退出时不等待每个空闲连接的 120 秒读取超时。\n    daemon_threads = True\n    allow_reuse_address = sys.platform != \"win32\"\n\n\nclass Chat(socketserver.StreamRequestHandler):\n    def handle(self):\n        sock = self.request\n        sock.settimeout(120)\n        with lock:\n            peers.add(sock)\n        print(\"已连接\", self.client_address, flush=True)\n        try:\n            while True:\n                # TCP 只传字节。本例约定换行分隔，含换行每条最多 1024 字节。\n                line = self.rfile.readline(1025)\n                if not line.endswith(b\"\\n\") or len(line) > 1024:\n                    break\n                # 在小型课堂实验里串行写入，避免两段消息交错。\n                with lock:\n                    for peer in list(peers):\n                        try:\n                            peer.sendall(line)\n                        except OSError:\n                            peers.discard(peer)\n        except OSError:\n            pass\n        finally:\n            with lock:\n                peers.discard(sock)\n            print(\"已断开\", self.client_address, flush=True)\n\n\nif __name__ == \"__main__\":\n    host = sys.argv[1] if len(sys.argv) > 1 else \"127.0.0.1\"\n    with ChatServer((host, 9123), Chat) as server:\n        print(\"TCP\", server.server_address, flush=True)\n        try:\n            server.serve_forever()\n        except KeyboardInterrupt:\n            print(\"聊天室已停止\")"
      },
      {
        "name": "examples/chat/client.py",
        "code": "import socket\nimport sys\nimport threading\n\n\ndef receive(sock):\n    try:\n        with sock.makefile(\"rb\") as stream:\n            for line in stream:\n                print(line.decode(\"utf-8\", errors=\"replace\").rstrip())\n    except OSError as error:\n        print(\"读取中断\", error)\n    print(\"连接已关闭，按回车退出\")\n\n\nhost = sys.argv[1] if len(sys.argv) > 1 else \"127.0.0.1\"\nname = input(\"昵称：\").strip() or \"访客\"\nwith socket.create_connection((host, 9123), timeout=4) as sock:\n    sock.settimeout(None)\n    reader = threading.Thread(target=receive, args=(sock,), daemon=True)\n    reader.start()\n    print(\"已连接。输入消息，空行退出。\")\n    try:\n        for text in sys.stdin:\n            if not text.strip() or not reader.is_alive():\n                break\n            data = f\"{name} > {text.strip()}\\n\".encode(\"utf-8\")\n            if len(data) \u003c= 1024:\n                sock.sendall(data)\n            else:\n                print(\"昵称和消息合计过长\")\n    except OSError as error:\n        print(\"发送中断\", error)\n    finally:\n        # 半关闭写方向，仍能接收服务端发来的最后几条消息。\n        try:\n            sock.shutdown(socket.SHUT_WR)\n        except OSError:\n            pass  # 对端可能已经先行退出。\n        reader.join(2)"
      }
    ],
    "steps": [
      "终端 A 运行 python examples/chat/server.py，等待出现 TCP 监听地址。",
      "终端 B 和 C 分别运行 python examples/chat/client.py，输入两个昵称。",
      "在 B 输入“你好”并回车，观察 B 和 C。再从 C 回复。空行退出，服务端按 Ctrl+C 停止。",
      "可选的局域网练习只在自有隔离实验网进行。服务端和客户端命令末尾均加上服务机的实际私网 IPv4 地址，仅向练习设备开放 TCP 9123。"
    ],
    "output": "两端同时看到“阿青 > 你好”。某一端退出后，其余终端仍能收到消息。",
    "flow": [
      "客户端 B 编码",
      "TCP 9123",
      "服务端按行读取",
      "广播给 B 和 C",
      "客户端解码"
    ],
    "notes": [
      "sendall 会尝试发送全部字节。readline 依据换行符恢复消息，即使一次发送被拆成多段。",
      "锁让小组演示中的写操作依次进行。慢客户端可能阻塞其他人，正式服务应使用独立发送队列。",
      "服务端 120 秒收不到该用户的消息就断开连接。示例没有登录、加密或身份校验，只发送练习内容。"
    ],
    "errors": [
      "连接被拒绝时先查看服务端是否已监听 9123。",
      "消息丢失时检查是否超出 1024 字节上限，中文通常占多个字节。"
    ],
    "exercise": "在两端打印 UTF-8 字节数，比较发送 10 个汉字和 10 个英文字母的结果。"
  },
  {
    "id": "udp",
    "title": "UDP 数据报与超时",
    "lang": "Python",
    "goal": "向本机发出三条独立数据报，分辨应用层确认和传输层保证。",
    "concept": "UDP 保留数据报边界，不保证交付和顺序。本例由应用回复带编号的 ACK。",
    "env": "Python 3.10+ 标准库。以下命令从项目根目录执行，macOS 或 Linux 可将 python 换成 python3。",
    "files": [
      {
        "name": "examples/udp.py",
        "code": "\"\"\"两个终端分别运行 server 和 client 模式。\"\"\"\nimport socket\nimport sys\nfrom time import monotonic\n\nTARGET = (\"127.0.0.1\", 9124)\n\n\ndef serve(sock):\n    # 定期回到 Python，Windows 终端也能在空闲时用 Ctrl+C 停止。\n    sock.settimeout(0.5)\n    while True:\n        try:\n            message, sender = sock.recvfrom(65535)\n            print(sender, message, flush=True)\n            if len(message) \u003c= 1024:\n                sock.sendto(b\"ACK \" + message, sender)\n        except (TimeoutError, ConnectionResetError):\n            continue\n\n\ndef exchange(sock, target, index, timeout=2):\n    message = f\"sample {index}\".encode()\n    sock.sendto(message, target)\n    # 整个等待过程共用一个截止时间，迟到的 ACK 不会重置计时器。\n    deadline = monotonic() + timeout\n    while True:\n        remaining = deadline - monotonic()\n        if remaining \u003c= 0:\n            raise TimeoutError\n        sock.settimeout(remaining)\n        reply, sender = sock.recvfrom(65535)\n        if sender == target and reply == b\"ACK \" + message:\n            return reply.decode()\n        print(\"忽略来自其他端点或序号不匹配的回复\", sender)\n\n\ndef main():\n    with socket.socket(socket.AF_INET, socket.SOCK_DGRAM) as sock:\n        if sys.argv[1:] == [\"server\"]:\n            sock.bind(TARGET)\n            print(\"UDP\", TARGET, flush=True)\n            serve(sock)\n        elif sys.argv[1:] == [\"client\"]:\n            for i in range(3):\n                try:\n                    print(TARGET, exchange(sock, TARGET, i))\n                except TimeoutError:\n                    print(\"未在两秒内收到匹配的回复\", i)\n                except (ConnectionResetError, ConnectionRefusedError):\n                    print(\"本机报告端口不可达，请检查服务端\")\n        else:\n            sys.exit(\"请输入 server 或 client\")\n\n\nif __name__ == \"__main__\":\n    try:\n        main()\n    except KeyboardInterrupt:\n        print(\"UDP 示例已停止\")"
      }
    ],
    "steps": [
      "终端 A 运行 python examples/udp.py server。",
      "终端 B 运行 python examples/udp.py client，对照两侧地址和序号。",
      "在 A 按 Ctrl+C，再运行客户端，比较超时和端口不可达两种现象。"
    ],
    "output": "正常时依次看到 ACK sample 0、ACK sample 1、ACK sample 2。停服后结果取决于操作系统反馈。",
    "flow": [
      "sendto 发出编号",
      "UDP 9124",
      "recvfrom 取出一包",
      "回传 ACK",
      "客户端检查序号"
    ],
    "notes": [
      "服务端从 recvfrom 获取源地址与临时端口，sendto 把响应发回这个地址。",
      "每个编号共用两秒等待预算。客户端核对回复地址和含序号的正文，忽略迟到的旧回复。"
    ],
    "errors": [
      "地址已占用时检查是否已经启动过服务端。",
      "未收到回复不一定是请求丢失，回复也可能丢失或延迟。"
    ],
    "exercise": "让服务端跳过编号 1 的回复，观察客户端是否仍能完成编号 2 的交互。"
  },
  {
    "id": "http",
    "title": "用 Python 提供 HTTP 页面和 API",
    "lang": "Python",
    "goal": "让浏览器打开一个 HTML 页面，再单击链接读取旁边的 JSON 接口。",
    "concept": "客户端发送请求方法和路径，处理器选择路由，返回状态行、响应头和响应体。",
    "env": "Python 3.10+ 标准库。以下命令从项目根目录执行，macOS 或 Linux 可将 python 换成 python3。",
    "files": [
      {
        "name": "examples/http_server.py",
        "code": "\"\"\"固定路由，不暴露工作目录。只供本机学习。\"\"\"\nfrom http.server import BaseHTTPRequestHandler, ThreadingHTTPServer\nfrom urllib.parse import urlsplit\n\n\nclass Handler(BaseHTTPRequestHandler):\n    protocol_version = \"HTTP/1.1\"\n\n    def do_GET(self):\n        path = urlsplit(self.path).path\n        if path == \"/\":\n            body = (b'\u003c!doctype html>\u003ctitle>Lab\u003c/title>'\n                    b'\u003clink rel=\"stylesheet\" href=\"/style.css\">'\n                    b'\u003ca href=\"/api\">GET /api\u003c/a>')\n            kind = \"text/html\"\n        elif path == \"/style.css\":\n            # 固定的静态资源由浏览器单独请求，不会从 URL 拼接磁盘路径。\n            body = b\"body { margin: 3rem; font: 1.2rem system-ui; } a { color: #245cf5; }\"\n            kind = \"text/css\"\n        elif path == \"/api\":\n            body = b'{\"message\":\"hello\",\"lesson\":3}'\n            kind = \"application/json\"\n        else:\n            self.send_error(404, \"Unknown route\")\n            return\n        self.send_response(200)\n        self.send_header(\"Content-Type\", kind + \"; charset=utf-8\")\n        # 以实际发送的字节数标明正文边界，支持连接复用。\n        self.send_header(\"Content-Length\", str(len(body)))\n        self.end_headers()\n        self.wfile.write(body)\n\n\nif __name__ == \"__main__\":\n    with ThreadingHTTPServer((\"127.0.0.1\", 9126), Handler) as server:\n        print(\"http://127.0.0.1:9126/\", flush=True)\n        server.serve_forever()"
      }
    ],
    "steps": [
      "在终端 A 运行 python examples/http_server.py，保留此窗口。",
      "浏览器访问 http://127.0.0.1:9126/，单击 GET /api。",
      "在首页打开开发者工具 Network 面板，禁用缓存后刷新。分别检查 HTML 与 /style.css 的请求和响应头。访问 http://127.0.0.1:9126/missing 对比状态码。",
      "完成后在 A 按 Ctrl+C。后面的 Fetch、curl、Nginx 和监控例子也会复用这个服务。"
    ],
    "output": "首页、/style.css 和 /api 都返回 200，类型分别为 HTML、CSS 和 JSON。接口给出 {\"message\":\"hello\",\"lesson\":3}。/missing 返回 404。",
    "flow": [
      "浏览器 GET",
      "匹配路径",
      "准备响应头",
      "写入正文",
      "浏览器按类型展示"
    ],
    "notes": [
      "do_GET 只响应 GET。urlsplit 将查询参数与路径分开。",
      "HTTP/1.1 连接可以复用。Content-Length 给出正文的字节数，便于判断一条响应在哪里结束。",
      "仅开放三个固定路由。Python 内置 HTTP 服务供本机教学使用。"
    ],
    "errors": [
      "打开 /favicon.ico 看到 404 是因为示例没有提供站点图标。",
      "若端口已占用，停止你之前启动的同一演示，或同步调整相关程序中的 9126。"
    ],
    "exercise": "增加 GET /health，返回 {\"ok\":true}，再用 curl 检查 Content-Type 与 Content-Length。"
  },
  {
    "id": "dns",
    "title": "查询域名的 IPv4 与 IPv6 地址",
    "lang": "Python",
    "goal": "观察一次域名解析可能返回的多个地址，理解系统解析与 DNS 报文的区别。",
    "concept": "getaddrinfo 根据给定的主机名、服务端口和套接字类型生成连接候选地址。",
    "env": "Python 3.10+ 标准库。以下命令从项目根目录执行，macOS 或 Linux 可将 python 换成 python3。 查询公网域名时需要可用的 DNS 和网络。",
    "files": [
      {
        "name": "examples/resolve.py",
        "code": "\"\"\"经操作系统解析器查询。默认使用本机名称，指定公网域名时需联网。\"\"\"\nimport socket\nimport sys\n\nhost = sys.argv[1] if len(sys.argv) > 1 else \"localhost\"\ntry:\n    records = socket.getaddrinfo(host, 443, type=socket.SOCK_STREAM)\nexcept socket.gaierror as error:\n    sys.exit(f\"解析失败 {error}\")\n\nseen = set()\nfor family, _, _, _, address in records:\n    ip = address[0]\n    if ip not in seen:\n        print(\"IPv6\" if family == socket.AF_INET6 else \"IPv4\", ip)\n        seen.add(ip)"
      }
    ],
    "steps": [
      "运行 python examples/resolve.py，先观察本机名称。",
      "联网时运行 python examples/resolve.py www.example.com。",
      "分别运行 nslookup -type=A www.example.com 和 nslookup -type=AAAA www.example.com，对照地址族。"
    ],
    "output": "localhost 常见结果为 IPv6 ::1 或 IPv4 127.0.0.1。公网答案与返回顺序会随地区、时间和系统配置变化。",
    "flow": [
      "主机名",
      "系统解析器",
      "本地记录或 DNS",
      "地址候选集",
      "分组去重"
    ],
    "notes": [
      "SOCK_STREAM 仅限定候选连接的套接字类型，调用不会主动建立 HTTPS 连接。",
      "本地 hosts、缓存和 DNS 都可能参与系统解析。查询 localhost 往往不会产生 DNS 流量。"
    ],
    "errors": [
      "gaierror 表示名称解析失败。先检查拼写和网络，再核对系统配置。",
      "缺少 IPv6 结果时先确认该名称是否有 AAAA 记录。"
    ],
    "exercise": "保留 family 和 address 元组，观察 IPv4 和 IPv6 地址结构中字段数的差异。"
  },
  {
    "id": "https",
    "title": "建立并验证 HTTPS 连接",
    "lang": "Python",
    "goal": "为本机 HTTP 示例增加 TLS，读取握手协商的版本，并验证证书中的主机名。",
    "concept": "服务端出示证书，客户端验证本次连接的信任关系与主机名。验证通过后才发送 HTTP 请求。",
    "env": "Python 3.10+、OpenSSL 1.1.1+。Windows 建议在 PowerShell 中执行，以下终端初始位置均为项目根目录。",
    "files": [
      {
        "name": "projects/tls/server.py",
        "code": "\"\"\"以本地证书启动 HTTPS，复用 URL 处理逻辑。\"\"\"\nimport ssl\nfrom http.server import ThreadingHTTPServer\nfrom pathlib import Path\nimport sys\n\nhere = Path(__file__).resolve().parent\nsys.path.insert(0, str(here.parents[1] / \"examples\"))\nfrom http_server import Handler\n\ncontext = ssl.SSLContext(ssl.PROTOCOL_TLS_SERVER)\ncontext.minimum_version = ssl.TLSVersion.TLSv1_2\ncontext.load_cert_chain(here / \"local-cert.pem\", here / \"local-key.pem\")\nwith ThreadingHTTPServer((\"127.0.0.1\", 9443), Handler) as server:\n    server.socket = context.wrap_socket(server.socket, server_side=True)\n    print(\"https://localhost:9443/api\", flush=True)\n    server.serve_forever()"
      },
      {
        "name": "projects/tls/client.py",
        "code": "import ssl\nimport sys\nfrom http.client import HTTPSConnection\nfrom pathlib import Path\n\n# 默认只在当前连接信任实验用证书。公网选项使用系统信任链。\nif sys.argv[1:] == [\"public\"]:\n    host, port, path = \"www.example.com\", 443, \"/\"\n    context = ssl.create_default_context()\nelse:\n    host, port, path = \"localhost\", 9443, \"/api\"\n    cert = Path(__file__).resolve().with_name(\"local-cert.pem\")\n    context = ssl.create_default_context(cafile=str(cert))\n\nconnection = HTTPSConnection(host, port, timeout=5, context=context)\ntry:\n    connection.connect()\n    print(host, connection.sock.version())\n    connection.request(\"GET\", path)\n    response = connection.getresponse()\n    print(response.status, response.read(120).decode(errors=\"replace\"))\nfinally:\n    connection.close()"
      },
      {
        "name": "examples/http_server.py",
        "code": "\"\"\"固定路由，不暴露工作目录。只供本机学习。\"\"\"\nfrom http.server import BaseHTTPRequestHandler, ThreadingHTTPServer\nfrom urllib.parse import urlsplit\n\n\nclass Handler(BaseHTTPRequestHandler):\n    protocol_version = \"HTTP/1.1\"\n\n    def do_GET(self):\n        path = urlsplit(self.path).path\n        if path == \"/\":\n            body = (b'\u003c!doctype html>\u003ctitle>Lab\u003c/title>'\n                    b'\u003clink rel=\"stylesheet\" href=\"/style.css\">'\n                    b'\u003ca href=\"/api\">GET /api\u003c/a>')\n            kind = \"text/html\"\n        elif path == \"/style.css\":\n            # 固定的静态资源由浏览器单独请求，不会从 URL 拼接磁盘路径。\n            body = b\"body { margin: 3rem; font: 1.2rem system-ui; } a { color: #245cf5; }\"\n            kind = \"text/css\"\n        elif path == \"/api\":\n            body = b'{\"message\":\"hello\",\"lesson\":3}'\n            kind = \"application/json\"\n        else:\n            self.send_error(404, \"Unknown route\")\n            return\n        self.send_response(200)\n        self.send_header(\"Content-Type\", kind + \"; charset=utf-8\")\n        # 以实际发送的字节数标明正文边界，支持连接复用。\n        self.send_header(\"Content-Length\", str(len(body)))\n        self.end_headers()\n        self.wfile.write(body)\n\n\nif __name__ == \"__main__\":\n    with ThreadingHTTPServer((\"127.0.0.1\", 9126), Handler) as server:\n        print(\"http://127.0.0.1:9126/\", flush=True)\n        server.serve_forever()"
      }
    ],
    "steps": [
      "在独立终端运行 cd projects/tls。没有实验密钥时执行下条命令，避免覆盖已有文件。私钥仅保存在本机，不提交仓库。",
      "openssl req -x509 -newkey rsa:2048 -nodes -days 2 -subj \"/CN=localhost\" -addext \"subjectAltName=DNS:localhost\" -addext \"extendedKeyUsage=serverAuth\" -addext \"basicConstraints=critical,CA:FALSE\" -keyout local-key.pem -out local-cert.pem",
      "仍在 projects/tls 中运行 python server.py。",
      "另开终端，从项目根目录运行 python projects/tls/client.py。完成后在服务端按 Ctrl+C。",
      "可选联网练习可单独执行 python projects/tls/client.py public，它使用系统信任链请求 www.example.com，不需要本地证书。"
    ],
    "output": "本机输出类似 localhost TLSv1.3，随后出现 200 和 JSON。版本由双方共同协商。",
    "flow": [
      "客户端连接 localhost",
      "TLS 握手",
      "验证证书和主机名",
      "GET /api",
      "解密响应"
    ],
    "notes": [
      "临时自签名证书只用于本机。客户端将它显式传给当前 SSLContext，无需安装到系统根证书库。",
      "服务端和客户端必须使用同一份证书。私钥只由服务端加载。实验结束后清理临时密钥和证书。",
      "公网站点应使用针对实际域名签发的可信证书，配置自动续期。"
    ],
    "errors": [
      "CERTIFICATE_VERIFY_FAILED 时核对主机名 localhost、证书有效期和系统时间。不要关闭验证。",
      "端口 9443 一次只启动 Python TLS 服务或 Nginx 中的一个。"
    ],
    "exercise": "在一份客户端副本中把本机主机名改成 127.0.0.1，解释仅含 DNS:localhost 的证书为什么会触发名称校验错误。"
  },
  {
    "id": "hash",
    "title": "对比两段文本的 SHA-256 摘要",
    "lang": "Python",
    "goal": "复现一组稳定的十六进制摘要，找出常见的换行差异。",
    "concept": "哈希函数将输入字节映射为固定长度的摘要。校验文件时需要从可信来源取得对照值。",
    "env": "Python 3.10+ 标准库。以下命令从项目根目录执行，macOS 或 Linux 可将 python 换成 python3。",
    "files": [
      {
        "name": "examples/hash.py",
        "code": "import hashlib\n\n# 固定字符编码，确保两端对相同的字节计算摘要。\nfor text in (\"abc\", \"abc\\n\"):\n    raw = text.encode(\"utf-8\")\n    digest = hashlib.sha256(raw).hexdigest()\n    print(repr(text), len(raw), digest)"
      }
    ],
    "steps": [
      "运行 python examples/hash.py。",
      "比较两行输入的字节数和摘要，再运行一次验证可重复性。"
    ],
    "output": "abc 占 3 字节，摘要以 ba7816bf 开头。末尾加换行后占 4 字节，摘要以 edeaaff3 开头。两行均为 64 个十六进制字符。",
    "flow": [
      "文本",
      "UTF-8 编码",
      "字节序列",
      "SHA-256",
      "十六进制显示"
    ],
    "notes": [
      "repr 让换行符可见。hexdigest 将 32 字节摘要显示为 64 个十六进制字符。",
      "普通摘要不能单独证明消息来自谁。密码存储应使用专门的密码哈希方案。"
    ],
    "errors": [
      "跨平台对比不一致时核对编码、换行风格和字节顺序标记。"
    ],
    "exercise": "改为读取自己的一个文本文件，使用二进制模式计算摘要，再与操作系统的文件校验工具对照。"
  },
  {
    "id": "fetch",
    "title": "用 Fetch 区分 404 和网络错误",
    "lang": "JavaScript",
    "goal": "让同一个客户端分别请求正常路径和不存在的路径，学习区分失败原因。",
    "concept": "Fetch API 异步返回 Response。HTTP 状态、传输失败与 JSON 解析失败需要分别判断。",
    "env": "Python 3.10+ 和 Node.js 18+，也可以在支持 AbortSignal.timeout 的现代浏览器中运行。",
    "files": [
      {
        "name": "examples/fetch.js",
        "code": "// 在 Node.js 18+ 或本地 HTTP 示例首页的浏览器控制台中执行。\nasync function load(path) {\n  const response = await fetch(\"http://127.0.0.1:9126\" + path, {\n    signal: AbortSignal.timeout(3000)\n  });\n  // 对于 404 这类 HTTP 错误，fetch 仍会返回一个 Response。\n  if (!response.ok) throw new Error(\"HTTP \" + response.status);\n  const data = await response.json();\n  console.log(response.status, data.message);\n}\n\nasync function run() {\n  for (const path of [\"/api\", \"/missing\"]) {\n    try {\n      await load(path);\n    } catch (error) {\n      console.log(path, error.message);\n    }\n  }\n}\nrun();"
      },
      {
        "name": "examples/http_server.py",
        "code": "\"\"\"固定路由，不暴露工作目录。只供本机学习。\"\"\"\nfrom http.server import BaseHTTPRequestHandler, ThreadingHTTPServer\nfrom urllib.parse import urlsplit\n\n\nclass Handler(BaseHTTPRequestHandler):\n    protocol_version = \"HTTP/1.1\"\n\n    def do_GET(self):\n        path = urlsplit(self.path).path\n        if path == \"/\":\n            body = (b'\u003c!doctype html>\u003ctitle>Lab\u003c/title>'\n                    b'\u003clink rel=\"stylesheet\" href=\"/style.css\">'\n                    b'\u003ca href=\"/api\">GET /api\u003c/a>')\n            kind = \"text/html\"\n        elif path == \"/style.css\":\n            # 固定的静态资源由浏览器单独请求，不会从 URL 拼接磁盘路径。\n            body = b\"body { margin: 3rem; font: 1.2rem system-ui; } a { color: #245cf5; }\"\n            kind = \"text/css\"\n        elif path == \"/api\":\n            body = b'{\"message\":\"hello\",\"lesson\":3}'\n            kind = \"application/json\"\n        else:\n            self.send_error(404, \"Unknown route\")\n            return\n        self.send_response(200)\n        self.send_header(\"Content-Type\", kind + \"; charset=utf-8\")\n        # 以实际发送的字节数标明正文边界，支持连接复用。\n        self.send_header(\"Content-Length\", str(len(body)))\n        self.end_headers()\n        self.wfile.write(body)\n\n\nif __name__ == \"__main__\":\n    with ThreadingHTTPServer((\"127.0.0.1\", 9126), Handler) as server:\n        print(\"http://127.0.0.1:9126/\", flush=True)\n        server.serve_forever()"
      }
    ],
    "steps": [
      "在终端 A 运行 python examples/http_server.py，保留此窗口。",
      "在终端 B 运行 node examples/fetch.js。",
      "浏览器方式可在 http://127.0.0.1:9126/ 的开发者工具控制台执行 fetch.js 的内容。",
      "停止 HTTP 服务，再运行一次，比较网络错误与 HTTP 404。"
    ],
    "output": "服务正常时先输出 200 hello，再输出 /missing HTTP 404。停服时通常会看到 fetch failed 或 Failed to fetch。",
    "flow": [
      "fetch 发起 GET",
      "等待响应头",
      "判断 response.ok",
      "解析 JSON",
      "输出结果"
    ],
    "notes": [
      "response.ok 对 200 到 299 的响应为真。检查状态后再解析 JSON，避免将 404 的 HTML 当成 JSON。",
      "AbortSignal.timeout 将请求的等待时间限制为约三秒。"
    ],
    "errors": [
      "从学习平台或 file 页面直接访问不同源的服务可能被浏览器拦截。请使用指定的 HTTP 示例首页。",
      "若提示 fetch 未定义，请检查 Node.js 版本。"
    ],
    "exercise": "分别记录收到响应头和完成 JSON 解析的时间，说明二者的差值包含哪些操作。"
  },
  {
    "id": "websocket",
    "title": "实时广播与断线重连",
    "lang": "JavaScript",
    "goal": "通过两个浏览器标签页收发消息，并在服务器重启后重新建立连接。",
    "concept": "浏览器先通过 HTTP 取得界面，再建立双向 WebSocket 通道。服务端能主动把新消息推送给所有在线页面。",
    "env": "Python 3.10+、websockets 14–17、现代浏览器。建议在独立虚拟环境安装依赖。",
    "files": [
      {
        "name": "examples/live/chat.js",
        "code": "const statusText = document.querySelector(\"#status\");\nconst send = document.querySelector(\"button\");\nconst input = document.querySelector(\"input\");\nconst log = document.querySelector(\"ol\");\nlet pause = 500;\nlet ws;\n\nfunction connect() {\n  ws = new WebSocket(\"ws://127.0.0.1:9125\");\n  ws.onopen = () => {\n    pause = 500;\n    send.disabled = false;\n    statusText.textContent = \"已连接\";\n  };\n  ws.onmessage = event => {\n    const line = document.createElement(\"li\");\n    line.textContent = event.data;\n    log.append(line);\n    if (log.childElementCount > 30) log.firstElementChild.remove();\n  };\n  ws.onclose = () => {\n    send.disabled = true;\n    statusText.textContent = \"连接断开，正在重试…\";\n    setTimeout(connect, pause);\n    pause = Math.min(pause * 2, 8000);\n  };\n}\ndocument.querySelector(\"form\").onsubmit = event => {\n  event.preventDefault();\n  if (ws.readyState === WebSocket.OPEN && input.value.trim()) {\n    ws.send(input.value.trim());\n    input.value = \"\";\n  }\n};\nconnect();"
      },
      {
        "name": "examples/live/index.html",
        "code": "\u003c!doctype html>\n\u003chtml lang=\"zh-CN\">\n\u003cmeta charset=\"utf-8\">\n\u003cmeta name=\"viewport\" content=\"width=device-width, initial-scale=1\">\n\u003ctitle>本机聊天室\u003c/title>\n\u003cstyle>\nbody { max-width: 34rem; margin: 8vh auto; padding: 1rem; font: 1.1rem/1.7 sans-serif; }\nbutton, input { font: inherit; padding: .3rem; }\nli { overflow-wrap: anywhere; }\n\u003c/style>\n\u003ch1>本机聊天室\u003c/h1>\n\u003cp id=\"status\" role=\"status\">正在连接…\u003c/p>\n\u003cform>\n  \u003cinput aria-label=\"消息\" maxlength=\"200\" required placeholder=\"输入练习消息\">\n  \u003cbutton disabled>发送\u003c/button>\n\u003c/form>\n\u003col aria-live=\"polite\">\u003c/ol>\n\u003cscript src=\"chat.js\">\u003c/script>\n\u003c/html>"
      },
      {
        "name": "examples/live/server.py",
        "code": "import asyncio\nfrom websockets.asyncio.server import serve, broadcast\nfrom websockets.exceptions import ConnectionClosed\n\nclients = set()\n\n\nasync def chat(ws):\n    clients.add(ws)\n    try:\n        async for message in ws:\n            if isinstance(message, str):\n                broadcast(clients, message)\n    except ConnectionClosed:\n        pass\n    finally:\n        clients.discard(ws)\n\n\nasync def main():\n    async with serve(chat, \"127.0.0.1\", 9125, max_size=2048,\n                     origins=[\"http://127.0.0.1:9081\"]):\n        print(\"ws://127.0.0.1:9125\", flush=True)\n        await asyncio.Future()\n\n\nif __name__ == \"__main__\":\n    asyncio.run(main())"
      }
    ],
    "steps": [
      "在已激活的虚拟环境运行 python -m pip install \"websockets>=14,\u003c18\"。",
      "终端 A 运行 python examples/live/server.py。",
      "终端 B 运行 python -m http.server 9081 --bind 127.0.0.1 --directory examples/live。",
      "打开两个 http://127.0.0.1:9081/ 标签页，在一个页面输入消息。停止并重启 A，观察连接状态。完成后在两个终端按 Ctrl+C。"
    ],
    "output": "两页都显示“已连接”，发送一次后各出现一条相同消息。重启服务器后页面自动恢复，可再次发送。",
    "flow": [
      "HTTP 获取界面",
      "WebSocket 握手",
      "发送文本帧",
      "服务端广播",
      "各标签页追加消息"
    ],
    "notes": [
      "onopen 后才启用发送按钮。onclose 触发间隔逐渐增长的重连，最长等待八秒。",
      "textContent 以纯文本显示收到的数据。服务端限制来源和长度，示例无登录、消息持久化或离线补发。",
      "仅用于本机小组练习。正式部署还需要 wss、访问控制、限流及慢连接处理。"
    ],
    "errors": [
      "服务端限定 Origin 为 http://127.0.0.1:9081。使用 localhost、file URL 或其他端口都会导致握手被拒。",
      "模块导入失败时检查 pip 与启动 server.py 的解释器是否属于同一环境。"
    ],
    "exercise": "增加在线人数提示。分别说明断线后自动重连与离线消息补发需要保存哪些状态。"
  },
  {
    "id": "curl",
    "title": "用 curl 观察响应头和总耗时",
    "lang": "curl",
    "goal": "在不依赖图形界面的情况下记录两个 HTTP 路由的状态码、响应头、正文和耗时。",
    "concept": "同一台服务器可以对不同路径做出不同响应。收到有效的 404 也表明部分网络环节已正常完成。",
    "env": "Python 3.10+ 与 curl。分别提供 POSIX shell 和 PowerShell 版本。",
    "files": [
      {
        "name": "examples/inspect.sh",
        "code": "#!/bin/sh\n# -i 同时展示响应头与正文。-w 在传输结束后显示元数据。\nfor route in api missing\ndo\n  curl -sS -i --max-time 3 --noproxy 127.0.0.1 \\\n    -w '\\nstatus=%{http_code} time=%{time_total}s\\n' \\\n    \"http://127.0.0.1:9126/$route\"\ndone"
      },
      {
        "name": "examples/inspect.ps1",
        "code": "# 显式调用 curl.exe，兼容将 curl 解析为其他命令的 Windows PowerShell。\nforeach ($route in 'api', 'missing') {\n    curl.exe -sS -i --max-time 3 --noproxy 127.0.0.1 -w '\\nstatus=%{http_code} time=%{time_total}s\\n' \"http://127.0.0.1:9126/$route\"\n}"
      },
      {
        "name": "examples/http_server.py",
        "code": "\"\"\"固定路由，不暴露工作目录。只供本机学习。\"\"\"\nfrom http.server import BaseHTTPRequestHandler, ThreadingHTTPServer\nfrom urllib.parse import urlsplit\n\n\nclass Handler(BaseHTTPRequestHandler):\n    protocol_version = \"HTTP/1.1\"\n\n    def do_GET(self):\n        path = urlsplit(self.path).path\n        if path == \"/\":\n            body = (b'\u003c!doctype html>\u003ctitle>Lab\u003c/title>'\n                    b'\u003clink rel=\"stylesheet\" href=\"/style.css\">'\n                    b'\u003ca href=\"/api\">GET /api\u003c/a>')\n            kind = \"text/html\"\n        elif path == \"/style.css\":\n            # 固定的静态资源由浏览器单独请求，不会从 URL 拼接磁盘路径。\n            body = b\"body { margin: 3rem; font: 1.2rem system-ui; } a { color: #245cf5; }\"\n            kind = \"text/css\"\n        elif path == \"/api\":\n            body = b'{\"message\":\"hello\",\"lesson\":3}'\n            kind = \"application/json\"\n        else:\n            self.send_error(404, \"Unknown route\")\n            return\n        self.send_response(200)\n        self.send_header(\"Content-Type\", kind + \"; charset=utf-8\")\n        # 以实际发送的字节数标明正文边界，支持连接复用。\n        self.send_header(\"Content-Length\", str(len(body)))\n        self.end_headers()\n        self.wfile.write(body)\n\n\nif __name__ == \"__main__\":\n    with ThreadingHTTPServer((\"127.0.0.1\", 9126), Handler) as server:\n        print(\"http://127.0.0.1:9126/\", flush=True)\n        server.serve_forever()"
      }
    ],
    "steps": [
      "在终端 A 运行 python examples/http_server.py，保留此窗口。",
      "macOS 或 Linux 在终端 B 运行 sh examples/inspect.sh。",
      "Windows 可运行 .\\examples\\inspect.ps1。若本机策略禁止脚本，可在终端执行 curl.exe -i http://127.0.0.1:9126/api，换成 /missing 再试。"
    ],
    "output": "第一组 status=200，第二组 status=404。time 是该次传输的总耗时，单位为秒。",
    "flow": [
      "curl 组装请求",
      "本机端口 9126",
      "匹配路由",
      "打印头与正文",
      "统计耗时"
    ],
    "notes": [
      "-sS 保留错误提示并隐藏进度条。-i 包含响应头，-w 格式化输出统计。",
      "--max-time 限制总时长，--noproxy 使回环请求不经环境代理。"
    ],
    "errors": [
      "curl 错误 7 常表示 TCP 连接未建立，请检查服务和端口。",
      "Windows PowerShell 下显式使用 curl.exe 可避免同名别名。"
    ],
    "exercise": "在 -w 模板里加入 %{time_starttransfer}，比较首字节到达时间与完整传输时间。"
  },
  {
    "id": "nginx",
    "title": "Nginx 终止 TLS 并转发 API",
    "lang": "Nginx",
    "goal": "让 Nginx 负责浏览器侧的 TLS 和转发，把相同路径交给只提供 HTTP 的应用。",
    "concept": "反向代理面对用户提供入口，另外建立一条上游连接。两段连接可以使用不同的协议。",
    "env": "Python 3.10+、带 HTTP SSL 模块的 Nginx、OpenSSL 1.1.1+、curl。确保 Python TLS 演示已停止。",
    "files": [
      {
        "name": "projects/tls/nginx.conf",
        "code": "# 独立实验用配置，以 projects/tls/ 为 Nginx 运行前缀。\nworker_processes 1;\npid logs/lab.pid;\nevents { worker_connections 128; }\nhttp {\n    client_body_temp_path temp/body;\n    proxy_temp_path temp/proxy;\n    fastcgi_temp_path temp/fastcgi;\n    uwsgi_temp_path temp/uwsgi;\n    scgi_temp_path temp/scgi;\n    server {\n        listen 127.0.0.1:9443 ssl;\n        server_name localhost;\n        ssl_certificate local-cert.pem;\n        ssl_certificate_key local-key.pem;\n        ssl_protocols TLSv1.2 TLSv1.3;\n        location / {\n            # 客户端到 Nginx 用 TLS，本机上游使用普通 HTTP。\n            proxy_pass http://127.0.0.1:9126;\n            proxy_set_header Host $host;\n            proxy_set_header X-Forwarded-Proto $scheme;\n            proxy_set_header X-Real-IP $remote_addr;\n            add_header X-Lab-Gateway nginx always;\n        }\n    }\n}"
      },
      {
        "name": "examples/http_server.py",
        "code": "\"\"\"固定路由，不暴露工作目录。只供本机学习。\"\"\"\nfrom http.server import BaseHTTPRequestHandler, ThreadingHTTPServer\nfrom urllib.parse import urlsplit\n\n\nclass Handler(BaseHTTPRequestHandler):\n    protocol_version = \"HTTP/1.1\"\n\n    def do_GET(self):\n        path = urlsplit(self.path).path\n        if path == \"/\":\n            body = (b'\u003c!doctype html>\u003ctitle>Lab\u003c/title>'\n                    b'\u003clink rel=\"stylesheet\" href=\"/style.css\">'\n                    b'\u003ca href=\"/api\">GET /api\u003c/a>')\n            kind = \"text/html\"\n        elif path == \"/style.css\":\n            # 固定的静态资源由浏览器单独请求，不会从 URL 拼接磁盘路径。\n            body = b\"body { margin: 3rem; font: 1.2rem system-ui; } a { color: #245cf5; }\"\n            kind = \"text/css\"\n        elif path == \"/api\":\n            body = b'{\"message\":\"hello\",\"lesson\":3}'\n            kind = \"application/json\"\n        else:\n            self.send_error(404, \"Unknown route\")\n            return\n        self.send_response(200)\n        self.send_header(\"Content-Type\", kind + \"; charset=utf-8\")\n        # 以实际发送的字节数标明正文边界，支持连接复用。\n        self.send_header(\"Content-Length\", str(len(body)))\n        self.end_headers()\n        self.wfile.write(body)\n\n\nif __name__ == \"__main__\":\n    with ThreadingHTTPServer((\"127.0.0.1\", 9126), Handler) as server:\n        print(\"http://127.0.0.1:9126/\", flush=True)\n        server.serve_forever()"
      }
    ],
    "steps": [
      "在终端 A 运行 python examples/http_server.py，保留此窗口。",
      "在独立终端运行 cd projects/tls。没有实验密钥时执行下条命令，避免覆盖已有文件。私钥仅保存在本机，不提交仓库。",
      "openssl req -x509 -newkey rsa:2048 -nodes -days 2 -subj \"/CN=localhost\" -addext \"subjectAltName=DNS:localhost\" -addext \"extendedKeyUsage=serverAuth\" -addext \"basicConstraints=critical,CA:FALSE\" -keyout local-key.pem -out local-cert.pem",
      "在 projects/tls 内创建工作目录。POSIX shell 用 mkdir -p logs temp，PowerShell 用 New-Item -ItemType Directory -Force logs,temp。",
      "设置目录前缀。POSIX shell 用 prefix=\"$PWD/\"，PowerShell 用 $prefix = (Get-Location).Path.Replace([char]92, [char]47) + \"/\"。确认 nginx 在 PATH 中。",
      "运行 nginx -p \"$prefix\" -c nginx.conf -t，通过后启动 nginx -p \"$prefix\" -c nginx.conf。",
      "另开终端进入 projects/tls，运行 curl --noproxy localhost --cacert local-cert.pem -i https://localhost:9443/api。Windows 使用 curl.exe。",
      "完成后回到设置前缀的终端，运行 nginx -p \"$prefix\" -c nginx.conf -s quit，停止 Python 上游服务并清理本地实验密钥。"
    ],
    "output": "响应含 X-Lab-Gateway: nginx 和 JSON 正文。后端终端记录 GET /api。",
    "flow": [
      "连接 9443",
      "客户端验证证书",
      "Nginx 解密请求",
      "HTTP 9126",
      "返回 JSON"
    ],
    "notes": [
      "proxy_pass 未设置新的 URI，练习中的 /api 路径会传给上游。",
      "X-Forwarded-Proto 记录入口协议，后端应只信任来自受控代理的转发头。这里仅演示本机 TLS 终止。"
    ],
    "errors": [
      "502 时用 curl 直连 http://127.0.0.1:9126/api 确认上游运行。",
      "若提示无法加载证书，确认当前目录、-p 前缀、证书有效期和文件权限。"
    ],
    "exercise": "停止上游并保持 Nginx 运行，比较 HTTPS 握手成功但返回 502 与完全无法连接入口时的差异。"
  },
  {
    "id": "docker",
    "title": "Compose 双网络与轮询转发",
    "lang": "Docker",
    "goal": "让两个后端轮流响应，同时读写同一个 SQLite 计数器，确认应用实例和共享状态的边界。",
    "concept": "服务通过 Compose 内部名称互相发现。入口和数据库分属不同网络，只有应用同时加入两个网络。",
    "env": "支持 Linux 容器的 Docker Engine、Compose v2 和 curl。首次拉取镜像需要联网，主机 9082 端口需可用。",
    "files": [
      {
        "name": "projects/cluster/compose.yaml",
        "code": "name: network-practice\nservices:\n  gateway:\n    image: nginx:stable-alpine\n    ports: [\"127.0.0.1:9082:80\"]\n    volumes:\n      - ./gateway.conf:/etc/nginx/conf.d/default.conf:ro\n    networks: [front]\n    depends_on: [web1, web2]\n  web1: &web\n    image: python:3.13-slim\n    command: python -B /lab/web.py\n    environment:\n      INSTANCE: web1\n    volumes:\n      - ./web.py:/lab/web.py:ro\n    networks: [front, back]\n    depends_on: [store]\n  web2:\n    \u003c\u003c: *web\n    environment:\n      INSTANCE: web2\n  store:\n    image: python:3.13-slim\n    command: python -B /lab/store.py\n    volumes:\n      - ./store.py:/lab/store.py:ro\n      - counters:/state\n    networks: [back]\nnetworks:\n  front: {}\n  back:\n    internal: true\nvolumes:\n  counters: {}"
      },
      {
        "name": "projects/cluster/gateway.conf",
        "code": "# 使用同一组上游处理 /api，Nginx 默认轮询。\nupstream lab_workers {\n    # 让多个 Nginx 工作进程共享轮询和上游状态。\n    zone lab_workers 64k;\n    server web1:8000;\n    server web2:8000;\n}\nserver {\n    listen 80;\n    location = /api {\n        proxy_pass http://lab_workers;\n        proxy_connect_timeout 2s;\n        proxy_read_timeout 5s;\n    }\n    location / { return 404; }\n}"
      },
      {
        "name": "projects/cluster/web.py",
        "code": "\"\"\"无状态后端。由 Compose 提供实例名和服务名解析。\"\"\"\nfrom http.client import HTTPConnection, HTTPException\nfrom http.server import BaseHTTPRequestHandler, ThreadingHTTPServer\nimport json\nimport os\n\n\nclass Web(BaseHTTPRequestHandler):\n    def do_GET(self):\n        if self.path != \"/api\":\n            return self.send_error(404)\n        store = HTTPConnection(\"store\", 8001, timeout=3)\n        try:\n            store.request(\"POST\", \"/hit\", body=b\"\")\n            response = store.getresponse()\n            if response.status != 200:\n                return self.send_error(502)\n            count = int(response.read())\n        except (OSError, HTTPException, ValueError):\n            return self.send_error(503, \"Store unavailable\")\n        finally:\n            store.close()\n        data = {\"worker\": os.environ[\"INSTANCE\"], \"visits\": count}\n        body = json.dumps(data).encode()\n        self.send_response(200)\n        self.send_header(\"Content-Type\", \"application/json\")\n        self.send_header(\"Content-Length\", str(len(body)))\n        self.send_header(\"Cache-Control\", \"no-store\")\n        self.end_headers()\n        self.wfile.write(body)\n\n\nif __name__ == \"__main__\":\n    ThreadingHTTPServer((\"0.0.0.0\", 8000), Web).serve_forever()"
      },
      {
        "name": "projects/cluster/store.py",
        "code": "\"\"\"内网数据服务。单线程依次处理写入，SQLite 文件由容器卷保存。\"\"\"\nfrom http.server import BaseHTTPRequestHandler, HTTPServer\nimport sqlite3\n\n\nclass Store(BaseHTTPRequestHandler):\n    def do_POST(self):\n        if self.path != \"/hit\":\n            return self.send_error(404)\n        with db:\n            db.execute(\"UPDATE stats SET visits = visits + 1 WHERE id = 1\")\n            n = db.execute(\"SELECT visits FROM stats WHERE id = 1\").fetchone()[0]\n        body = str(n).encode()\n        self.send_response(200)\n        self.send_header(\"Content-Length\", str(len(body)))\n        self.end_headers()\n        self.wfile.write(body)\n\n\nif __name__ == \"__main__\":\n    db = sqlite3.connect(\"/state/counters.db\")\n    with db:\n        db.execute(\"CREATE TABLE IF NOT EXISTS stats(id INTEGER PRIMARY KEY, visits INTEGER)\")\n        db.execute(\"INSERT OR IGNORE INTO stats VALUES(1, 0)\")\n    HTTPServer((\"0.0.0.0\", 8001), Store).serve_forever()"
      }
    ],
    "steps": [
      "进入 cd projects/cluster，运行 docker compose config 检查展开后的配置。",
      "运行 docker compose up -d，等容器启动后运行 docker compose ps。",
      "重复四次 curl http://127.0.0.1:9082/api，Windows 用 curl.exe。观察 worker 和 visits。",
      "查看 docker compose logs --tail=10 gateway web1 web2 store。",
      "执行 docker compose down 停止并移除本练习容器，保留命名卷及数据。"
    ],
    "output": "正常时可观察到 web1 和 web2，visits 随后端记录的访问次数增加。重新启动后命名卷保留上次计数。",
    "flow": [
      "127.0.0.1:9082",
      "Nginx 轮询",
      "web1 或 web2",
      "store:8001",
      "SQLite 命名卷"
    ],
    "notes": [
      "只有 gateway 对主机回环地址映射端口。容器间通信使用服务名和容器内端口。",
      "网关通过 zone 共享轮询状态。两个应用复用同一配置并覆盖 INSTANCE。store 串行处理内部 POST，在一次事务中更新和读取计数。",
      "访问计数用于观察状态共享。重试、并发和缓存都可能影响计数，它无法保证每位用户只计一次。"
    ],
    "errors": [
      "启动时短暂的 502 或 503 可能是依赖刚启动但未就绪，检查 docker compose logs 后重试。",
      "Docker 守护进程不可用时先启动 Docker Desktop 或本地引擎。"
    ],
    "exercise": "运行 docker compose stop web1，连续请求入口并记录返回实例，随后执行 docker compose start web1 恢复。"
  },
  {
    "id": "lan",
    "title": "用前缀判断两台设备是否同网",
    "lang": "Python",
    "goal": "先在纸上预测两端是否认为对方直连，再用标准库检查计算结果。",
    "concept": "接口地址加前缀长度决定直连网络范围。实际路径还取决于路由表、链路和访问策略。",
    "env": "Python 3.10+ 标准库。以下命令从项目根目录执行，macOS 或 Linux 可将 python 换成 python3。 不发送网络请求。",
    "files": [
      {
        "name": "projects/lan.py",
        "code": "\"\"\"离线比较两个 IPv4 接口。示例地址可替换为自有设备的实际配置。\"\"\"\nimport ipaddress\nimport sys\n\nvalues = sys.argv[1:] or [\"192.168.20.10/24\", \"192.168.20.30/24\"]\nif len(values) != 2:\n    sys.exit(\"请输入两组 地址/前缀\")\ntry:\n    a, b = map(ipaddress.IPv4Interface, values)\nexcept ValueError as error:\n    sys.exit(str(error))\nfor dev, other in ((a, b), (b, a)):\n    print(dev.ip, \"网络\", dev.network, \"掩码\", dev.netmask)\n    print(\"按直连前缀判断\", other.ip in dev.network)\n\nif a.ip == b.ip:\n    print(\"两台设备地址重复，请检查配置\")\nelif a.network != b.network:\n    print(\"两端网络或前缀长度不同，请对照实际路由表\")\nelse:\n    print(\"前缀一致。仍要检查二层隔离和防火墙。\")"
      }
    ],
    "steps": [
      "运行 python projects/lan.py，观察默认的两个 /24 地址。",
      "运行 python projects/lan.py 192.168.20.10/24 192.168.20.130/25。",
      "将参数换成自己实验网两台设备的地址和前缀，分别核对两端看到的网络。"
    ],
    "output": "默认两次判断都是 True。更换为不一致的 /24 和 /25 后，第一端判断 True，第二端判断 False。",
    "flow": [
      "输入两组接口",
      "解析前缀",
      "计算网络地址",
      "双向判断",
      "核对路由"
    ],
    "notes": [
      "IPv4Interface 保留主机地址，network 提供所属网络和掩码。",
      "相同 IP 前缀不能证明处在同一二层广播域，访客 Wi-Fi 等隔离策略可能阻止直连。"
    ],
    "errors": [
      "输入需要包含斜杠和前缀长度。省略时标准库按单主机 /32 处理。",
      "出现地址重复提示时，请核对自有设备的 DHCP 租约，避免静态地址冲突。"
    ],
    "exercise": "选取 /26 网络内两个普通主机地址，再选一个相邻网段的地址，观察判断结果。"
  },
  {
    "id": "monitor",
    "title": "采集本机 API 可用性与延迟",
    "lang": "Python",
    "goal": "发起五次轻量请求，记录 TCP 建连时间、HTTP 总耗时和成功率。",
    "concept": "分开记录建连和完整响应，保留失败次数，避免只看成功请求的平均值。",
    "env": "Python 3.10+ 标准库。以下命令从项目根目录执行，macOS 或 Linux 可将 python 换成 python3。 目标固定为 127.0.0.1:9126。可选路径 /api 或 /missing。",
    "files": [
      {
        "name": "projects/monitor.py",
        "code": "\"\"\"对本机教学服务连续测量五次，2xx 且响应正文完整计为成功。\"\"\"\nimport argparse\nfrom http.client import HTTPConnection, HTTPException\nfrom statistics import median\nfrom time import perf_counter, sleep\n\nparser = argparse.ArgumentParser(description=__doc__)\nparser.add_argument(\"path\", choices=(\"/api\", \"/missing\"), nargs=\"?\", default=\"/api\")\npath = parser.parse_args().path\nsamples = 5\ntimes = []\nfor attempt in range(samples):\n    conn = HTTPConnection(\"127.0.0.1\", 9126, timeout=2)\n    start = perf_counter()\n    try:\n        conn.connect()\n        connected = perf_counter()\n        conn.request(\"GET\", path)\n        res = conn.getresponse()\n        res.read()\n        elapsed = (perf_counter() - start) * 1000\n        if 200 \u003c= res.status \u003c 300:\n            times.append(elapsed)\n        print(res.status, f\"TCP {(connected-start)*1000:.2f} ms\",\n              f\"总计 {elapsed:.2f} ms\")\n    except (OSError, HTTPException) as error:\n        print(\"失败\", type(error).__name__)\n    finally:\n        conn.close()\n    if attempt + 1 \u003c samples:\n        sleep(1)\n\nprint(f\"样本数 {samples}，成功 {len(times)}，失败 {samples-len(times)}，成功率 {len(times)/samples:.0%}\")\nif times:\n    print(f\"成功请求耗时中位数 {median(times):.2f} ms\")"
      },
      {
        "name": "examples/http_server.py",
        "code": "\"\"\"固定路由，不暴露工作目录。只供本机学习。\"\"\"\nfrom http.server import BaseHTTPRequestHandler, ThreadingHTTPServer\nfrom urllib.parse import urlsplit\n\n\nclass Handler(BaseHTTPRequestHandler):\n    protocol_version = \"HTTP/1.1\"\n\n    def do_GET(self):\n        path = urlsplit(self.path).path\n        if path == \"/\":\n            body = (b'\u003c!doctype html>\u003ctitle>Lab\u003c/title>'\n                    b'\u003clink rel=\"stylesheet\" href=\"/style.css\">'\n                    b'\u003ca href=\"/api\">GET /api\u003c/a>')\n            kind = \"text/html\"\n        elif path == \"/style.css\":\n            # 固定的静态资源由浏览器单独请求，不会从 URL 拼接磁盘路径。\n            body = b\"body { margin: 3rem; font: 1.2rem system-ui; } a { color: #245cf5; }\"\n            kind = \"text/css\"\n        elif path == \"/api\":\n            body = b'{\"message\":\"hello\",\"lesson\":3}'\n            kind = \"application/json\"\n        else:\n            self.send_error(404, \"Unknown route\")\n            return\n        self.send_response(200)\n        self.send_header(\"Content-Type\", kind + \"; charset=utf-8\")\n        # 以实际发送的字节数标明正文边界，支持连接复用。\n        self.send_header(\"Content-Length\", str(len(body)))\n        self.end_headers()\n        self.wfile.write(body)\n\n\nif __name__ == \"__main__\":\n    with ThreadingHTTPServer((\"127.0.0.1\", 9126), Handler) as server:\n        print(\"http://127.0.0.1:9126/\", flush=True)\n        server.serve_forever()"
      }
    ],
    "steps": [
      "在终端 A 运行 python examples/http_server.py，保留此窗口。",
      "在终端 B 运行 python projects/monitor.py，记录五次结果。",
      "运行 python projects/monitor.py /missing，观察五次 404 和 0% 成功率。",
      "再次运行 python projects/monitor.py，在约两次成功后于 A 按 Ctrl+C，观察连接错误及最终成功率。"
    ],
    "output": "服务健康时通常为五次 200，成功率 100%，同时显示成功请求的耗时中位数。全部失败时不计算中位数。",
    "flow": [
      "开始计时",
      "建立 TCP",
      "GET /api",
      "读取正文",
      "统计成功率和中位数"
    ],
    "notes": [
      "perf_counter 用于测量短时间间隔。每次都新建连接，结果包含建连开销。",
      "本例的成功条件是收到完整的 2xx 响应，未校验业务字段。五次样本不足以评估长期服务水平。"
    ],
    "errors": [
      "ConnectionRefusedError 表示连接被拒，先确认本机服务是否仍在运行。",
      "TimeoutError 表示单次阻塞操作超过等待预算。查看日志区分建连和读取阶段。"
    ],
    "exercise": "将每次的时间、状态和错误类型追加到 CSV 文件，比较两轮数据，解释为什么总耗时不能直接当作网络往返延迟。"
  }
];
window.PROJECTS = [
  {
    "title": "搭建家庭局域网",
    "level": "入门",
    "time": "1–2 小时",
    "goal": "把两台自有设备接入同一个家庭网络，画出从设备到网关的路径，并验证两端如何判断对方是否直连。",
    "prereq": "理解 IPv4、掩码、默认网关和 DHCP 租约。可先用离线地址做纸面实验。",
    "stack": "家用路由器、两台自有终端、Python ipaddress、系统网络工具",
    "topology": [
      "电脑 A",
      "家庭交换机或 AP",
      "电脑 B"
    ],
    "architecture": [
      "DHCP 下发配置",
      "接口地址与掩码",
      "查路由表",
      "邻居解析",
      "本地通信"
    ],
    "tree": "projects/\n└─ lan.py           双向前缀计算\n建议记录\n├─ topology.txt     连接方式和网关\n└─ addresses.csv    匿名化接口、掩码和租约",
    "tasks": [
      "画出光猫、家庭路由器、交换机或无线 AP 和终端的连接，标出实际承担 DHCP 服务的设备。",
      "将两台自有设备接入同一可信网络。通过 Windows 的 ipconfig /all、Linux 的 ip addr 与 ip route 或 macOS 的 ifconfig 与 route -n get default 记录地址和网关。",
      "先手算两台设备的网络地址，再用 projects/lan.py 对照。保留一组前缀不一致的离线反例。",
      "在自有设备间进行一次 ping，查看本机 arp -a 或 Linux 的 ip neigh，记录能否获得邻居条目。",
      "对照路由表解释同网段和访问外部地址时的下一跳，注明无线访客隔离对结果的影响。"
    ],
    "sample": "lan",
    "checks": [
      "图中能区分路由器的转发角色与 AP 的接入角色。",
      "能从两组地址得到正确的网络范围，并解释双向结果。",
      "有一份端到端观测记录，区分前缀、邻居条目与实际连通性。"
    ],
    "faq": [
      "为什么没有收到 ping 回复？设备可能禁止 ICMP 回显，也可能处于访客隔离网络。先对照邻居表和设备策略。",
      "为什么找不到独立交换机？家用路由器常把交换、路由和无线接入合在同一机箱。"
    ],
    "extend": "对照一份 IPv6 接口信息，标记链路本地地址、全局地址与默认路由。"
  },
  {
    "title": "开发局域网聊天程序",
    "level": "入门",
    "time": "2–3 小时",
    "goal": "用 TCP 传输带昵称的短消息，完成一台服务机和两位用户之间的广播与正常退出。",
    "prereq": "会运行 Python 脚本，了解 IP、端口和 TCP 的字节流特性。",
    "stack": "Python socket、socketserver、threading、UTF-8",
    "topology": [
      "客户端甲",
      "TCP 9123 聊天服务",
      "客户端乙"
    ],
    "architecture": [
      "输入昵称和正文",
      "按行编码",
      "服务端读取",
      "广播给在线成员",
      "接收线程解码"
    ],
    "tree": "examples/chat/\n├─ server.py    连接、消息分隔和广播\n└─ client.py    发送与异步接收",
    "tasks": [
      "写下消息格式、编码、字节上限与空行退出规则。先绑定回环地址，避免在调试期间对外暴露服务。",
      "启动处理器并观察服务端口。通过两个客户端连接，记录同一监听端口对应的不同源端口。",
      "分别测试两人交替发送、中文长消息、空行离开和再次加入。",
      "在具备授权的隔离局域网内，按示例给两端传入服务机的私网地址，完成跨设备练习。没有第二台设备可继续用本机多终端。",
      "停止所有进程。若设置过临时网络访问规则，在练习结束后撤销。"
    ],
    "sample": "tcp",
    "checks": [
      "两名用户能在各自窗口看到相同消息和正确昵称。",
      "超过 1024 字节的输入得到明确提示，后续短消息正常。",
      "任一用户正常离开后，另一用户仍可通信。"
    ],
    "faq": [
      "为什么两个终端都使用 9123？这代表相同的服务端口，客户端各自使用系统分配的源端口。",
      "等了一会儿为什么断线？示例的读取超时为 120 秒，重新运行客户端即可。"
    ],
    "extend": "为每位用户增加有界发送队列，设计慢客户端的超时和退出策略。"
  },
  {
    "title": "开发简易 Web 服务器",
    "level": "入门",
    "time": "2–3 小时",
    "goal": "实现 HTML 与 JSON 两类资源，借助浏览器、curl 和 Fetch 理解一次请求如何变成页面。",
    "prereq": "熟悉 URL、请求方法、HTTP 响应结构和 Python 基础。",
    "stack": "ThreadingHTTPServer、浏览器 Network 面板、curl、Fetch API",
    "topology": [
      "浏览器或 curl",
      "127.0.0.1:9126",
      "本机 Python 进程"
    ],
    "architecture": [
      "GET 路径",
      "路由选择",
      "生成 HTML 或 JSON",
      "计算正文字节数",
      "写入响应"
    ],
    "tree": "examples/\n├─ http_server.py    路由和响应\n├─ fetch.js          客户端状态判断\n├─ inspect.ps1       Windows 观测脚本\n└─ inspect.sh        macOS 与 Linux 观测脚本",
    "tasks": [
      "启动服务并访问首页，画出单击链接后浏览器再次发起 GET 的过程。",
      "分别记录 /、/style.css、/api 和 /missing 的状态码、Content-Type、Content-Length 与响应正文。",
      "在本机增加 /health 接口，返回包含状态字段的 JSON。保留固定路由，避免从 URL 直接拼接文件路径。",
      "使用 curl 脚本复核响应头和总耗时，再用 fetch.js 比较 404 与停服后的连接失败。"
    ],
    "sample": "http",
    "checks": [
      "首页链接打开 JSON，缺失路径返回 404。",
      "Content-Length 与实际编码后正文的字节数一致。",
      "能通过浏览器和命令行复现同一响应并解释错误类型。"
    ],
    "faq": [
      "为什么直接在地址栏访问不会发 POST？普通地址栏导航默认向目标发 GET。",
      "为什么路径加上 ?a=1 仍能得到相同内容？路由只读取 URL 的 path 字段。"
    ],
    "extend": "为 /api 添加 HEAD 支持，核对响应头与 GET 一致且不发送正文。"
  },
  {
    "title": "搭建本机 HTTPS 网站",
    "level": "进阶",
    "time": "2–4 小时",
    "goal": "为同一份 HTTP 应用配置本机证书，先由 Python 完成 TLS，再迁移到独立 Nginx 入口。",
    "prereq": "完成简易 Web 服务器，理解 DNS 名称、证书信任关系和 HTTP 状态码。",
    "stack": "Python ssl、OpenSSL、Nginx、curl",
    "topology": [
      "客户端 localhost",
      "TLS 9443",
      "Nginx",
      "HTTP 9126",
      "应用"
    ],
    "architecture": [
      "解析 localhost",
      "协商 TLS",
      "验证服务身份",
      "代理转发",
      "返回 API 正文"
    ],
    "tree": "projects/tls/\n├─ server.py        直接启用 TLS\n├─ client.py        验证服务器与响应\n├─ nginx.conf       可替换的 TLS 入口\n├─ local-cert.pem   本地生成的公开证书\n└─ local-key.pem    本地生成的私钥，不提交\nexamples/http_server.py  复用的处理器",
    "tasks": [
      "使用域名查询案例确认 localhost 指向回环地址。画出 DNS 名称、IP 和证书中名称的关系。",
      "按 HTTPS 案例生成两天有效的临时证书，运行 Python TLS 服务和验证客户端。",
      "记录正常访问与名称不匹配时的现象，保留验证机制，确保临时证书只被练习客户端信任。",
      "停止 Python TLS 服务，保留实验密钥。按 Nginx 案例启动普通 HTTP 上游，用 nginx.conf 接管 9443。",
      "检查 X-Lab-Gateway 和上游日志。比较两种方案的 TLS 终点，停止实验服务并清理临时证书和私钥。"
    ],
    "sample": "https",
    "checks": [
      "本机 HTTPS 客户端能显示协商版本并读取 200 响应。",
      "主机名不匹配时验证失败，不需要修改系统信任库。",
      "Nginx 入口能转发 /api，能解释上游停服后的 502。"
    ],
    "faq": [
      "浏览器为什么仍然提示不可信？本地证书只交给实验客户端和 curl，本机系统的全局信任关系没有改变。",
      "如何区分证书与代理问题？先确认握手是否通过，再观察 HTTP 状态和上游日志。"
    ],
    "extend": "整理真实域名上线时应检查的 DNS 记录、证书链、续期提醒和回滚计划。"
  },
  {
    "title": "开发实时通信系统",
    "level": "进阶",
    "time": "3–4 小时",
    "goal": "让两个标签页通过长连接实时交换消息，观察连接断开时的界面和重试过程。",
    "prereq": "懂少量 JavaScript 事件处理、HTTP 请求与 Python 异步函数。",
    "stack": "浏览器 WebSocket、Python asyncio、websockets",
    "topology": [
      "页面甲",
      "WebSocket 9125",
      "广播服务",
      "页面乙"
    ],
    "architecture": [
      "HTTP 加载页面",
      "升级连接",
      "校验来源",
      "广播文本帧",
      "断线后退避重试"
    ],
    "tree": "examples/live/\n├─ index.html    聊天表单\n├─ chat.js       连接状态和消息渲染\n└─ server.py     来源检查与广播",
    "tasks": [
      "按示例启动两个本机服务，分别记录静态页面的 9081 和通信服务的 9125 端口。",
      "在开发者工具的 WS 分类中查看握手和消息帧，记录发出一条消息后两个页面各自收到的内容。",
      "使用普通文本和包含尖括号的文字验证页面把消息按纯文本展示。",
      "重启广播服务，观察按钮状态与自动重试。连接恢复后再次发送，区分重连和补发。",
      "统计同时保持连接的标签页数，记录未连接时的显示方式及最近消息保留上限。"
    ],
    "sample": "websocket",
    "checks": [
      "两个标签页无需刷新就能收到同一条消息。",
      "连接断开时按钮禁用，广播服务恢复后自动重连。",
      "超过 30 条消息后页面只显示最近 30 条，尖括号保持文本形式。"
    ],
    "faq": [
      "为什么页面能打开却一直重试？静态资源和广播服务是两个进程，检查 9125 和页面来源。",
      "重新连接会补齐历史吗？当前服务只转发在线消息，没有历史存储。"
    ],
    "extend": "给消息加递增编号，设计离线恢复时的缺失检测与重复消息去除。"
  },
  {
    "title": "搭建多服务网络架构",
    "level": "挑战",
    "time": "4–6 小时",
    "goal": "搭建单一入口、双后端和独立数据服务，观察轮询、网络隔离与有状态数据的存续。",
    "prereq": "理解反向代理、容器、服务发现和数据库事务，具备本机 Docker 运行环境。",
    "stack": "Docker Compose、Nginx、Python、SQLite、命名卷",
    "topology": [
      "本机 9082",
      "gateway · front",
      "web1 / web2",
      "store · back",
      "SQLite 卷"
    ],
    "architecture": [
      "入口匹配 /api",
      "选取后端",
      "POST /hit",
      "事务更新计数",
      "返回实例名与计数"
    ],
    "tree": "projects/cluster/\n├─ compose.yaml    服务与网络\n├─ gateway.conf    上游组与代理\n├─ web.py          HTTP 接口\n└─ store.py        SQLite 数据服务",
    "tasks": [
      "在纸上标出各容器加入的网络、监听端口及唯一的主机映射。对照 docker compose config 的展开结果。",
      "启动集群并检查日志，在 /api 连续取样十次，记录实例名、计数和 HTTP 状态。",
      "停止一个后端，重复请求并记录短暂失败和恢复过程。重新启动实例，再次观察轮询。",
      "执行 docker compose down 后重新启动，不删除命名卷，验证计数能够延续。",
      "停止本次练习容器，整理每个服务依赖失败时用户可能遇到的响应。"
    ],
    "sample": "docker",
    "checks": [
      "只有 127.0.0.1:9082 映射到宿主机，store 不发布主机端口。",
      "能够看到两个不同 worker，计数来自同一数据服务。",
      "重建容器后计数延续，并有一份单后端停机记录。"
    ],
    "faq": [
      "gateway 能直接用服务名访问 store 吗？它们没有共享 Compose 网络。",
      "为什么刚启动可能出现 503？容器进程已启动时，依赖服务仍可能尚未接受连接。"
    ],
    "extend": "为 store 增加健康检查，并使用条件依赖区分“进程启动”和“已可处理请求”。"
  },
  {
    "title": "网络监控与故障诊断",
    "level": "挑战",
    "time": "2–4 小时",
    "goal": "为本机 API 建立可重复的观测方法，区分连接失败、服务异常和响应变慢。",
    "prereq": "理解 TCP 建连、HTTP 状态、超时、毫秒和中位数。",
    "stack": "Python http.client、time、statistics、HTTP 示例服务",
    "topology": [
      "本机监控进程",
      "回环 TCP 9126",
      "HTTP 服务"
    ],
    "architecture": [
      "发起探测",
      "记录建连耗时",
      "读取完整正文",
      "区分失败类型",
      "统计并复盘"
    ],
    "tree": "projects/monitor.py         采样与统计\nexamples/http_server.py     观测对象\n建议记录\n└─ observations.csv         轮次、状态、耗时与错误类型",
    "tasks": [
      "启动本机 HTTP 服务，先用 curl 校验 /api 内容，再执行五次采样获取基线。",
      "运行 python projects/monitor.py /missing，记录 404 状态和成功率。",
      "运行原监控，第二次成功后停止本机服务，记录连接失败与 HTTP 错误的区别。",
      "恢复服务并重新采样，将三种状态整理为“现象、可能层级、下一项检查、恢复证据”。",
      "解释采样窗口和单机环境的局限，说明需要增加哪些观测点才能判断真实用户体验。"
    ],
    "sample": "monitor",
    "checks": [
      "能报告总样本数、成功率与成功请求耗时中位数。",
      "全失败时不输出虚假的零毫秒中位数。",
      "能根据 404、连接被拒和正常 200 三种结果分别给出下一步检查。"
    ],
    "faq": [
      "TCP 耗时包含在哪一项？完整耗时从连接前开始，已经包含建连。",
      "中位数变小为什么服务仍可能恶化？慢请求可能全部超时，必须结合失败率解释。"
    ],
    "extend": "仅对自己的本机实验服务增加滑动窗口和连续失败提醒，记录告警触发与恢复所需时间。"
  }
];
window.WEEKS = [
  {
    "title": "画出家庭网络",
    "tasks": [
      "画出一次网页访问经过的终端、接入设备和网关。",
      "完成带宽与下载时间换算，解释 bit、Byte 与协议开销。",
      "完成项目 1 的双向前缀判断和设备拓扑记录。",
      "闭卷说明交换机与路由器各看哪个地址。"
    ]
  },
  {
    "title": "从字节到消息",
    "tasks": [
      "按照分层示意图给一段消息标注应用、传输、网络和链路层。",
      "单步观察 TCP 建连和关闭，给每次发包标注目的。",
      "运行 UDP 数据报与超时示例，记录停服时的表现。",
      "完成项目 2，保留两端聊天与退出记录。"
    ]
  },
  {
    "title": "沿着网址追踪请求",
    "tasks": [
      "用系统解析案例记录 localhost 和一个公网域名的差异。",
      "标出浏览器访问网址时缓存、名称解析、路由和请求的位置。",
      "完成项目 3，用 curl 比较 200 与 404。",
      "运行 Fetch，在笔记中区分 HTTP 错误与网络错误。"
    ]
  },
  {
    "title": "验证加密连接",
    "tasks": [
      "运行摘要示例，解释校验、加密和签名的不同用途。",
      "画出 TLS 证书验证与建立受保护连接的顺序。",
      "完成项目 4 的 Python 和 Nginx 两种入口。",
      "保留一次名称校验失败的现象和修复依据，清理实验密钥。"
    ]
  },
  {
    "title": "观察实时通信",
    "tasks": [
      "对比短轮询、SSE 和 WebSocket 适合的消息方向。",
      "完成项目 5，记录两页同时收发的结果。",
      "在浏览器的网络面板观察握手与文本帧。",
      "重启广播服务，写下断线、退避和重连的状态变化。"
    ]
  },
  {
    "title": "组织多服务网络",
    "tasks": [
      "标出网关、两个无状态后端和数据服务的位置。",
      "对照 Compose 配置解释服务名解析、容器端口与宿主机端口。",
      "完成项目 6 的轮询与共享计数实验。",
      "整理一次单实例停止和命名卷保留的验证记录。"
    ]
  },
  {
    "title": "用证据定位故障",
    "tasks": [
      "建立正常响应、域名异常、连接失败和 HTTP 错误的排查顺序。",
      "完成项目 7，采集健康、404 和停服三轮数据。",
      "解释成功率和中位数为什么需要一起记录。",
      "根据观测证据撰写一份包含恢复验证的小型故障报告。"
    ]
  },
  {
    "title": "复盘完整网页访问",
    "tasks": [
      "脱离资料画出访问 www.example.com 的完整流程，标明可能省略的缓存命中步骤。",
      "比较 HTTP/1.1、HTTP/2 和 HTTP/3 的传输与连接差异。",
      "完成各章节自测，针对错题重做一次对应实验。",
      "整理七个项目的拓扑、执行记录与验收结果，列出下一阶段想验证的三个问题。"
    ]
  }
];
