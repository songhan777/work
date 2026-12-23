# 显式调用 curl.exe，兼容将 curl 解析为其他命令的 Windows PowerShell。
foreach ($route in 'api', 'missing') {
    curl.exe -sS -i --max-time 3 --noproxy 127.0.0.1 -w '\nstatus=%{http_code} time=%{time_total}s\n' "http://127.0.0.1:9126/$route"
}
