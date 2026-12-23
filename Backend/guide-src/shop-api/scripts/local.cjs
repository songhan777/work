// 所有实验脚本都先验证目标，避免误用当前终端里遗留的其他环境配置。
if (require('node:fs').existsSync('.env')) process.loadEnvFile('.env');
const { NODE_ENV, DATABASE_URL, JWT_SECRET, PORT = '3000' } = process.env;
if (!['development', 'test'].includes(NODE_ENV))
  throw Error('实验脚本只允许 development 或 test');
let url;
try { url = new URL(DATABASE_URL); }
catch { throw Error('请先配置本地 DATABASE_URL'); }
if (!['postgresql:', 'postgres:'].includes(url.protocol) ||
    !['localhost', '127.0.0.1', '[::1]'].includes(url.hostname) ||
    url.searchParams.has('host') || url.pathname.length < 2)
  throw Error('实验脚本只允许使用本机 PostgreSQL 实验库');
if (!JWT_SECRET || Buffer.byteLength(JWT_SECRET) < 32)
  throw Error('本地 JWT_SECRET 至少需要 32 字节');
if (!/^[1-9]\d{0,4}$/.test(PORT) || Number(PORT) > 65535)
  throw Error('PORT 应为 1 到 65535 之间的整数');
module.exports = { api: 'http://127.0.0.1:' + PORT };
