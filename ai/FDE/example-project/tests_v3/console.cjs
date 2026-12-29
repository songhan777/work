/* Writes synthetic records to a disposable, loopback-only V3 stack. No request interception. */
'use strict';
const { chromium } = require('playwright');
const assert = require('node:assert/strict');
const { randomBytes } = require('node:crypto');

async function run() {
  const { ADMIN_PASSWORD, FDE_TEST_URL, FDE_TEST_WRITE, FDE_BROWSER } = process.env;
  if (!ADMIN_PASSWORD || !FDE_TEST_URL || FDE_TEST_WRITE !== '1') {
    throw Error('请向隔离测试进程传入 ADMIN_PASSWORD、FDE_TEST_URL 和 FDE_TEST_WRITE=1');
  }
  const url = new URL(FDE_TEST_URL);
  assert(['127.0.0.1','localhost','[::1]'].includes(url.hostname) &&
    ['http:','https:'].includes(url.protocol) && url.href === url.origin + '/',
    '仅允许本机隔离测试服务根地址');
  // Credentials are sent only to the origin above. Avoid passing application secrets to Chrome.
  const env = Object.fromEntries(Object.entries(process.env).filter(([key]) =>
    !/secret|password|token|api_key|database_url|redis_url|webhook|auth/i.test(key)));
  const browser = await chromium.launch({
    headless:true, env, ...(FDE_BROWSER === 'chromium' ? {} : {channel:'chrome'})
  });
  const done = [], errors = [];
  const nonce = randomBytes(5).toString('hex');
  const loginName = 'member_' + nonce;
  const memberPassword = randomBytes(18).toString('hex') + 'A9!';
  const title = '海棠差旅制度 ' + nonce;
  const summary = '复核海棠差旅电子行程单 ' + nonce;
  const text = '海棠差旅报销需要发票和行程单，返程后十个工作日内提交。';
  const q = '海棠差旅报销需要哪些材料？';
  const step = name => { done.push(name); console.log('ok', name); };
  let position = '启动';
  try {
    const page = await browser.newPage({viewport:{width:1430,height:910}, locale:'zh-CN'});
    page.setDefaultTimeout(20000);
    page.on('pageerror', err => errors.push(err.name));
    page.on('request', req => {
      if (/^https?:/.test(req.url()) && new URL(req.url()).origin !== url.origin) errors.push('非同源请求');
    });
    const el = s => page.locator(s);
    const nav = async name => {
      if (await el('#menu').isVisible()) await page.click('#menu');
      await page.click('[data-page="' + name + '"]');
      if (name !== 'chat') await page.waitForSelector('#reload:enabled');
    };
    const login = async (username, password) => {
      await page.fill('#tenant','beichen');
      await page.fill('#username',username);
      await page.fill('#password',password);
      await page.click('#connect');
      await page.waitForSelector('#workspace:visible');
      assert.equal(await el('#who').textContent(),username);
    };
    const logout = async () => {
      if (await el('#menu').isVisible()) await page.click('#menu');
      await page.click('#logout');
      await page.waitForSelector('#welcome:visible');
      assert.equal(await el('#messages').textContent(),'');
      assert.equal(await el('#records').textContent(),'');
      assert.equal(await page.evaluate(() => localStorage.length + sessionStorage.length),0);
    };
    const confirm = async () => {
      await page.click('#confirm');
      await page.waitForSelector('#popup', {state:'hidden'});
    };
    const row = t => el('#records tbody tr').filter({hasText:t}).first();
    const narrow = async () => {
      const overflow = await page.evaluate(() => document.documentElement.scrollWidth - innerWidth);
      assert(overflow <= 1,'页面横向溢出');
    };
    position = '登录';
    await page.goto(url.href, {waitUntil:'domcontentloaded'});
    await login('admin', ADMIN_PASSWORD);
    step('管理员登录');
    position = '概览';
    await nav('stats');
    await page.waitForSelector('.metric');
    assert.equal(await el('.metric').count(),4);
    assert(await el('#action').isVisible());
    step('运行概览和模型检查入口');
    position = '成员';
    await nav('users');
    await page.click('#action');
    await page.fill('#newName',loginName);
    await page.fill('#newPassword',memberPassword);
    await page.selectOption('#userRole','member');
    await confirm();
    await row(loginName).waitFor();
    step('创建同部门普通成员');
    position = '文档';
    await nav('docs');
    await page.click('#action');
    await page.fill('#subject',title);
    await page.setInputFiles('#file',{name:'expense.txt',mimeType:'text/plain',buffer:Buffer.from(text,'utf8')});
    await confirm();
    await row(title).waitFor();
    await row(title).getByText('可用',{exact:true}).waitFor({timeout:160000});
    await page.fill('#filter','unmatched-' + nonce);
    await page.waitForSelector('#records .empty');
    await page.fill('#filter',title);
    await row(title).waitFor();
    await narrow();
    step('上传 UTF-8 文件、Worker 发布、列表筛选');
    await logout();
    position = '普通成员';
    await login(loginName,memberPassword);
    assert(await el('[data-page="users"]').isHidden());
    await nav('docs');
    await row(title).waitFor();
    assert(await el('#action').isHidden());
    assert.equal(await row(title).locator('button').count(),0);
    step('普通成员不可见上传、撤下和成员管理');
    position = '流式问答';
    await nav('chat');
    await page.fill('#question',q);
    const response = page.waitForResponse(r => r.url() === url.origin + '/api/chat',{timeout:180000});
    await page.click('#ask');
    const chat = await response;
    assert.equal(chat.status(),200);
    assert.match(chat.headers()['content-type'],/text\/event-stream/);
    await page.waitForSelector('.votes',{timeout:180000});
    const source = el('.citations details').filter({hasText:title}).first();
    await source.locator('summary').click();
    assert.match(await source.locator('.quote').innerText(),/海棠差旅报销需要发票和行程单/);
    assert((await el('.answer').innerText()).trim().length > 0);
    step('SSE 问答、引用版本与上传原文');
    position = '反馈与历史';
    await el('.votes').getByText('有帮助',{exact:true}).click();
    await page.waitForSelector('.votes [aria-pressed="true"]');
    await page.click('#new');
    await el('#recents button').filter({hasText:q}).first().click();
    await page.waitForSelector('.votes [aria-pressed="true"]');
    await source.waitFor();
    step('反馈保存与重开历史会话');
    position = '申请工单';
    await page.click('#help');
    await page.fill('#summary',summary);
    await confirm();
    await row(summary).getByText('待审核',{exact:true}).waitFor();
    assert.equal(await row(summary).locator('button').count(),0);
    await logout();
    step('成员申请、无自审控件、退出清空身份数据');
    position = '移动端';
    await page.setViewportSize({width:360,height:780});
    await narrow();
    await login('admin',ADMIN_PASSWORD);
    await nav('tickets');
    await row(summary).getByText('批准',{exact:true}).click();
    assert((await el('#fields').innerText()).includes(summary));
    await confirm();
    await row(summary).getByText('已批准',{exact:true}).waitFor();
    assert((await row(summary).locator('[data-label="下游投递"]').innerText()).includes('—') === false);
    await narrow();
    step('360 像素宽度下完成跨账号审批、投递状态显示');
    position = '审计';
    await nav('audit');
    await row('approved').waitFor();
    await narrow();
    step('审计记录与移动端布局');
    position = '撤下';
    await nav('docs');
    await row(title).getByText('撤下',{exact:true}).click();
    await confirm();
    await row(title).getByText('已撤下',{exact:true}).waitFor();
    step('撤下刚上传的合成制度');
    await logout();
    position = '历史引用失效';
    await login(loginName,memberPassword);
    await page.click('#menu');
    await el('#recents button').filter({hasText:q}).first().click();
    await el('.answer').filter({hasText:'引用已失效'}).waitFor();
    assert.equal(await el('.citations').count(),0);
    await narrow();
    await logout();
    step('撤下后重新登录，历史会话不再提供旧引文');
    assert.deepEqual(errors,[]);
    console.log(JSON.stringify({ok:true,checks:done.length,browser:browser.version()}));
  } catch (e) {
    // Do not include request payloads, HTML snapshots or sensitive form values in CI logs.
    throw Error('联调失败，阶段 ' + position + '，已完成 ' + done.length + ' 项，错误类型 ' + e.name);
  } finally { await browser.close(); }
}
run().catch(e => { console.error(e.message); process.exitCode = 1; });
