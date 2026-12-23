// 在 Node.js 18+ 或本地 HTTP 示例首页的浏览器控制台中执行。
async function load(path) {
  const response = await fetch("http://127.0.0.1:9126" + path, {
    signal: AbortSignal.timeout(3000)
  });
  // 对于 404 这类 HTTP 错误，fetch 仍会返回一个 Response。
  if (!response.ok) throw new Error("HTTP " + response.status);
  const data = await response.json();
  console.log(response.status, data.message);
}

async function run() {
  for (const path of ["/api", "/missing"]) {
    try {
      await load(path);
    } catch (error) {
      console.log(path, error.message);
    }
  }
}
run();
