// Run from a trusted checkout with Node, Python 3.10+ and Bash 4+.
// node guide-src/check-local.cjs  (add --source to check before rebuilding)
'use strict';
const assert = require('node:assert/strict');
const { spawnSync } = require('node:child_process');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');
const read = file => fs.readFileSync(path.resolve(__dirname, file), 'utf8').replace(/\r\n/g, '\n');
const source = JSON.parse(vm.runInNewContext(read('examples.js') +
  '\nJSON.stringify(examples.slice(0, 7).map(entry => entry[4]))'));
assert.equal(source.length, 7);
const srcOnly = process.argv.includes('--source');
const html = srcOnly ? '' : read('../network-security-expert-guide.html');
const code = source.map((expected, i) => {
  if (srcOnly) return expected;
  const sections = html.split('id="code-' + (i + 1) + '"');
  assert.equal(sections.length, 2, 'missing or repeated code-' + (i + 1));
  const block = sections[1].split('</details>')[0].match(/<code>([\s\S]*?)<\/code>/);
  assert.ok(block);
  const text = block[1].replace(/<\/?span\b[^>]*>/g, '').replaceAll('&lt;', '<')
    .replaceAll('&gt;', '>').replaceAll('&quot;', '"').replaceAll('&#39;', "'").replaceAll('&amp;', '&');
  assert.equal(text, expected, 'rebuild required for code-' + (i + 1));
  return text;
});
console.log(srcOnly ? 'Examples 1-7 from source only' : 'Examples 1-7 from HTML, matched source');
const bundled = path.resolve(path.dirname(process.execPath), '../../python/python.exe');
const gitBash = path.join(process.env.ProgramFiles || 'C:/Program Files', 'Git/bin/bash.exe');
const python = process.env.PYTHON || (fs.existsSync(bundled) ? bundled : 'python3');
const bash = process.env.BASH_EXE || (fs.existsSync(gitBash) ? gitBash : 'bash');
function run(exe, args, input, env = {}, status = 0) {
  const result = spawnSync(exe, args, {
    input, cwd: __dirname, encoding: 'utf8', timeout: 15000,
    env: { ...process.env, BASH_ENV: '', ENV: '', ...env }
  });
  if (result.error) throw result.error;
  assert.equal(result.status, status, exe + ' returned ' + result.status + '\n' + result.stderr);
  return result.stdout.replace(/\r\n/g, '\n').trimEnd();
}
const py = (s, status) => run(python, ['-I', '-B', '-X', 'utf8', '-'], s, {}, status);
const shell = (s, env, status, args = []) => run(bash, ['--noprofile', '--norc', ...args], s, env, status);
console.log(py('import sys; print(sys.version); assert sys.version_info >= (3,10)'));
assert.deepEqual(JSON.parse(py(code[0])), { failures: { orders: 2 }, rejected: 1 });
py(code[0] + String.raw`
assert summarize(sample + ['{}']) == ({"orders": 2}, 2)
assert summarize([s.replace('fail','pass') for s in sample]) == ({}, 1)
valid = '{"service":"cart","result":"fail"}'
assert summarize([valid.ljust(8192)]) == ({"cart": 1}, 0)
for item in [valid.ljust(8193), None, 1, '[]', '{}', 'null', 'broken',
             valid.replace('cart','unknown'), valid.replace('fail','unknown'),
             valid[:-1] + ',"result":"pass"}', valid[:-1] + ',"x":NaN}',
             valid[:-1] + ',"x":Infinity}', '['*1800 + ']'*1800]:
    assert summarize([item]) == ({}, 1), repr(item)[:80]
`);
console.log('01 PASS Python JSON counts, boundaries, duplicates and rejected inputs');
assert.equal(py(code[1]), 'orders-02 缺责任人、备份超期\norders-03 日期异常\n待复核 2');
function inventory(rows, status) {
  const sample = code[1].replace(/rows = """[\s\S]*?"""/, 'rows = """' + rows + '\n"""');
  assert.notEqual(sample, code[1]);
  return py(sample, status);
}
const header = 'asset,owner,backup_day';
for (const [date, note] of [
  ['2026-01-15', ''], ['2026-01-14', ''], ['2026-01-13', '备份超期'],
  ['2026-01-16', '日期在未来'], ['2026-02-30', '日期异常'], ['20260115', '日期异常'], ['', '日期异常']
]) {
  const actual = inventory(header + '\na,"team, a",' + date);
  assert.equal(actual, note ? 'a ' + note + '\n待复核 1' : '待复核 0');
}
for (const rows of ['asset,team,backup_day\na,t,2026-01-15', header,
  ...['b,t', 'b,t,2026-01-15,extra', 'a,t,2026-01-15', '/invalid,t,2026-01-15', 'b,"unclosed']
    .map(last => header + '\na,,2026-01-10\n' + last)]) {
  assert.equal(inventory(rows, 1), '', 'must reject invalid CSV without partial output');
}
console.log('02 PASS Python CSV dates, empty cells, malformed rows and atomic report');

