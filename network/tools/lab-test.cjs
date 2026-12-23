// Run with "node tools/lab-test.cjs" from any working directory. No browser or network needed.
'use strict';
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');

// Capture pure renderers at the closure boundary in memory, leaving the release file and public API intact.
const file = path.resolve(__dirname, '..', 'lab.js');
const source = fs.readFileSync(file, 'utf8');
const end = /\}\)\(\);\s*$/;
assert.match(source, end, 'Update the test entry point if the lab module wrapper changes.');
let reduced = false;
const context = {window: {}, matchMedia: () => ({matches: reduced})};
const entry = 'window.test = {render:{packet,model,crypto,compare,diagnose,...sequences,...graphs}, choices, subnet, bandwidth, ports, filterPorts, startMode};})();';
vm.runInNewContext(source.replace(end, entry), context, {filename: file});
const {LABS, PORTS, test: {render, choices, subnet, bandwidth, ports, filterPorts, startMode}} = context.window;
for (const name of ['mountLab', 'mountTools', 'stopLab']) {
  assert.equal(typeof context.window[name], 'function', name);
}
assert.deepEqual(Array.from(LABS, x => x.id).sort(), Object.keys(render).sort());
assert.ok(LABS.length >= 13);

function checkSvg(svg, scene, location) {
  assert.match(svg, /^<svg .+<\/svg>$/s, location);
  assert.doesNotMatch(svg, /NaN|undefined|null|Infinity|<script|<foreignObject/, location);
  const tags = [];
  for (const [, close, tag, attrs] of svg.matchAll(/<(\/?)([\w-]+)([^>]*)>/g)) {
    if (close) assert.equal(tags.pop(), tag, location);
    else if (!attrs.endsWith('/')) tags.push(tag);
  }
  assert.deepEqual(tags, [], location);
  for (const [, i] of svg.matchAll(/data-step="(\d+)"/g)) {
    assert.ok(scene.steps[Number(i)], location + ' missing step ' + i);
  }
  for (const [, id] of svg.matchAll(/data-node="(\w+)"/g)) {
    assert.ok(scene.nodes[id]?.[4], location + ' missing device ' + id);
  }
}

let scenarios = 0, steps = 0, moving = 0;
for (const {id, title, desc} of LABS) {
  assert.ok(title && desc, id);
  const modes = choices[id] || ['default'];
  const routes = id === 'diagnose' ? [[], [0], [1], [1, 1], [1, 0]] : [[]];
  for (const mode of modes.keys()) {
    for (const route of routes) {
      const scene = render[id](mode, route);
      const key = [id, modes[mode], route.join('')].join(' / ');
      assert.ok(scene.steps.length > 0, key);
      if (id === 'diagnose') {
        const hasResult = route[0] === 0 || route.length === 2;
        assert.ok(scene.tools.includes(hasResult ? 'data-action="restart"' : 'data-action="yes"'), key);
      }
      scenarios++;
      scene.steps.forEach(([label, explanation], i) => {
        const location = key + ' / ' + (i + 1);
        assert.ok(label && explanation, location);
        const svg = scene.draw(i);
        checkSvg(svg, scene, location);
        if (svg.includes('<animateMotion')) moving++;
        reduced = true;
        const still = scene.draw(i);
        assert.doesNotMatch(still, /<animateMotion/, location);
        assert.equal(still.replace(/<[^>]*>/g, ''), svg.replace(/<[^>]*>/g, ''), location);
        reduced = false;
        steps++;
      });
    }
  }
}
assert.ok(scenarios >= 61 && steps >= 209 && moving > 0);
assert.equal(render.tcp().steps.length, 3);
// Both side labels show the state after the receiver has processed the message.
for(const [i,client,server] of [
  [0,'SYN-SENT','SYN-RECEIVED'],
  [1,'ESTABLISHED','SYN-RECEIVED'],
  [2,'ESTABLISHED','ESTABLISHED']
]){
  const svg=render.tcp().draw(i);
  assert.match(svg,new RegExp('>'+client+'<.*?>'+server+'<'));
}
// While B is missing TCP holds C. UDP can deliver it independently.
const deliveries=(mode,i)=>Array.from(render.compare(mode).draw(i).matchAll(/<g transform="translate\(510 (\d+)\)">/g),m=>Number(m[1]));
assert.deepEqual(deliveries(0,2),[]);
assert.deepEqual(deliveries(0,3),[250]);
assert.deepEqual(deliveries(0,4),[94]);
assert.deepEqual(deliveries(1,3),[94,250]);
assert.deepEqual(deliveries(1,4),[]);
assert.match(render.compare(0).draw(3),/>A<\/text>.*>A · C<\/text>/);
assert.match(render.compare(0).draw(4),/>ABC<\/text>.*>A · C<\/text>/);
for (const mode of [0,1,2])assert.equal(startMode('request',mode),mode);
for (const mode of [-1,3,0.5,NaN,'2'])assert.equal(startMode('request',mode),0);
for (const lab of LABS.filter(l=>l.id!=='request'))assert.equal(startMode(lab.id,2),0);
assert.equal(render.close().steps.length, 4);
assert.ok(render.dns(1).steps.length < render.dns(0).steps.length);
assert.ok(render.cdn(0).steps.length < render.cdn(1).steps.length);
assert.match(render.request(2).steps.flat().join(' '), /QUIC/);
assert.doesNotMatch(render.request(2).steps.flat().join(' '), /TCP 三次握手/);
assert.match(render.packet().draw(3), /158 字节/);
assert.match(render.packet().draw(9), /100 字节/);

