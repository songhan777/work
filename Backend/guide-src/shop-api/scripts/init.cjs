const fs = require('node:fs');
const key = () => require('node:crypto').randomBytes(32).toString('hex');
const password = key();
fs.writeFileSync('.env', fs.readFileSync('.env.example','utf8')
  .replace('POSTGRES_PASSWORD=', 'POSTGRES_PASSWORD=' + password)
  .replace('DATABASE_URL=', 'DATABASE_URL=postgresql://shop:' + password + '@127.0.0.1:55432/shop')
  .replace('JWT_SECRET=', 'JWT_SECRET=' + key()), {flag:'wx',mode:0o600});
console.log('已生成本地 .env，请勿提交');
