require('./local.cjs');
const jwt = new (require('@nestjs/jwt').JwtService)({ secret:process.env.JWT_SECRET });
const token = jwt.sign({ sub:'00000000-0000-4000-8000-000000000001', role:'USER' },
  { algorithm:'HS256', issuer:'shop-api', audience:'shop-web', expiresIn:'10m' });
if (require.main === module) console.log(token);
module.exports = token;
