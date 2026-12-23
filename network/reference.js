/* term | full name | short definition | chapter */
window.TERMS = `LAN|Local Area Network|局域网，覆盖家庭、办公室等有限范围，通常由同一组织管理。|basics
WAN|Wide Area Network|广域网，跨较大地理范围连接多个网络。|basics
OSI|Open Systems Interconnection|开放系统互连参考模型，按七层描述通信功能。|basics
TCP/IP|Transmission Control Protocol / Internet Protocol|互联网协议族，常用链路、网际、传输、应用四层描述。|basics
RTT|Round-Trip Time|往返时间，从发送到收到对端响应经历的时长。|basics
Mbps|Megabits per second|每秒百万比特，标称 100 Mbps 等于 12.5 MB/s，实际下载还需扣除开销。|basics
MTU|Maximum Transmission Unit|最大传输单元，链路可承载的单个上层数据包大小上限。|transport
NIC|Network Interface Controller|网络接口控制器，操作系统通过驱动控制它收发帧。|hardware
MAC|Media Access Control|介质访问控制，MAC 地址在链路上标识接口。|hardware
AP|Access Point|无线接入点，把无线终端接入局域网。|hardware
ONT|Optical Network Terminal|光网络终端，常称光猫，终结运营商的光接入链路。|hardware
ISP|Internet Service Provider|互联网服务提供商，为用户提供接入或传输服务。|hardware
VLAN|Virtual Local Area Network|虚拟局域网，把交换网络划分成多个逻辑广播域。|hardware
Ethernet|Ethernet|以太网，一组定义帧格式和链路传输方式的局域网技术。|hardware
Socket|Socket|套接字，程序通过它调用操作系统的网络通信能力。|software
I/O|Input / Output|输入与输出，包括从套接字读取数据和向其写入数据。|software
Nginx|NGINX|常用于静态文件服务、反向代理与负载均衡的服务器软件。|software
Docker|Docker|容器平台，可通过容器网络为进程提供隔离与互联。|software
IP|Internet Protocol|网际协议，负责按地址跨网络交付数据包。|transport
IPv4|Internet Protocol version 4|第 4 版网际协议，地址长度 32 位。|transport
IPv6|Internet Protocol version 6|第 6 版网际协议，地址长度 128 位。|transport
CIDR|Classless Inter-Domain Routing|无类别域间路由，以斜线后的数字标明网络前缀长度。|transport
ARP|Address Resolution Protocol|地址解析协议，在本地 IPv4 链路上查找下一跳的硬件地址。|transport
ICMP|Internet Control Message Protocol|互联网控制报文协议，用于报告网络状况和差错。|trouble
DHCP|Dynamic Host Configuration Protocol|动态主机配置协议，自动分配地址等网络参数。|transport
NAT|Network Address Translation|网络地址转换，在地址域之间改写 IP 地址，有时也转换端口。|transport
DNS|Domain Name System|域名系统，按名称查询地址等资源记录。|transport
TTL|Time to Live|生存时间，在 DNS 中限制缓存寿命，在 IPv4 中限制转发跳数。|transport
TCP|Transmission Control Protocol|传输控制协议，向应用提供可靠、有序的字节流。|transport
UDP|User Datagram Protocol|用户数据报协议，保留消息边界，自身不保证送达与顺序。|transport
QUIC|QUIC|基于 UDP 的安全多路复用传输协议，HTTP/3 使用它。|transport
SYN|Synchronize|TCP 连接建立时用于同步初始序列号的标志。|transport
ACK|Acknowledgment|确认。TCP 确认号通常表示接下来期望收到的字节序号。|transport
FIN|Finish|发送端用来表示这一方向没有更多字节要发送的 TCP 标志。|transport
URL|Uniform Resource Locator|统一资源定位符，说明如何定位并访问资源。|journey
HTTP|Hypertext Transfer Protocol|超文本传输协议，规定请求、响应、方法和状态码等语义。|journey
HTTPS|HTTP Secure|使用安全传输保护 HTTP 通信，提供机密性、完整性和身份验证。|security
WebSocket|WebSocket|允许客户端与服务端在连接上独立发送消息的双向协议。|transport
SSE|Server-Sent Events|服务器发送事件，通过 HTTP 响应流向浏览器持续推送文本事件。|transport
SMTP|Simple Mail Transfer Protocol|简单邮件传输协议，负责提交或转发邮件。|transport
IMAP|Internet Message Access Protocol|互联网邮件访问协议，支持在服务端管理、同步邮件。|transport
FTP|File Transfer Protocol|文件传输协议，传统方式不加密身份凭据和内容。|transport
SFTP|SSH File Transfer Protocol|通过 SSH 安全通道管理和传输文件。|transport
SSH|Secure Shell|安全外壳协议，常用于加密远程登录。|security
MQTT|MQTT|轻量发布与订阅消息协议，常用于物联网。|transport
gRPC|gRPC Remote Procedure Calls|远程过程调用框架，常配合 HTTP/2 和 Protocol Buffers。|architecture
TLS|Transport Layer Security|传输层安全协议，为应用数据提供机密性、完整性和认证。|security
CA|Certificate Authority|证书颁发机构，签发证书将公钥与主体身份关联。|security
AES|Advanced Encryption Standard|高级加密标准，对称分组密码，实际使用须配合适当模式。|security
RSA|Rivest–Shamir–Adleman|公钥密码算法，可配合标准方案用于数字签名等。|security
ECC|Elliptic Curve Cryptography|椭圆曲线密码技术，可用于密钥协商、签名等。|security
SHA-256|Secure Hash Algorithm 256-bit|生成 256 位摘要的安全哈希算法。|security
JWT|JSON Web Token|一种传递声明的令牌格式，签名不代表内容已经加密。|security
OAuth 2.0|OAuth 2.0 Authorization Framework|让应用在限定范围内获得资源访问权的授权框架。|security
VPN|Virtual Private Network|虚拟专用网络，在共享基础设施上构建逻辑专用连接。|security
CDN|Content Delivery Network|内容分发网络，在接近用户的节点分发或缓存资源。|architecture
API|Application Programming Interface|应用程序编程接口，定义软件组件之间的交互约定。|architecture
REST|Representational State Transfer|表述性状态转移，以资源和统一接口等约束组织系统。|architecture
VPC|Virtual Private Cloud|虚拟私有云，用户可自行规划的逻辑隔离云网络。|architecture
Kubernetes|Kubernetes|容器编排平台，协调工作负载的部署和服务发现等。|architecture
DOM|Document Object Model|文档对象模型，浏览器用树形对象表示网页内容。|journey
HAR|HTTP Archive|记录浏览器网络请求的格式，分享前应剔除敏感信息。|trouble
P2P|Peer-to-Peer|对等网络，节点可以同时请求和提供内容。|basics
Wi-Fi|Wi-Fi|无线局域网技术，多个终端共享无线信道的使用时间。|hardware
NAPI|NAPI|Linux 网络栈的事件处理机制，让驱动有机会批量轮询收发队列。|software
SACK|Selective Acknowledgment|选择确认，告诉 TCP 发送端哪些不连续的字节区间已收到。|transport
ALPN|Application-Layer Protocol Negotiation|应用层协议协商，让客户端和服务器在 TLS 握手期间选择应用协议。|journey
PKCE|Proof Key for Code Exchange|授权码流程的保护机制，将发起授权的客户端实例与后续授权码兑换关联。|security
CORS|Cross-Origin Resource Sharing|跨源资源共享，浏览器依据服务器的响应头判断脚本能否读取跨源响应。|trouble
JSON|JavaScript Object Notation|使用文本表示对象、数组、字符串等数据的交换格式。|architecture
Cookie|HTTP Cookie|由浏览器按域名、路径和其他属性存储并附带在符合条件的请求中的数据。|security
Session|Session|会话，在多次请求之间维护的关联状态，例如用户的登录状态。|security
RTO|Recovery Time Objective|恢复时间目标，发生故障后允许用多长时间恢复服务。|architecture
RPO|Recovery Point Objective|恢复点目标，描述故障后允许回退多长时间的数据。|architecture
RPC|Remote Procedure Call|远程过程调用，让程序通过约定接口请求另一进程执行操作。|transport
HTML|HyperText Markup Language|超文本标记语言，用于表达网页的结构与内容。|journey
CSS|Cascading Style Sheets|层叠样式表，描述网页元素的布局和外观。|journey
NAPT|Network Address Port Translation|网络地址与端口转换，常用于让多个私网设备共享公网地址。|transport
NDP|Neighbor Discovery Protocol|邻居发现协议，支持 IPv6 主机发现路由器和邻居、解析链路地址等。|hardware
FTPS|FTP over TLS|使用 TLS 保护 FTP 的通信方式，与基于 SSH 的 SFTP 区别在于底层协议和交互方式。|transport`.split('\n').map(row=>row.split('|'));
window.REFERENCES = [
 ['MDN Web Docs','入门','对照开发者工具中的请求，查 HTTP 方法、响应头和状态码。','https://developer.mozilla.org/zh-CN/docs/Web/HTTP','FileText'],
 ['Cloudflare Learning Center','入门','用图解梳理 DNS 递归查询、缓存和边缘网络。','https://www.cloudflare.com/zh-cn/learning/','Cloud'],
 ['Python 网络编程文档','实践','编写第一个 TCP 服务端时，查阅 socket 的调用约定和异常。','https://docs.python.org/zh-cn/3/library/socket.html','CodeXml'],
 ['Wireshark 文档','实践','在自己的实验环境中识别报文，学习捕获和显示过滤器。','https://www.wireshark.org/docs/','Activity'],
 ['Docker 网络文档','实践','了解网络驱动、容器之间的名称解析和端口发布。','https://docs.docker.com/engine/network/','Boxes'],
 ['IETF RFC · TCP','进阶','从 RFC 9293 的状态转换图入手，核对连接建立和关闭的细节。','https://www.rfc-editor.org/rfc/rfc9293.html','ScrollText'],
 ['Python · IP 地址计算','实践','用 ipaddress 核对子网掩码、网络边界及 /31 和 /32 的特殊情况。','https://docs.python.org/3/library/ipaddress.html','Globe'],
 ['Chrome DevTools · 网络面板','实践','查看请求、连接编号、协议及耗时，识别长连接和缓存复用。','https://developer.chrome.com/docs/devtools/network/reference/','Activity'],
 ['OWASP · REST 接口安全','进阶','核对访问权限、令牌校验、会话终止和提前撤销的处理方式。','https://cheatsheetseries.owasp.org/cheatsheets/REST_Security_Cheat_Sheet.html','ShieldCheck'],
 ['gRPC · 官方入门','进阶','对比单次远程调用和流式调用，理解接口描述与客户端代码的关系。','https://grpc.io/docs/what-is-grpc/introduction/','CodeXml'],
 ['IETF RFC · HTTP/1.1','进阶','阅读 RFC 9112 第 9 节，了解连接复用、超时和关闭。','https://www.rfc-editor.org/rfc/rfc9112.html','ScrollText'],
 ['IETF RFC · IPv4 点对点链路','进阶','查阅 RFC 3021 的地址分配说明，验证 /31 链路的两个端点。','https://www.rfc-editor.org/rfc/rfc3021.html','Network']
];
window.EXPLORER = 'https://protocol-explorer-alpha.vercel.app/';
