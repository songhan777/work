// 每项依次为标题、语言、目的、环境、代码、用法、预期、验证、风险与回退、文档链接。
const examples = [
  [
    "按服务统计认证失败与坏行",
    "python",
    "把一段已脱敏的认证日志转成可复核的计数，区分有效失败事件与采集格式问题。",
    "Python 3.10+ 标准库。样本是同一时间窗内逐行编码的 JSON，服务名来自本地清单。",
    String.raw`# auth_summary.py
import json
from collections import Counter

sample = [
    '{"service":"orders","result":"fail"}',
    '{"service":"orders","result":"pass"}',
    '{"service":"orders","result":"fail"}',
    'broken'
]

def unique_fields(pairs):
    # 相同字段出现两次时，拒绝整条记录
    obj = dict(pairs)
    if len(obj) != len(pairs):
        raise ValueError("duplicate key")
    return obj

def invalid_number(_):
    raise ValueError("non-standard number")

def summarize(lines):
    failures = Counter()
    rejected = 0
    for line in lines:
        try:
            if not isinstance(line, str) or len(line) > 8192:
                raise ValueError("expected text up to 8192 characters")
            event = json.loads(line, object_pairs_hook=unique_fields,
                               parse_constant=invalid_number)
        except (ValueError, RecursionError):
            rejected += 1
            continue
        # 只统计已登记服务，避免原文或用户身份进入报表
        if (not isinstance(event, dict)
                or event.get("service") not in ("orders", "cart")
                or event.get("result") not in ("pass", "fail")):
            rejected += 1
            continue
        if event["result"] == "fail":
            failures[event["service"]] += 1
    return dict(failures), rejected

if __name__ == "__main__":
    counts, bad = summarize(sample)
    print(json.dumps({"failures": counts, "rejected": bad}))`,
    "保存为 auth_summary.py，运行 python3 auth_summary.py。样本仅用于演示计数，不连接日志平台。",
    "{\"failures\": {\"orders\": 2}, \"rejected\": 1}",
    "在 sample 中追加一条空对象字符串 '{}'，坏行数应变为 2，失败数保持 2。另测重复 result 字段、非标准数值和超长行，均计入坏行。将失败样本改成 pass，核对成功记录不计入失败数。",
    "接入正式数据前限定单行长度、时间窗与服务清单，并在上游按事件 ID 去重。格式漂移时停用该报表，恢复旧解析器并重放脱敏副本。",
    "https://docs.python.org/3/library/json.html"
  ],
  [
    "离线巡检资产归属和备份新鲜度",
    "python",
    "对已授权导出的资产台账做离线检查，生成待认领与待核实清单，便于值班人分派工单。",
    "Python 3.10+ 标准库。按统一时区的日历日盘点，以 2026-01-15 为演示快照日。每日备份台账包含资产唯一标识、负责人及最近一次成功备份的日期。",
    String.raw`# review_inventory.py
import csv
import re
from datetime import date
from io import StringIO

rows = """asset,owner,backup_day
orders-01,team-a,2026-01-14
orders-02,,2026-01-10
orders-03,team-b,unknown
"""
as_of = date(2026, 1, 15)
flagged = 0
reader = csv.DictReader(StringIO(rows, newline=""), strict=True)
if reader.fieldnames != ["asset", "owner", "backup_day"]:
    raise SystemExit("表头不匹配，请复核导出映射")
seen = set()
report = []
for row in reader:
    asset = (row["asset"] or "").strip()
    # 多列会产生 None 键，少列会产生 None 值。空单元格仍是空字符串。
    if (None in row or None in row.values()
            or not re.fullmatch(r"[A-Za-z0-9][A-Za-z0-9._-]{0,63}", asset)
            or asset in seen):
        raise SystemExit(f"第 {reader.line_num} 行列数、资产标识或唯一性异常")
    seen.add(asset)
    notes = []
    if not (row.get("owner") or "").strip():
        notes.append("缺责任人")
    try:
        # 负数代表台账时间早于备份时间，需要复核
        day = (row.get("backup_day") or "").strip()
        parsed = date.fromisoformat(day)
        if parsed.isoformat() != day:
            raise ValueError("日期格式应为 YYYY-MM-DD")
        age = (as_of - parsed).days
        if age < 0:
            notes.append("日期在未来")
        elif age > 1:
            notes.append("备份超期")
    except ValueError:
        notes.append("日期异常")
    if notes:
        flagged += 1
        report.append((asset, "、".join(notes)))
if not seen:
    raise SystemExit("未读取到资产，暂停同步")
for asset, note in report:
    print(asset, note)
print("待复核", flagged)`,
    "保存为 review_inventory.py，运行 python3 review_inventory.py。定时任务可将输出接到受限报告目录，调度系统另行记录运行状态。",
    "orders-02 缺责任人、备份超期。orders-03 日期异常。共 2 条待复核。",
    "用快照日的前一天、前两天和后一天分别替换一条有效日期，依次应为正常、超期、日期在未来。保留尾逗号但留空日期时标记日期异常。单独测试少列、多列、列名错误、重复资产和空台账，程序应停止且不输出部分报告。正式接入前调整资产标识格式并与备份系统原始记录抽样核对。",
    "日历日差无法证明小时级恢复点目标或副本可恢复性。表头和时区变动时暂停工单同步，恢复上版映射，保留原始快照供复核。",
    "https://docs.python.org/3/library/csv.html"
  ],
  [
    "只读核对 Linux 账户文件权限",
    "bash",
    "在单台已授权的 Linux 实验机上核对 /etc/passwd 和 /etc/group 的属主及写权限。脚本不读取账户内容。",
    "Bash 4+、GNU Coreutils 的 stat。示例基线要求文件由 UID 0 持有，权限位中组写与其他用户写均关闭。",
    String.raw`#!/usr/bin/env bash
# check-mode.sh · 退出码 0 通过，1 待复核，2 采集不全
set -u
status=0
for file in /etc/passwd /etc/group; do
  if [[ ! -f "$file" || -L "$file" ]] ||
     ! meta=$(stat -c '%u %a' -- "$file"); then
    printf 'UNKNOWN %s\n' "$file"
    status=2
    continue
  fi
  read -r owner mode <<< "$meta"
  if [[ ! $owner =~ ^[0-9]+$ || ! $mode =~ ^[0-7]{1,4}$ ]]; then
    printf 'UNKNOWN %s\n' "$file"
    status=2
    continue
  fi
  # stat 的 %a 是八进制权限，0022 覆盖组写和其他人写
  if (( owner != 0 || (8#$mode & 0022) != 0 )); then
    printf 'REVIEW %s owner=%s mode=%s\n' "$file" "$owner" "$mode"
    if (( status == 0 )); then status=1; fi
  else
    printf 'PASS %s mode=%s\n' "$file" "$mode"
  fi
done
exit "$status"`,
    "保存为 check-mode.sh，先运行 bash -n check-mode.sh，再在授权实验机以普通用户执行 bash check-mode.sh，随后检查退出码。",
    "两文件均由 root 持有且权限为 0644 时各输出一条 PASS，退出码为 0。",
    "用 stat -c '%u %a' /etc/passwd /etc/group 交叉核对。在隔离目录复制脚本，把检查对象改为两份测试文件。分别设置组写或其他人可写，应返回 1。将一个测试路径替换为符号链接，应返回 2，覆盖同时存在的待复核结果。不要修改系统账户文件。",
    "权限位检查未覆盖扩展访问控制列表、挂载选项或文件内容完整性。采集失败应复核环境。回退时取消调度并恢复前版脚本，无需改动主机权限。",
    "https://man7.org/linux/man-pages/man1/stat.1.html"
  ],
  [
    "在本地网关统一响应头",
    "nginx",
    "为订单健康检查样例设置禁止缓存、禁止类型嗅探与禁止外部嵌入的响应头，同时检查错误页是否继承。",
    "NGINX 1.24+，启用 HTTP headers 与 rewrite 模块，客户端已安装 curl。使用隔离的非特权测试实例，回环地址 18080 端口空闲。",
    String.raw`# orders.conf · 放在测试实例的 http 上下文内
server {
    listen 127.0.0.1:18080;
    server_name localhost;
    server_tokens off;
    types { }
    default_type application/json;

    # 包括 4xx 响应
    add_header X-Content-Type-Options nosniff always;
    add_header Content-Security-Policy "frame-ancestors 'none'" always;
    add_header Cache-Control "no-store" always;

    location = /health {
        return 200 '{"status":"ok"}';
    }
    location / {
        return 404 '{"status":"missing"}';
    }
}`,
    "在实验实例的 http 块中引入 orders.conf，使用同一实例的 nginx -t 检查配置，通过后仅重载该实例。示例只验证本机响应头。",
    "示例 GET 请求中，/health 返回 200，/missing 返回 404。两种响应均为 JSON，且都含上述三个标头。",
    "分别执行 curl --noproxy '*' -i http://127.0.0.1:18080/health 和 curl --noproxy '*' -i http://127.0.0.1:18080/missing，检查状态、正文和标头，确认没有同名重复项。",
    "上游缓存策略或页面嵌入需求可能冲突。子级重新定义 add_header 可能改变继承。上线前检查终端响应及命中率，异常时恢复前版配置并重新校验和重载。公网入口另需 TLS 配置。",
    "https://nginx.org/en/docs/http/ngx_http_headers_module.html"
  ],
  [
    "审计订单配置的写入与属性变更",
    "conf",
    "为实验机上的单个配置文件标记审计事件，支持把变更时间、进程与审批单关联起来。",
    "Linux x86_64、auditd 3.x 及启用审计的内核。预先准备已存在的实验文件 /opt/shop-lab/orders.conf。仅演示 64 位系统调用。",
    String.raw`# 41-shop-lab.rules · 文件路径需事先存在
# w 对应写入类操作，a 对应权限等属性变更
-a always,exit -F arch=b64 -F path=/opt/shop-lab/orders.conf -F perm=wa -k shop_orders_config`,
    "在可还原的测试机中先核对现有规则和锁定状态，将规则保存为 /etc/audit/rules.d/41-shop-lab.rules，最后一行以换行符结束。文件归 root 所有，权限设为 0600。保留受监控的 orders.conf 在原路径。通过实验机的规则管理流程加载，不清空其他审计规则。",
    "auditctl -l 中出现键 shop_orders_config。使用实验应用保存一次样本后，ausearch -k shop_orders_config -ts recent 可检索相应事件。",
    "记录 auditctl -s 的 pid、lost 与 backlog。分别用不同进程执行原地写入、改权限、同目录原子替换及替换后再写，按进程、路径和成功标志核对四次事件。复查 lost 无增长并检查积压。只看规则已加载或首条命中，无法证明后续覆盖。",
    "高频写入会增加日志量。32 位兼容程序需另评估 b32，提前检查排除规则、队列丢失和磁盘余量。回退仅撤销本次规则，核对其他规则仍在，保持审计服务运行并复查丢失计数。不可变模式下遵循维护计划。",
    "https://man7.org/linux/man-pages/man7/audit.rules.7.html"
  ],
  [
    "为本机管理端口限定入口",
    "nft",
    "给实验主机增加一条窄范围拒绝规则，使只能本机访问的管理入口 TCP 19443 拒绝非回环流量，覆盖 IPv4 与 IPv6。",
    "Linux 测试虚拟机、nftables 1.x，具备授权的网络管理权限。仅考虑发往主机本身的流量，不覆盖容器转发路径。",
    String.raw`# local-admin.nft · 独立表，不刷新现有规则
table inet shop_lab_guard {
    chain local_input {
        type filter hook input priority -5; policy accept;
        # 仅匹配从非回环接口进入的管理流量
        iifname != "lo" tcp dport 19443 counter drop
    }
}`,
    "先确认实验机无同名表，用同时监听 19443 和 19444 的临时服务建立双栈连通基线。执行 nft -c -f local-admin.nft，仅验证候选配置。变更演练由实验机的防火墙管理流程部署，保留控制台回退通道。",
    "规则可被当前内核接受时检查退出码为 0，运行规则集不变。实际加载后，非回环接口发往该主机端口的匹配包会累加丢弃计数。",
    "优先让服务只监听 127.0.0.1 和 ::1。演练部署后分别测试 IPv4、IPv6 的本机访问与非回环访问，对照 nft list table inet shop_lab_guard 的丢弃计数增量，验证本机健康检查及其他端口原有策略保持不变。",
    "若监控经非回环接口进入，也会被拒绝。本链未匹配丢弃规则的包仍可能被其他链拒绝。此例只覆盖 19443 的入站 TCP 流量。异常时由配置管理撤回独立表并比对历史快照，禁止全量清空规则。",
    "https://netfilter.org/projects/nftables/manpage.html"
  ],
  [
    "让一次性容器以最小权限运行",
    "bash",
    "在只保留回环网络、未主动挂载主机目录、根文件系统只读的容器中验证运行身份、有效能力和提权限制。",
    "Bash、Docker Engine 24+ 的 Linux 容器环境，内核提供 NoNewPrivs 字段和 pids 控制器。已由可信渠道预置 busybox:1.37。命令禁止运行时拉取镜像。",
    String.raw`#!/usr/bin/env bash
# 只读取容器自身进程和挂载信息
set -eu
docker run --rm --pull=never \
  --user 65532:65532 \
  --network none \
  --read-only \
  --cap-drop ALL \
  --security-opt no-new-privileges=true \
  --pids-limit 32 \
  busybox:1.37 sh -ec '
    uid=$(id -u)
    printf "UID=%s\n" "$uid"
    [ "$uid" = 65532 ]
    grep -E "^CapEff:[[:space:]]+0+$" /proc/self/status
    grep -E "^NoNewPrivs:[[:space:]]+1$" /proc/self/status
    grep -Eq "^[^ ]+ / [^ ]+ ([^ ,]+,)*ro(,[^ ,]+)* " /proc/mounts
    echo "root mount: ro"
  '`,
    "将命令保存为 container-check.sh，确认本地镜像摘要与批准记录相符后执行 bash container-check.sh。该命令不启动业务服务。",
    "UID 为 65532，CapEff 为全零，NoNewPrivs 为 1，根挂载选项包含 ro。四项均通过时退出码为 0，容器退出后自动移除。",
    "检查退出码及最后一行输出。任一检查不通过或必需字段缺失，脚本会提前以非零状态退出。另用相同配置验证 id -g 为 65532、/sys/class/net 只有 lo。在 cgroup v2 私有命名空间中核对 /sys/fs/cgroup/pids.max 为 32。用测试副本改为其他非特权 UID，预期检查失败。先排除镜像缺失或引擎启动失败，再核对容器权限，保留版本和有效配置供复核。根文件系统只读仍允许某些独立挂载点可写。",
    "真实应用可能依赖临时目录或网络。为必需路径单独提供受限可写卷，按实际依赖调整网络策略，并在正式清单按摘要固定镜像。试运行失败时恢复前版部署清单。",
    "https://docs.docker.com/reference/cli/docker/container/run/"
  ],
  [
    "限制订单 Pod 的入站来源",
    "yaml",
    "让 shop-lab 中的 orders 工作负载接收同一命名空间内 app=gateway 的 TCP 8080 请求，并验证普通业务 Pod 间的访问边界。",
    "Kubernetes 1.28+，集群已启用能执行 NetworkPolicy 的网络策略控制器。已建立 shop-lab，目标应用使用 pod 标签 app=orders，网关标签为 app=gateway。",
    String.raw`apiVersion: networking.k8s.io/v1
kind: NetworkPolicy
metadata:
  name: orders-from-gateway
  namespace: shop-lab
spec:
  podSelector:
    matchLabels:
      app: orders
  policyTypes: [Ingress]
  ingress:
    - from:
        # 单独使用 podSelector 将来源限定在本命名空间
        - podSelector:
            matchLabels:
              app: gateway
      ports:
        - protocol: TCP
          port: 8080`,
    "保存为 orders-net.yaml，在已核实的隔离集群上下文执行 kubectl apply --dry-run=server -f orders-net.yaml。确认无其他重叠放行策略，再通过测试发布流程验证。",
    "服务端预检接受对象但不会持久化。策略实际生效后，在无其他放行规则且来源出口允许的前提下，网关可连通，普通无匹配标签的客户端无法新建该连接。",
    "目标 Pod 同时监听 TCP 8080 和 8081。用同命名空间的 gateway、buyer、monitor 和另一命名空间的 gateway 逐个新建连接。先验证 8 条路径都通，加载策略后等待收敛，仅第一组可连 8080。分别确认响应内容和目标就绪，撤回策略后复测全部路径。",
    "独立监控 Pod 也会被拒绝。若需抓取指标，单独限制来源命名空间、监控 Pod 标签和监控端口，两个选择器要写在同一个来源条件内，并重跑拒绝用例。多条放行规则取并集，节点探针和 hostNetwork 流量另验。限制标签修改权限。异常时从版本库恢复原策略集并复测依赖，避免撤销唯一隔离规则后意外开放。",
    "https://kubernetes.io/docs/concepts/services-networking/network-policies/"
  ],
  [
    "按名称授权读取单个配置对象",
    "yaml",
    "让专用服务账户只能通过这条角色绑定读取 orders-public 配置，避免授予整个命名空间的列表或密钥访问权限。",
    "Kubernetes 1.28+，开启基于角色的访问控制（RBAC），已有 shop-lab 与仅含公开配置的 ConfigMap orders-public。使用独立的实验身份。",
    String.raw`apiVersion: v1
kind: ServiceAccount
metadata:
  name: orders-reviewer
  namespace: shop-lab
automountServiceAccountToken: false
---
apiVersion: rbac.authorization.k8s.io/v1
kind: Role
metadata:
  name: orders-config-read
  namespace: shop-lab
rules:
  - apiGroups: [""]
    resources: ["configmaps"]
    # 只允许按名称读取
    resourceNames: ["orders-public"]
    verbs: ["get"]
---
apiVersion: rbac.authorization.k8s.io/v1
kind: RoleBinding
metadata:
  name: orders-config-review
  namespace: shop-lab
subjects:
  - kind: ServiceAccount
    name: orders-reviewer
    namespace: shop-lab
roleRef:
  apiGroup: rbac.authorization.k8s.io
  kind: Role
  name: orders-config-read`,
    "核实隔离集群与命名空间。按文档分隔符将前两项保存为 orders-role.yaml，最后一项保存为 orders-binding.yaml。先用 kubectl apply --dry-run=server -f orders-role.yaml 预检。经测试发布流程创建并复核账户和角色后，再用 kubectl apply --dry-run=server -f orders-binding.yaml 预检绑定，审批通过后才创建绑定。检查其他权限来源。示例关闭默认令牌挂载。具备相应授权的测试程序仍可申请短期令牌。",
    "服务端预检逐请求执行，不会保存前一请求中的 Role。角色尚未创建时，绑定的授权校验可能失败。实际部署后，在无附加权限时，指定对象的 get 获准，其他配置名、列表和密钥读取均被拒绝。",
    "具备模拟身份授权的管理员运行 kubectl auth can-i get configmap/orders-public -n shop-lab --as=system:serviceaccount:shop-lab:orders-reviewer，预期 yes。保留命名空间和身份参数，将动作和目标分别改为 list configmaps、get configmap/other 和 get secret/sample，预期均为 no。命令自身被拒绝时先核实操作者的模拟身份权限。再用该服务账户的短期身份实际读取测试对象，绑定前、绑定后、撤回绑定后应分别返回 403、200、403。另验跨命名空间同名对象仍为 403。令牌只存内存，避免写入日志。",
    "权限会随绑定叠加。验证服务账户组的其他授权，检查是否有工作负载依赖此身份。回退时先撤回本次 RoleBinding，再按依赖关系恢复前版角色与账户，复查有效权限。",
    "https://kubernetes.io/docs/reference/access-authn-authz/rbac/"
  ],
  [
    "在 GitLab CI 阻止不合规的部署声明",
    "yaml",
    "为订单服务的简化发布契约添加一道安全检查。未声明只读根文件系统、缺失非特权身份或启用特权模式时，阻断后续打包阶段。",
    "GitLab 17+、隔离的 Docker Runner、Python 3.12 镜像。仓库根目录提供 release.json，仅含下列三个布尔字段，独立于 Kubernetes 原生清单。",
    String.raw`# .gitlab-ci.yml
stages: [verify, package]

policy_check:
  stage: verify
  image: python:3.12-slim
  allow_failure: false
  script:
    - |
      # 隔离导入路径，避免仓库内同名模块覆盖标准库
      python -I - <<'PY'
      import json
      from pathlib import Path

      # 先拒绝含重复键或非标准常量的 JSON，避免不同工具得出不同结论
      def only_once(pairs):
          fields = dict(pairs)
          if len(fields) != len(pairs):
              raise SystemExit("duplicate field")
          return fields

      def reject_constant(_):
          raise SystemExit("non-standard number")

      try:
          raw = Path("release.json").read_text(encoding="utf-8")
          cfg = json.loads(raw, object_pairs_hook=only_once,
                           parse_constant=reject_constant)
      except (OSError, ValueError, RecursionError):
          raise SystemExit("cannot read or parse release.json")
      # 严格检查布尔值，空值、字符串或缺字段都不放行
      required = {
          "runAsNonRoot": True,
          "readOnlyRootFilesystem": True,
          "privileged": False,
      }
      if not isinstance(cfg, dict):
          raise SystemExit("invalid manifest")
      if cfg.keys() - required.keys():
          raise SystemExit("unexpected field")
      bad = [k for k, v in required.items() if cfg.get(k) is not v]
      if bad:
          raise SystemExit("policy failed: " + ", ".join(bad))
      print("policy passed")
      PY

package_preview:
  stage: package
  image: python:3.12-slim
  script:
    - echo "package stage reached"`,
    "在独立练习项目保存配置，另建 release.json，内容为 {\"runAsNonRoot\":true,\"readOnlyRootFilesystem\":true,\"privileged\":false}。通过 GitLab CI Lint 校验配置，提交测试分支。",
    "合规文件输出 policy passed，并执行 package_preview。将 privileged 改为 true 后输出 policy failed: privileged。按所示流水线的默认成功条件，打包预览应被跳过。",
    "分别测试缺字段、额外字段、重复字段、字符串形式的 true、数字 1、非标准数值、无效 JSON 和文件缺失，均应失败。再用不可用的执行器模拟检查中断，确认只有检查成功的任务才能进入受保护发布流程。",
    "契约需从实际渲染清单生成并绑定同一制品，另在集群执行准入控制。使用受保护模板、无生产凭据的 Runner 和固定摘要镜像。误拦时恢复已审批的旧规则并重跑检查。",
    "https://docs.gitlab.com/ci/yaml/"
  ],
  [
    "监测审计采集端失联或消失",
    "yaml",
    "用 up 指标区分目标抓取持续失败和整组目标从发现列表消失。抓取失败包括超时、认证错误和格式异常，须查看目标的具体错误。",
    "Prometheus 2.50+ 或 3.x、同版本 promtool。隔离实例已配置作业 shop-lab-audit，预期至少有一个目标。样例规则组每 30 秒评估。",
    String.raw`groups:
  - name: shop-lab.audit
    interval: 30s
    rules:
      - alert: AuditCollectorDown
        expr: up{job="shop-lab-audit"} == 0
        for: 5m
        labels:
          severity: warning
        annotations:
          summary: "审计目标不可达 {{ $labels.instance }}"
      # 目标全部消失时，up == 0 没有可匹配的时间序列
      - alert: AuditJobMissing
        expr: absent(up{job="shop-lab-audit"})
        for: 5m
        labels:
          severity: critical
        annotations:
          summary: "未发现审计采集作业的任何目标"`,
    "保存为 audit.rules.yml，运行 promtool check rules audit.rules.yml。仅在隔离实例中将其纳入 rule_files，并把演练告警路由至测试接收器。",
    "规则检查通过并识别 2 条告警。目标持续为 0 达 5 分钟触发第一条。所有 up 序列消失且 absent 持续成立 5 分钟触发第二条。计时从首次评估条件成立开始，目标从发现列表消失到旧样本失效可能另有延迟。",
    "下载稳定性专章的 audit.test.yml，同目录运行 promtool test rules audit.test.yml。按 30 秒评估。持续正常时无告警。持续抓取失败或无目标时，第 4 分钟仍在等待，第 5 分钟分别触发 AuditCollectorDown 或 AuditJobMissing，第 6 分 30 秒恢复时解除。只移除一个目标且其余正常时，两条都不触发。",
    "采集端可达无法保证日志持续写入，单个目标被移除也未必触发全组消失。应另查目标清单和最近事件时间。噪声异常时恢复旧规则并核对告警路由。",
    "https://prometheus.io/docs/prometheus/latest/configuration/alerting_rules/"
  ],
  [
    "按固定时间窗复核拒绝事件",
    "http",
    "从隔离的订单日志索引计算 15 分钟内的准入拒绝数，避免将用户标识和日志正文带入报告。",
    "Elasticsearch 8.x/9.x 与同版本 Kibana Console，查询身份对 shop-lab-events 索引只有读取权限。@timestamp 映射为 date，service.name、event.action 为 keyword。",
    String.raw`# 在 Kibana Console 执行，按 UTC 使用左闭右开区间
GET /shop-lab-events/_search?allow_partial_search_results=false
{
  "size": 0,
  "track_total_hits": true,
  "query": {
    "bool": {
      "filter": [
        { "term": { "service.name": "orders" } },
        { "term": { "event.action": "access_denied" } },
        {
          "range": {
            "@timestamp": {
              "gte": "2026-01-15T08:00:00Z",
              "lt":  "2026-01-15T08:15:00Z"
            }
          }
        }
      ]
    }
  }
}`,
    "由实验数据管理员预置 orders 的三条 access_denied 事件，时间分别为 2026-01-15 UTC 08:00、08:06、08:15。确认索引刷新后，使用只读身份将代码整体粘贴到 Console 执行。其他客户端对同一搜索端点发起请求，请求体只包含 JSON。",
    "仅有这三条样本时，hits.total.value 为 2，relation 为 eq，hits.hits 为空。08:15 的事件属于下一个窗口。",
    "先等待测试数据刷新可见。仅在请求成功、timed_out 为 false、_shards.failed 为 0 且 hits.total.relation 为 eq 时采信计数。分片失败或超时应标记为数据不完整并重查，不能按零次入账。把时间窗平移到 08:15 至 08:30，结果为 1。加入同时间的其他服务或其他动作后订单拒绝计数应不变。",
    "精确计数会增加大查询的开销，需限制时间范围和索引。字段映射变更或晚到事件会影响计数。异常时停止定时查询，恢复前版查询与水位设置。",
    "https://www.elastic.co/docs/reference/query-languages/query-dsl/query-dsl-bool-query"
  ],
  [
    "识别 Windows 安全审计日志清除事件",
    "yaml",
    "把 Windows 安全日志中的 1102 事件转为待复核告警，要求当班人员核查执行主体、主机和批准记录。",
    "Sigma 规则规范 2.x，Windows Security 事件，支持本地字段映射的 Sigma 转换工具和隔离日志后端。演练只使用离线事件副本。",
    String.raw`title: Windows Security Audit Log Cleared
id: 9b713af6-d269-47b4-89b2-20e91cf4b2c1
status: test
description: 检查 Windows 安全日志清除事件及其变更记录
references:
  - https://learn.microsoft.com/en-us/previous-versions/windows/it-pro/windows-10/security/threat-protection/auditing/event-1102
logsource:
  product: windows
  service: security
detection:
  # 数值类型需与转换后端的字段映射一致
  selection:
    EventID: 1102
  condition: selection
falsepositives:
  - 已批准的实验室维护活动
level: high`,
    "保存为 win-log-cleared.yml。先确认后端将 product 和 service 映射到 Windows Security 数据源。在隔离库准备四条合成记录，即 Windows Security 的 1102 与 4624、Windows System 的 1102，以及其他产品的 Security 1102。",
    "只命中 Windows Security 的 1102。高优先级代表需要及时调查，单条事件不能判定行为意图。",
    "本次 SQLite 转换只生成 EventID = 1102 条件。为含 Product、Channel 和整数 EventID 列的测试表建立受限视图，执行 CREATE VIEW win_security AS SELECT * FROM events WHERE Product='windows' AND Channel='Security'。把 sqliteBackend 实例的 table 属性设为 win_security 再转换。核对查询读取视图，并确认命中从 3 条降至 1 条。",
    "字段名错配会导致漏报。先影子运行并与变更单比对，保留已批准维护的审计证据。误报异常时撤回新规则版本，继续保留原始日志。禁止通过清除真实日志制造样本。",
    "https://sigmahq.io/sigma-specification/specification/sigma-rules-specification.html"
  ],
  [
    "在 Terraform 中声明对象存储的公共访问限制",
    "hcl",
    "以公有云实验区的全新 S3 日志桶为例，明确声明四项公共访问限制，便于在合并前检查计划差异。",
    "Terraform 1.6 至 1.x、HashiCorp AWS Provider 6.x。使用无状态的隔离目录、可信提供程序镜像和已审核且包含本机平台校验值的 .terraform.lock.hcl。AWS 为可替换的公有云示例。",
    String.raw`terraform {
  required_version = ">= 1.6.0, < 2.0.0"
  required_providers {
    aws = {
      source  = "hashicorp/aws"
      version = "~> 6.0"
    }
  }
}

provider "aws" {
  region = "us-west-2"
}

resource "aws_s3_bucket" "lab" {
  bucket_prefix = "shop-lab-audit-"
  force_destroy = false
  # 用非敏感标签关联服务、环境和责任组
  tags = {
    Service     = "orders"
    Environment = "shop-lab"
    OwnerTeam   = "platform"
  }
}

# 限制公开 ACL 和公共桶策略，另行审查身份授权
resource "aws_s3_bucket_public_access_block" "lab" {
  bucket                  = aws_s3_bucket.lab.id
  block_public_acls       = true
  ignore_public_acls      = true
  block_public_policy     = true
  restrict_public_buckets = true
}`,
    "保存为 main.tf。在已配置可信源的隔离目录执行 terraform init -backend=false -lockfile=readonly，再执行 terraform validate。初始化可能下载插件，校验和不匹配时暂停并复核来源。基础校验无需创建资源。另可在 Terraform 1.7 及以上用 mock_provider 与 command = plan 测试配置断言。",
    "插件安装完成且配置有效时，validate 报告配置有效。静态检查不会确认云端实际权限，也不会创建存储桶。",
    "本次在隔离目录用模拟 AWS 提供程序核对四项公共访问限制、force_destroy 与三个标签。将副本的 block_public_acls 改为 false，确认断言失败。仅在另外获授权的云沙箱中审查真实 terraform plan。空状态下只应有两个新增资源、四个限制项均为 true，且无销毁或替换。检查服务、环境和责任组标签能否对应资产台账。对已有环境应独立核对实际桶策略和有效访问范围。",
    "同一桶不应由多个模块管理相同限制。生产还需单独评估加密、保留期、账户授权和地域。异常时暂停应用并修复访问主体授权，保留公共访问限制和数据，避免直接销毁资源。",
    "https://registry.terraform.io/providers/hashicorp/aws/latest/docs/resources/s3_bucket_public_access_block"
  ],
  [
    "用 Ansible 收紧本地演练报告目录",
    "yaml",
    "在专用工作目录中将报告目录设为仅当前用户可访问，演示变更预览、拒绝异常路径及重复执行验证。",
    "Linux、ansible-core 2.16+、与该版本兼容的 Python 3 及 /usr/bin/id。先用 locale charmap 确认控制端当前区域使用 UTF-8，再用 ansible-playbook --version 核实解释器。使用普通用户和该用户独占的空白练习目录，运行对象固定为 localhost。",
    String.raw`---
- name: 限制本地实验报告目录权限
  hosts: localhost
  connection: local
  gather_facts: false
  become: false
  vars:
    report_dir: "{{ playbook_dir }}/shop-lab-reports"
  tasks:
    - name: 在预演和实际执行中读取当前有效 UID
      ansible.builtin.command:
        argv: ["/usr/bin/id", "-u"]
      register: actor
      check_mode: false  # 仅此只读命令在预演时也运行
      changed_when: false

    - name: 获取路径元数据，不跟随符号链接
      ansible.builtin.stat:
        path: "{{ report_dir }}"
        follow: false
        get_checksum: false
        get_mime: false
        get_attributes: false
      register: before

    - name: 仅允许新目录或当前用户已有的普通目录
      ansible.builtin.assert:
        that:
          - (actor.stdout | int) > 0
          - >-
            not before.stat.exists or
            (before.stat.isdir and not before.stat.islnk
            and before.stat.uid == (actor.stdout | int))

    - name: 只修改目录自身，保留子项原属性
      ansible.builtin.file:
        path: "{{ report_dir }}"
        state: directory
        mode: "0700"
        follow: false
        recurse: false`,
    "保存为 reports.yml，执行 ansible-playbook -i localhost, reports.yml --syntax-check，再运行 ansible-playbook -i localhost, reports.yml --check --diff。localhost 后的逗号用于声明内联清单。",
    "普通用户运行且目录不存在时，预演报告 1 项将变更，不创建目标目录。以 root 运行、路径被普通文件或符号链接占用、既有目录属于其他用户时，应在权限变更前停止。",
    "在独占、可丢弃的实验目录中确认预览后，可执行 ansible-playbook -i localhost, reports.yml。用 stat -c '%u %a' shop-lab-reports 核对属主与 id -u 一致且权限为 700，再次预演和实际执行均应显示 changed=0。对已有目录单独测试从 0755 收紧到 0700，核对其子文件权限保持不变。UID 比较使用数值。",
    "检查路径和修改权限分两步执行，必须保持父目录独占，防止检查后路径被替换。0700 会影响组内共享读取。变更前记录属主、访问控制列表和权限，确认日志转运链路。回退时按审批记录恢复权限和访问控制列表。若为新建目录，先核对是否已有业务数据。",
    "https://docs.ansible.com/projects/ansible/latest/collections/ansible/builtin/file_module.html"
  ]
];
