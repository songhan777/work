// 前端算法技术手册  03.4  分片上传与断点续传
// 模拟上传中途断线。根据服务端 HEAD 返回的偏移续传，比较本地确认与真实落盘量。
// 时间 O(⌈B/S⌉ + 1) 次请求    空间 O(1) 进度状态
// B 是文件大小，S 是分片上限。假设一次断线，其余 PATCH 都完整接收。以 MiB 为单位模拟 tus 的单写者，不计传输缓冲，实际协议使用字节。
// 以下为界面输入，代码函数接收解析后的参数。
// 文件大小（MiB）  13    0–100
// 分片上限（MiB）  5    1–100
// 断线时已落盘（MiB）  7    0 表示不断线，不能大于文件大小

function* upload(size: number, chunk: number,
                 cut: number) {
  let pos = 0, disk = 0
  yield { method: 'HEAD', pos }
  while (pos < size) {
    const end = Math.min(size, pos + chunk)
    yield { method: 'PATCH', pos, end }
    if (cut > pos && cut <= end) {
      disk = cut       // 已落盘，确认包未到达
      pos = disk       // 重连后 HEAD 的结果
      yield { method: 'HEAD', pos }
    } else {
      disk = end
      pos = disk
      yield { method: '204', pos }
    }
  }
  return pos
}

export { upload }
