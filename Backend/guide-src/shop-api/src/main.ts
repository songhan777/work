import 'reflect-metadata';
import 'dotenv/config';
import { randomUUID } from 'node:crypto';
import {
  BadRequestException, Body, CanActivate, Controller, ExecutionContext,
  Get, Headers, HttpCode, Injectable, Module, Param, ParseUUIDPipe,
  Post, Req, ServiceUnavailableException, UnauthorizedException, ValidationPipe
} from '@nestjs/common';
import { APP_GUARD, NestFactory, Reflector } from '@nestjs/core';
import { JwtModule, JwtService } from '@nestjs/jwt';
import type { Request, Response, NextFunction } from 'express';
import { Db } from './db';
import { CreateOrderDto, OrdersService } from './orders.service';

type AuthRequest = Request & { userId: string };
// 仅对明确标记的健康检查免除登录。其他控制器方法默认需要身份。
const PublicHealth = Reflector.createDecorator<boolean>();
const secret = process.env.JWT_SECRET;
if (!secret || Buffer.byteLength(secret) < 32 || !process.env.DATABASE_URL)
  throw Error('需要 DATABASE_URL 和至少 32 字节的 JWT_SECRET');

@Injectable()
class AuthGuard implements CanActivate {
  constructor(private jwt: JwtService, private db: Db,
              private reflector: Reflector) {}
  async canActivate(ctx: ExecutionContext) {
    if (this.reflector.get(PublicHealth, ctx.getHandler()) === true) return true;
    const req = ctx.switchToHttp().getRequest<AuthRequest>();
    const deny = (): never => {
      ctx.switchToHttp().getResponse<Response>().setHeader('WWW-Authenticate', 'Bearer');
      throw new UnauthorizedException();
    };
    const token = req.headers.authorization?.match(/^Bearer (\S+)$/i)?.[1];
    if (!token) return deny();
    try {
      const payload = await this.jwt.verifyAsync<{exp?: unknown; sub?: unknown}>(token, {
        algorithms: ['HS256'], issuer: 'shop-api', audience: 'shop-web'
      });
      if (typeof payload.exp !== 'number' || typeof payload.sub !== 'string' ||
          !/^[0-9a-f]{8}(-[0-9a-f]{4}){3}-[0-9a-f]{12}$/i.test(payload.sub))
        throw Error('claims');
      req.userId = payload.sub;
    } catch { return deny(); }
    // 先确认主体仍存在。数据库异常不应当成凭据错误。
    const user = await this.db.user.findUnique({
      where: { id: req.userId }, select: { id: true }
    });
    if (!user) return deny();
    return true;
  }
}

@Controller()
class Api {
  constructor(private orders: OrdersService, private db: Db) {}

  @PublicHealth(true)
  @Get('health/live') live() { return { ok: true }; }

  @PublicHealth(true)
  @Get('health/ready') async ready() {
    try {
      await this.db.$queryRaw`SELECT 1 FROM "Order" LIMIT 1`;
      return { ok: true };
    } catch { throw new ServiceUnavailableException(); }
  }

  @Get('orders/:id')
  detail(@Req() req: AuthRequest, @Param('id', ParseUUIDPipe) id: string) {
    return this.orders.getMine(req.userId, id);
  }

  @Post('orders') @HttpCode(201)
  create(@Req() req: AuthRequest, @Headers('idempotency-key') key: string,
         @Body() dto: CreateOrderDto) {
    if (!key || !/^[a-zA-Z0-9_-]{8,80}$/.test(key))
      throw new BadRequestException('请传入 8 至 80 位幂等键');
    return this.orders.create(req.userId, key, dto);
  }
}

@Module({
  imports: [JwtModule.register({ secret })], controllers: [Api],
  providers: [Db, OrdersService, { provide: APP_GUARD, useClass: AuthGuard }]
})
class AppModule {}

async function bootstrap() {
  const app = await NestFactory.create(AppModule);
  // 在守卫和参数校验前设置，拒绝请求和成功请求都不能被缓存。
  app.use('/orders', (_req: Request, res: Response, next: NextFunction) => {
    res.setHeader('Cache-Control', 'no-store');
    next();
  });
  app.use((req: Request, res: Response, next: NextFunction) => {
    const requestId = randomUUID(), start = performance.now();
    res.setHeader('X-Request-Id', requestId);
    res.on('finish', () => {
      const route = (req.route as {path?: unknown} | undefined)?.path;
      console.log(JSON.stringify({
        requestId, method: req.method, route: typeof route === 'string' ? route : 'unknown',
        status: res.statusCode, durationMs: Math.round(performance.now() - start)
      }));
    });
    next();
  });
  app.useGlobalPipes(new ValidationPipe({
    whitelist: true, forbidNonWhitelisted: true, transform: true
  }));
  app.enableShutdownHooks();
  await app.listen(Number(process.env.PORT || 3000), process.env.HOST || '127.0.0.1');
}
void bootstrap();
