// The build verifies each captured sample against the exact text used by the guest.
const linuxEvidence=JSON.parse(read('linux-verification.json'));
const validationRows=[
 ['日志汇总','Windows · Python 3.12.16','验证正常和损坏记录。重复键、超长行及异常结构按坏行处理。'],
 ['资产巡检','Windows · Python 3.12.16','验证日期边界、空字段和异常 CSV。缺列或重复资产时整批中止，无部分报告。'],
 ['文件权限','Linux · Bash 5.2.15、Coreutils 9.1','普通用户核对系统文件，返回 0。测试副本有不当写权限时返回 1，遇符号链接时返回 2。'],
 ['响应头','Windows · NGINX 1.30.9','nginx -t 通过。回环请求得到 200 与 404，JSON、类型和三个响应头均符合预期。'],
 ['内核审计','Linux · auditd 3.0.9','成功加载规则。原地写入、权限变更、原子替换和替换后再写均有独立审计事件。核实 lost 为 0，定向撤销成功。'],
 ['主机防火墙','Linux · nftables 1.0.6','独立网络命名空间实测。IPv4 与 IPv6 下 19443 仅接受回环连接，19444 对照端口保持可达。撤回后连通性恢复。'],
 ['容器权限','Linux · Docker 27.5.1、BusyBox 1.37','原脚本验证 UID、能力集、权限提升限制和只读根挂载。另验 GID、仅有 lo 和进程上限 32。错误 UID 副本返回 1，容器已移除。'],
 ['网络策略','Linux · K3s v1.32.9+k3s1','4 个来源、2 个端口、3 个阶段，每项复测两轮，共 48 个连通性结果。只有同命名空间的网关能连接 8080，独立监控也被拦截。'],
 ['访问授权','Linux · K3s v1.32.9+k3s1','服务端预检未写入对象。临时服务账户实际读取指定配置依次返回 403、200、403。列表、其他配置、Secret 及跨命名空间读取均为 403。'],
 ['发布检查','Linux · Bash、Python 3.11.2 与 3.12.16','验证脚本在虚拟机与指定容器内各检查 19 组输入，均放行 1 组、拒绝 18 组。测试程序按退出码调用打包预览，未验证 GitLab 平台调度。'],
 ['审计告警','Windows · Prometheus 3.5.1','实际抓取本机模拟端点，验证等待、触发与解除。另有 4 组审计规则单测，订单告警与通知见第 4 章。'],
 ['日志检索','Linux · Elasticsearch 8.19.2','相邻窗口计数为 2 和 1。加入干扰事件和拒绝越权写入后，首窗口两次复查均为 2，无分片失败。匿名访问返回 401，越权写入和跨索引读取均为 403。未操作 Kibana 界面。'],
 ['日志检测','Linux · pySigma 2.0.0、SQLite 后端 1.1.3','实际转换并在 SQLite 3.40.1 执行。仅按事件号命中 3 条，限定 Windows Security 来源后只命中目标 1 条。'],
 ['存储配置','Linux · Terraform 1.14.7、AWS Provider 6.30.0','格式、离线初始化和 validate 通过。用模拟提供程序执行计划断言，关闭一项公共访问限制的副本被拒绝。未访问云账户或执行 apply。'],
 ['目录权限','Linux · ansible-core 2.17.14','完整剧本预演、执行和幂等复验通过。已有目录从 0755 收紧至 0700，子文件保持 0644。四种不安全输入均在修改前停止。']
];
function sampleChecks(){
 if(validationRows.length!==examples.length)throw Error('Missing example verification');
 return info('sample-tests','隔离实测记录 · 15 份示例',
 '<p>表中 11 份 Linux 示例从手册代码块提取，于 2026 年 12 月 22 日在断网的 QEMU 虚拟机中运行。系统为 Debian 12，内核为 6.1.0-50-amd64，使用 cgroup v2 和临时磁盘。其余 4 份保留 Windows 实测结果。点击示例名称可查看验证方法。Linux 输出包含测试脚本的断言结果，时间和进程号仅代表当次运行。</p>'+
 table('按示例或工具筛选','示例|运行环境|实测结果与范围',validationRows.map(([title,env,result],i)=>[A('code-'+(i+1),pad(i+1)+' '+esc(title)),env,result]),['18%','26%','56%'],[0])+
 note('测试环境本身也要检查','首轮精简镜像缺少 UTF-8 区域数据，Ansible 在执行任务前退出。补齐后重新验证了完整剧本。另有两次试验因审计服务未启动或过早停止，内核审计队列溢出。复测时让 auditd 持续接收事件，在虚拟机上将审计队列上限设为 8,192。Kubernetes 和主机两组复测结束时，累计丢失数 lost 和待处理数 backlog 均为 0。生产容量应按实际事件速率及峰值时长评估。')+
 link('ops-rules','查看订单、审计告警与通知测试'))
}
function linuxResult(n,src){
 const e=linuxEvidence[n];
 if(!e){
  if(validationRows[n-1][1].startsWith('Linux'))throw Error('Missing Linux evidence for '+n);
  return '';
 }
 if(e.sha256!==sha256(src.replace(/\r\n?/g,'\n')))throw Error('Repeat Linux verification for changed sample '+n);
 const heading='<b>Linux 实测 · '+esc(validationRows[n-1][1].replace(/^Linux · /,''))+'</b>';
 const body='<samp>'+esc(e.observations.join('\n'))+'</samp>';
 const matrix=n===8?table('策略生效时的新连接','Pod 来源|TCP 8080|TCP 8081',[
   ['shop-lab / gateway','允许','拒绝'],['shop-lab / buyer','拒绝','拒绝'],['shop-lab / monitor','拒绝','拒绝'],['shop-external / gateway','拒绝','拒绝']
 ],['53%','23%','24%'])+'<p>单节点 K3s 使用 Flannel host-gw、内置网络策略控制器和 containerd 2.1.4-k3s1.32。策略加载前和撤销后，8 条路径都可达。策略生效时，节点发起的 HTTP 就绪探针仍成功，独立监控 Pod 的连接却失败。上线时需单独核对采集端最近一次抓取。</p>':'';
 return matrix+'<div class="lab-evidence" data-sample="'+n+'" data-sha256="'+e.sha256+'">'+heading+body+'<small>隔离测试输出节选　·　'+A('sample-tests','查看全部验证记录')+'</small></div>';
}
