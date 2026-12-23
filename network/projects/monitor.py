"""对本机教学服务连续测量五次，2xx 且响应正文完整计为成功。"""
import argparse
from http.client import HTTPConnection, HTTPException
from statistics import median
from time import perf_counter, sleep

parser = argparse.ArgumentParser(description=__doc__)
parser.add_argument("path", choices=("/api", "/missing"), nargs="?", default="/api")
path = parser.parse_args().path
samples = 5
times = []
for attempt in range(samples):
    conn = HTTPConnection("127.0.0.1", 9126, timeout=2)
    start = perf_counter()
    try:
        conn.connect()
        connected = perf_counter()
        conn.request("GET", path)
        res = conn.getresponse()
        res.read()
        elapsed = (perf_counter() - start) * 1000
        if 200 <= res.status < 300:
            times.append(elapsed)
        print(res.status, f"TCP {(connected-start)*1000:.2f} ms",
              f"总计 {elapsed:.2f} ms")
    except (OSError, HTTPException) as error:
        print("失败", type(error).__name__)
    finally:
        conn.close()
    if attempt + 1 < samples:
        sleep(1)

print(f"样本数 {samples}，成功 {len(times)}，失败 {samples-len(times)}，成功率 {len(times)/samples:.0%}")
if times:
    print(f"成功请求耗时中位数 {median(times):.2f} ms")
