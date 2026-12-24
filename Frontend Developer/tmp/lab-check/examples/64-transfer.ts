// 前端算法技术手册  07.2  Worker 转移与版本校验
// 追踪缓冲区所有权，逐项扫描最高分，并检查计算完成时结果是否还属于当前查询。
// 时间 O(n)    空间 O(1) 附加
// 模拟转移一个独占的 ArrayBuffer。缓冲区原有 4n 字节，转移时只交接所有权。Worker 扫描 n 项，只保存最佳下标，同分取第一个。忽略启动与排队耗时。
// 以下为界面输入，代码函数接收解析后的参数。
// 分数数组  6 4 9 9 3    1–14 个整数，范围 −99 至 99
// 发送版本  3    1–999
// 回包时版本  3    不小于发送版本

// 独占缓冲。主线程交出所有权后，旧视图失效
function send(w: Worker, rev: number,
              buf: ArrayBuffer) {
  w.postMessage({ rev, buf }, [buf])
}
// Worker 收到消息后的处理函数
function scan(rev: number, buf: ArrayBuffer) {
  const a = new Float32Array(buf)
  let best = -1
  for (let i = 0; i < a.length; i++)
    if (best < 0 || a[i] > a[best]) best = i
  return { rev, best } // 只发回版本和下标
}
// 主线程收到结果时
function accept(current: number,
                r: { rev: number, best: number }) {
  return current === r.rev ? r.best : null
}

export { send, scan, accept }
