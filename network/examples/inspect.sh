#!/bin/sh
# -i 同时展示响应头与正文。-w 在传输结束后显示元数据。
for route in api missing
do
  curl -sS -i --max-time 3 --noproxy 127.0.0.1 \
    -w '\nstatus=%{http_code} time=%{time_total}s\n' \
    "http://127.0.0.1:9126/$route"
done
