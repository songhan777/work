'use strict';
// node guide-src/check-cloud.cjs   (Node, yaml or Playwright, Python 3.12)
// Offline checks only. Executes the embedded Python, never submits a deployment.
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const os = require('node:os');
const vm = require('node:vm');
const {spawnSync} = require('node:child_process');
const paths = [__dirname, path.resolve(process.execPath, '../..')];
let yaml;
try { yaml = require(require.resolve('yaml', {paths})); }
catch { yaml = require(require.resolve('playwright-core/lib/utilsBundle', {paths})).yaml; }
const bundled = path.resolve(process.execPath, '../../../python/python.exe');
const python = process.env.PYTHON_EXE || (fs.existsSync(bundled) ? bundled : 'python3');
const source = fs.readFileSync(path.join(__dirname, 'examples.js'), 'utf8');
const examples = vm.runInNewContext(source + '\nexamples');
const html = process.argv.includes('--source') ? null :
  fs.readFileSync(path.join(__dirname, '..', 'network-security-expert-guide.html'), 'utf8');
const entities = {amp:'&',lt:'<',gt:'>',quot:'"',apos:"'",'#39':"'",'#x27':"'"};
const normalize = s => s.replace(/\r\n?/g, '\n');
function code(n) {
  const expected = normalize(examples[n-1][4]);
  if (html === null) return expected;
  const article = html.split('id="code-' + n + '"')[1].split('</details>')[0];
  const block = article.match(/<pre\b[^>]*><code>([\s\S]*?)<\/code>/)[1];
  const actual = normalize(block.replace(/<\/?span\b[^>]*>/g, '')
    .replace(/&(amp|lt|gt|quot|apos|#39|#x27);/g, (_, k) => entities[k]));
  assert.equal(actual, expected, 'rebuild HTML before testing example ' + n);
  return actual;
}
console.log(html === null ? 'Checking source only' : 'Checking HTML against source');

// A single ingress rule, ordinary pods, no competing policies, source egress allowed.
const net = yaml.parse(code(8));
assert.equal(net.apiVersion, 'networking.k8s.io/v1');
assert.equal(net.kind, 'NetworkPolicy');
assert.equal(net.metadata.namespace, 'shop-lab');
assert.deepEqual(net.spec.policyTypes, ['Ingress']);
assert.deepEqual(net.spec.podSelector, {matchLabels:{app:'orders'}});
assert.equal(net.spec.ingress.length, 1);
const ingress = net.spec.ingress[0];
assert.deepEqual(ingress.from, [{podSelector:{matchLabels:{app:'gateway'}}}]);
assert.deepEqual(ingress.ports, [{protocol:'TCP',port:8080}]);
function allows(ns, app, protocol, port) {
  return ns === net.metadata.namespace &&
    ingress.from.some(peer => peer.podSelector.matchLabels.app === app) &&
    ingress.ports.some(p => p.protocol === protocol && p.port === port);
}
assert.ok(allows('shop-lab','gateway','TCP',8080));
assert.ok(!allows('other','gateway','TCP',8080));
assert.ok(!allows('shop-lab','client','TCP',8080));
assert.ok(!allows('shop-lab','gateway','TCP',8081));
assert.ok(!allows('shop-lab','gateway','UDP',8080));
console.log('08 PASS  NetworkPolicy YAML + 5 local ingress cases');

const docs = yaml.parseAllDocuments(code(9)).map(d => {
  assert.deepEqual(d.errors, []);
  return d.toJS();
});
const [sa,role,binding] = docs;
assert.deepEqual(docs.map(d => d.kind), ['ServiceAccount','Role','RoleBinding']);
const rbac = 'rbac.authorization.k8s.io';
assert.deepEqual(docs.map(d => d.apiVersion), ['v1',rbac+'/v1',rbac+'/v1']);
assert.ok(docs.every(d => d.metadata.namespace === 'shop-lab'));
assert.equal(sa.automountServiceAccountToken, false);
assert.equal(sa.metadata.name, 'orders-reviewer');
assert.deepEqual(binding.subjects, [{kind:sa.kind, ...sa.metadata}]);
assert.deepEqual(binding.roleRef, {apiGroup:rbac,kind:role.kind,name:role.metadata.name});
assert.deepEqual(role.rules, [{apiGroups:[''],resources:['configmaps'],
  resourceNames:['orders-public'], verbs:['get']}]);
function grants(verb, resource, name) {
  return role.rules.some(r => r.verbs.includes(verb) && r.resources.includes(resource)
    && r.resourceNames.includes(name));
}
assert.ok(grants('get','configmaps','orders-public'));
assert.ok(!grants('list','configmaps'));
assert.ok(!grants('get','configmaps','other'));
assert.ok(!grants('get','secrets','sample'));
assert.ok(!grants('update','configmaps','orders-public'));
console.log('09 PASS  3 RBAC objects + 5 local authorization cases');

const ci = yaml.parse(code(10));
assert.deepEqual(ci.stages, ['verify','package']);
assert.equal(ci.policy_check.stage, 'verify');
assert.equal(ci.policy_check.allow_failure, false);
assert.equal(ci.package_preview.stage, 'package');
assert.equal(ci.package_preview.needs, undefined);
assert.equal(ci.package_preview.when ?? 'on_success', 'on_success');
const shell = ci.policy_check.script[0];
assert.equal(ci.policy_check.script.length, 1);
if (process.env.BASH_EXE) {
  for (const script of [shell,...ci.package_preview.script]) {
    const result = spawnSync(process.env.BASH_EXE, ['--noprofile','--norc','-n'],
      {encoding:'utf8',input:script,timeout:8000});
    if (result.error) throw result.error;
    assert.equal(result.status, 0, result.stderr);
  }
  console.log('10 PASS  Bash syntax for both jobs');
}
const py = shell.match(/^(?:#[^\n]*\n)*python -I - <<'PY'\n([\s\S]+)\nPY\s*$/)[1];
const good = examples[9][5].match(/\{[^{}]*\}/)[0];
const config = JSON.parse(good);
const changed = patch => JSON.stringify({...config,...patch});
const cases = [
  [good, null],
  [changed({runAsNonRoot:undefined}), 'policy failed: runAsNonRoot'],
  [changed({readOnlyRootFilesystem:false}), 'policy failed: readOnlyRootFilesystem'],
  [changed({privileged:true}), 'policy failed: privileged'],
  [changed({runAsNonRoot:'true'}), 'policy failed: runAsNonRoot'],
  [changed({runAsNonRoot:1}), 'policy failed: runAsNonRoot'],
  [changed({privileged:0}), 'policy failed: privileged'],
  [changed({privileged:null}), 'policy failed: privileged'],
  [changed({other:true}), 'unexpected field'],
  [good.replace('{','{"privileged":true,'), 'duplicate field'],
  [good.replace('false','NaN'), 'non-standard number'],
  [good.replace('false','Infinity'), 'non-standard number'],
  ['[]', 'invalid manifest'],
  ['null', 'invalid manifest'],
  ['{', 'cannot read or parse release.json'],
  [Buffer.from([255]), 'cannot read or parse release.json'],
  [undefined, 'cannot read or parse release.json']
];
const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'shop-lab-ci-'));
const shadow = path.join(dir, 'json.py'), file = path.join(dir, 'release.json');
try {
  fs.writeFileSync(shadow, 'raise RuntimeError("unexpected local module")\n');
  for (const [body, error] of cases) {
    if (body !== undefined) fs.writeFileSync(file, body);
    const result = spawnSync(python, ['-I','-'], {cwd:dir,encoding:'utf8',input:py,timeout:8000});
    if (result.error) throw result.error;
    assert.equal(result.status, error ? 1 : 0, result.stderr);
    assert.equal(result.stdout.trim(), error ? '' : 'policy passed');
    assert.equal(result.stderr.trim(), error ?? '');
    if (body !== undefined) fs.unlinkSync(file);
  }
} finally {
  for (const f of [shadow,file]) if (fs.existsSync(f)) fs.unlinkSync(f);
  fs.rmdirSync(dir);
}
console.log('10 PASS  GitLab YAML + Python execution, 1 accepted and',cases.length-1,'rejected');

// Model just the two exact terms and UTC range used in the exercise.
const [comment,endpoint,...lines] = code(12).split('\n');
assert.ok(comment.startsWith('#'));
assert.equal(endpoint, 'GET /shop-lab-events/_search?allow_partial_search_results=false');
const request = JSON.parse(lines.join('\n'));
assert.equal(request.size, 0);
assert.equal(request.track_total_hits, true);
const filters = request.query.bool.filter;
assert.equal(filters.length, 3);
const range = filters[2].range['@timestamp'];
const start = Date.parse(range.gte), end = Date.parse(range.lt);
assert.equal(end-start, 900000);
function count(offset, events) {
  return events.filter(([time,service='orders',action='access_denied']) => {
    const record = {'service.name':service,'event.action':action};
    const t = Date.parse('2026-01-15T08:'+ time +'Z');
    return t >= start+offset && t < end+offset && filters.slice(0,2)
      .every(f => Object.entries(f.term).every(([k,v]) => record[k] === v));
  }).length;
}
const events = [['00:00'],['06:00'],['15:00'],['06:00','other'],['06:00','orders','allowed']];
assert.equal(count(0, events),2);
assert.equal(count(900000, events),1);
assert.equal(count(0, [['14:59.999']]),1);
assert.equal(count(900000, [['30:00']]),0);
console.log('12 PASS  Elasticsearch JSON + 4 local time and filter cases');

const sigma = yaml.parse(code(13));
assert.deepEqual(sigma.logsource,{product:'windows',service:'security'});
assert.deepEqual(sigma.detection,{selection:{EventID:1102},condition:'selection'});
const matches = (channel, id) => sigma.logsource.service === channel.toLowerCase() &&
  sigma.detection[sigma.detection.condition].EventID === id;
assert.ok(matches('Security',1102));
assert.ok(!matches('Security',4624));
assert.ok(!matches('System',1102));
assert.ok(!matches('Security','1102'));
console.log('13 PASS  Sigma YAML + 4 local cases assuming mapped Security channel and numeric ID');

// Deliberately narrow field assertions, not an HCL or provider validator.
const tf = code(14).replace(/^\s*#.*$/gm,'');
const blocks = [...tf.matchAll(/^resource "([^"]+)" "lab" \{([\s\S]*?)^\}/gm)];
assert.deepEqual(blocks.map(b => b[1]), ['aws_s3_bucket','aws_s3_bucket_public_access_block']);
assert.equal(tf.match(/^resource /gm).length,2);
assert.match(blocks[0][2], /^\s*force_destroy\s*=\s*false\s*$/m);
assert.match(blocks[1][2], /^\s*bucket\s*=\s*aws_s3_bucket\.lab\.id\s*$/m);
for(const key of ['block_public_acls','ignore_public_acls','block_public_policy','restrict_public_buckets']) {
  assert.match(blocks[1][2], new RegExp('^\\s*'+key+'\\s*=\\s*true\\s*$','m'));
}
console.log('14 PASS  HCL text checks for resources, reference, destruction flag and 4 public access settings');

const [play] = yaml.parse(code(15));
assert.equal(play.hosts,'localhost');
assert.equal(play.connection,'local');
assert.equal(play.become,false);
assert.equal(play.vars.report_dir,'{{ playbook_dir }}/shop-lab-reports');
assert.equal(play.tasks.length,4);
const [uid,stat,guard,mode] = play.tasks;
assert.deepEqual(uid['ansible.builtin.command'].argv, ['/usr/bin/id','-u']);
assert.equal(uid.check_mode,false);
assert.equal(uid.changed_when,false);
assert.equal(uid.register,'actor');
assert.equal(stat.register,'before');
assert.equal(stat['ansible.builtin.stat'].follow,false);
assert.equal(stat['ansible.builtin.stat'].path,'{{ report_dir }}');
assert.deepEqual(guard['ansible.builtin.assert'].that, [
  '(actor.stdout | int) > 0',
  'not before.stat.exists or (before.stat.isdir and not before.stat.islnk and before.stat.uid == (actor.stdout | int))'
]);
assert.deepEqual(mode['ansible.builtin.file'], {path:'{{ report_dir }}',state:'directory',
  mode:'0700',follow:false,recurse:false});
console.log('15 PASS  Ansible YAML, local scope, task sequence, ownership guard and quoted nonrecursive mode');
console.log('Offline only. No cluster, CI runner, search backend, Sigma converter, Terraform or Ansible invoked.');