// Compare all prefixes with a bit-string model independent of the numeric subnet implementation.
const addr = '192.168.1.37';
const addressBits = addr.split('.').map(n => Number(n).toString(2).padStart(8, '0')).join('');
const toIp = bits => bits.match(/.{8}/g).map(b => parseInt(b, 2)).join('.');
for (let n = 0; n <= 32; n++) {
  const input = addr + '/' + n;
  const result = subnet(input);
  const start = toIp(addressBits.slice(0, n).padEnd(32, '0'));
  const endIp = toIp(addressBits.slice(0, n).padEnd(32, '1'));
  const mask = toIp('1'.repeat(n).padEnd(32, '0'));
  assert.ok(result.includes(start + '/' + n), input);
  assert.ok(result.includes(mask), input);
  assert.ok(result.includes(n < 31 ? endIp : '不适用'), input);
  assert.doesNotMatch(result, /lab-error/, input);
}
assert.match(subnet('192.0.2.3/31'), /192\.0\.2\.2 – 192\.0\.2\.3/);
assert.match(subnet('255.255.255.255/32'), /单主机/);
for (const input of ['', '256.1.2.3/23', '192.168.001.12/25', '1.2.3.4/-2', '1.2.3.4/33', '1.2.3.4.5/4', '1.2.3/8', '1.2.3.4/8/8']) {
  assert.match(subnet(input), /lab-error/, input);
}
for (const [values, expected] of [
  [[1, 2, 100, 1, 100], '1 分 20 秒'],
  [[100, 1, 100, 1, 100], '8 秒'],
  [[100, 1, 100, 1, 50], '16 秒'],
  [[1, 5, 1, 2, 100], '8.59 秒'],
  [[0, 1, 100, 1, 100], 'lab-error'],
  [[1, 1, 0, 1, 100], 'lab-error'],
  [[1, 1, 50, 1, 101], 'lab-error'],
  [[1, 1, 50, 1, 0], 'lab-error'],
  [[1, 1, 50, 1, -1], 'lab-error'],
  [[1e305, 0, 1e305, 0, 100], '8 秒'],
  [[1, 5, 0.5, 2, 100], '17.18 秒'],
  [[Infinity, 1, 50, 1, 10], 'lab-error']
]) {
  assert.ok(bandwidth(...values).includes(expected), values.join(', '));
}
assert.ok(ports.some(([port, protocol]) => port === 443 && protocol === 'TCP'));
assert.ok(ports.some(([port, protocol]) => port === 443 && protocol === 'UDP'));
assert.equal(PORTS,ports);
assert.deepEqual(Array.from(filterPorts('53'),row=>row[0]),[53]);
assert.deepEqual(Array.from(filterPorts('80'),row=>row[0]),[80]);
assert.equal(filterPorts('  443   udp ')[0][2],'HTTP/3');
assert.equal(filterPorts('443','TCP')[0][2],'HTTPS');
assert.equal(filterPorts('dNs','UDP').length,2);
assert.equal(filterPorts('80','UDP').length,0);
assert.equal(filterPorts('').length,PORTS.length);
console.log('PASS:', LABS.length, 'labs,', scenarios, 'scenarios,', steps, 'steps, motion preferences, IPv4 /0–/32, bandwidth and ports.');