console.log('Bash ' + shell('echo "$BASH_VERSION"; (( BASH_VERSINFO[0] >= 4 ))'));
for (const i of [2, 6]) shell(code[i], {}, 0, ['-n']);
// Use ordinary project files only for the -f/-L tests. Fake stat supplies mode and owner.
const mode = code[2].replace('/etc/passwd /etc/group', './examples.js ./check-local.cjs');
assert.doesNotMatch(mode, /\/etc\//);
const statStub = String.raw`
stat() {
  [[ "$1" == -c && "$2" == '%u %a' && "$3" == -- && $# == 4 ]] || return 1
  if [[ "$4" == ./examples.js ]]; then printf '%s\n' "$FIRST"
  elif [[ "$SECOND" == missing ]]; then return 1
  else printf '%s\n' "$SECOND"; fi
}
`;
for (const [FIRST, SECOND, status, expected] of [
  ['0 644','0 600',0,'PASS PASS'], ['0 664','0 646',1,'REVIEW REVIEW'],
  ['1 644','0 0644',1,'REVIEW PASS'], ['0 999','0 666',2,'UNKNOWN REVIEW'],
  ['0 664','missing',2,'REVIEW UNKNOWN'], ['0 0','0 4755',0,'PASS PASS']
]) {
  const output = shell(statStub + mode, {FIRST, SECOND}, status);
  assert.equal(output.split('\n').map(s => s.split(' ')[0]).join(' '), expected);
}
console.log('03 PASS bash -n and 6 simulated stat cases with exit codes 0, 1, 2');

// Check the documented directives, not a substitute for a target runtime parser.
const flat = i => code[i].replace(/^\s*#.*$/gm, '').trim().replace(/\s+/g, ' ');
const nginx = flat(3);
assert.match(nginx, /^server \{ listen 127\.0\.0\.1:18080; server_name localhost; server_tokens off; types \{ \} default_type application\/json; /);
assert.deepEqual([...nginx.matchAll(/add_header ([^;]+);/g)].map(m => m[1]),
  ['X-Content-Type-Options nosniff always', 'Content-Security-Policy "frame-ancestors \'none\'" always', 'Cache-Control "no-store" always']);
assert.deepEqual([...nginx.matchAll(/location ([^{}]+) \{ return (\d+) '([^']+)'; \}/g)]
  .map(m => [m[1], Number(m[2]), JSON.parse(m[3])]), [['= /health', 200, {status:'ok'}], ['/', 404, {status:'missing'}]]);
assert.ok(nginx.indexOf('location') > nginx.lastIndexOf('add_header'));
assert.ok(nginx.endsWith('} }'));
assert.equal(flat(4), '-a always,exit -F arch=b64 -F path=/opt/shop-lab/orders.conf -F perm=wa -k shop_orders_config');
assert.equal(flat(5), 'table inet shop_lab_guard { chain local_input { type filter hook input priority -5; policy accept; iifname != "lo" tcp dport 19443 counter drop } }');
console.log('04-06 PASS static NGINX headers/routes/JSON, Linux audit and nftables directives only');

// Capture the argv without executing Docker. Run the inner shell against in-memory fixtures.
const argv = shell("docker() { printf '%s\\0' \"$@\"; }\n" + code[6]).split('\0');
assert.equal(argv.pop(), '');
const inner = argv.pop();
assert.deepEqual(argv, ['run', '--rm', '--pull=never', '--user', '65532:65532', '--network', 'none',
  '--read-only', '--cap-drop', 'ALL', '--security-opt', 'no-new-privileges=true',
  '--pids-limit', '32', 'busybox:1.37', 'sh', '-ec']);
const shStub = String.raw`
id() { [ "$1" = -u ] && printf '%s\n' "$USER_ID"; }
grep() {
  case "$3" in
    /proc/self/status) printf '%s\n' "$PROC_STATUS" ;;
    /proc/mounts) printf '%s\n' "$MOUNTS" ;;
    *) return 1 ;;
  esac | command grep "$1" "$2"
}
`;
const statusOk = 'CapEff:\t0000000000000000\nNoNewPrivs:\t1';
const mountsOk = 'overlay / overlay ro,relatime 0 0\ntmpfs /tmp tmpfs rw 0 0';
for (const [USER_ID, PROC_STATUS, MOUNTS, status] of [
  ['65532',statusOk,mountsOk,0], ['65532',statusOk,'overlay / overlay nodev,ro 0 0',0],
  ['0',statusOk,mountsOk,1], ['65532',statusOk.replace('00','01'),mountsOk,1],
  ['65532',statusOk.replace('1','0'),mountsOk,1], ['65532',statusOk.split('\n')[0],mountsOk,1],
  ['65532',statusOk,'overlay / overlay rw,relatime 0 0\ntmpfs /tmp tmpfs ro 0 0',1]
]) {
  const actual = shell('PATH=/usr/bin:/bin; exec sh -ec "$CHECK_SCRIPT"', {
    USER_ID, PROC_STATUS, MOUNTS, CHECK_SCRIPT: shStub + inner
  }, status);
  assert.equal(actual.endsWith('root mount: ro'), status === 0);
}
console.log('07 PASS bash -n, intercepted Docker arguments and 7 sh cases with mocked id and /proc');
console.log('No native NGINX, auditd, nftables, or container runtime was invoked.');
