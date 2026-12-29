/* Run only with the explicit test variables inside an isolated environment. */
'use strict';
const fs = require('node:fs');
const path = require('node:path');
const { spawnSync } = require('node:child_process');
const app = path.resolve(__dirname, '../FDE/example-project');
const result = spawnSync(process.execPath, ['tests_v3/console.cjs'], {
  cwd: app, encoding: 'utf8', timeout: 360000, windowsHide: true,
});
if (result.stdout) process.stdout.write(result.stdout);
if (result.stderr) process.stderr.write(result.stderr);
if (result.error || result.status !== 0) throw Error('工作台回归失败，未更新记录');
const {ok, checks, browser} = JSON.parse(result.stdout.trim().split(/\r?\n/).at(-1));
if (!ok || !Number.isInteger(checks) || checks < 12 || !browser) throw Error('工作台测试记录不完整');
fs.writeFileSync(path.join(__dirname, 'console-test.json'), JSON.stringify({ok, checks, browser}) + '\n');
