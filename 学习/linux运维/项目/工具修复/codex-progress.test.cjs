// Run: node --test codex-progress.test.cjs
// Override the module under test with STUDY_AI_MODULE for pre-install checks.
const { test } = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');
const { EventEmitter } = require('node:events');
const source = process.env.STUDY_AI_MODULE || path.resolve(__dirname, '../../../../Scripts/lib_ai.js');

function harness(scenario) {
  let tempDir;
  const elements = [];
  class Element {
    constructor() { this.style = {}; this.children = []; this.textContent = ''; elements.push(this); }
    append(...xs) { this.children.push(...xs); }
    appendChild(x) { this.append(x); }
    addEventListener() {}
    remove() { this.removed = true; }
  }
  const document = { body: new Element(), createElement: () => new Element(), getElementById: () => null };
  const child = new EventEmitter();
  child.stdout = new EventEmitter(); child.stdout.setEncoding = () => {};
  child.stderr = new EventEmitter(); child.stdin = new EventEmitter();
  child.kill = () => { child.killed = true; };
  const mockSpawn = (cmd, args, options) => {
    assert.equal(options.windowsHide, true);
    const file = args[args.indexOf('--output-last-message') + 1];
    tempDir = path.dirname(file);
    child.stdin.end = () => setImmediate(() => scenario({ child, file, args, elements }));
    return child;
  };
  const module = { exports: {} };
  const context = { module, exports: module.exports, process, Buffer, console, document,
    setTimeout, clearTimeout, setInterval, clearInterval,
    require: name => name === 'child_process' ? { ...require(name), spawn: mockSpawn } : require(name),
  };
  context.global = context;
  vm.runInNewContext(fs.readFileSync(source, 'utf8'), context, { filename: source });
  return { ai: module.exports, child, elements, tempDir: () => tempDir };
}
const settings = { backend: 'codex', codexPath: process.execPath, codexModel: '' };
const event = (child, obj, newline = true) => child.stdout.emit('data', Buffer.from(JSON.stringify(obj) + (newline ? '\n' : '')));

test('Codex activity arrives before completion; UTF-8 chunks and final note are isolated', async () => {
  const progress = [];
  const h = harness(({ child, file, args, elements }) => {
    assert.ok(args.includes('--json'));
    assert.equal(args[args.indexOf('--sandbox') + 1], 'read-only');
    assert.ok(elements.some(e => e.textContent === '🚀 正在启动 Codex…'));
    event(child, { type: 'thread.started' });
    event(child, { type: 'item.started', item: { id: 'c1', type: 'command_execution', command: 'SECRET', status: 'in_progress' } });
    assert.ok(progress.some(p => /执行终端命令/.test(p.status)));
    event(child, { type: 'item.completed', item: { id: 'r1', type: 'reasoning', text: 'PRIVATE' } });
    const message = Buffer.from(JSON.stringify({ type: 'item.completed', item: { id: 'm1', type: 'agent_message', text: '中间回复' } }) + '\r\n');
    for (const byte of message) child.stdout.emit('data', Buffer.from([byte]));
    child.stdout.emit('data', Buffer.from('not json\n'));
    fs.writeFileSync(file, '最终中文笔记\n');
    event(child, { type: 'turn.completed' }, false);
    child.emit('close', 0);
  });
  const result = await h.ai.run(settings, 'test', process.cwd(), { edit: false, progressTitle: 'Codex 测试', onProgress: p => progress.push(p) });
  assert.equal(result, '最终中文笔记');
  assert.ok(progress.some(p => /已完成/.test(p.status)));
  assert.doesNotMatch(JSON.stringify(progress), /PRIVATE|SECRET|中间回复|�/);
  assert.ok(h.elements.some(e => e.removed));
  assert.equal(fs.existsSync(h.tempDir()), false);
});

test('nonzero exit rejects even with a long partial final answer', async () => {
  const h = harness(({ child, file }) => { fs.writeFileSync(file, 'partial'.repeat(100)); child.emit('close', 1); });
  await assert.rejects(h.ai.run(settings, '', process.cwd()), /退出码 1/);
  assert.equal(fs.existsSync(h.tempDir()), false);
});

test('turn.failed rejects even if exit code is zero and JSONL ends without newline', async () => {
  const h = harness(({ child, file }) => {
    fs.writeFileSync(file, 'partial');
    event(child, { type: 'turn.failed', error: { message: 'fixture failure' } }, false);
    child.emit('close', 0);
  });
  await assert.rejects(h.ai.run(settings, '', process.cwd()), /fixture failure/);
  assert.equal(fs.existsSync(h.tempDir()), false);
});

test('missing final output never falls back to raw events', async () => {
  const h = harness(({ child }) => { event(child, { type: 'turn.completed' }); child.emit('close', 0); });
  await assert.rejects(h.ai.run(settings, '', process.cwd()), /没有返回最终内容/);
});

test('timeout stops child, closes floating box and cleans temporary output', async () => {
  const h = harness(() => {});
  await assert.rejects(h.ai.run(settings, '', process.cwd(), { minutes: 0.0003, progressTitle: 'timeout' }), /已停止/);
  assert.equal(h.child.killed, true);
  assert.equal(fs.existsSync(h.tempDir()), false);
  assert.ok(h.elements.some(e => e.removed));
});

test('spawn errors clean temporary output', async () => {
  const h = harness(({ child }) => { const e = new Error('missing executable'); e.code = 'ENOENT'; child.emit('error', e); child.emit('close', -1); });
  await assert.rejects(h.ai.run(settings, '', process.cwd()), /找不到程序/);
  assert.equal(fs.existsSync(h.tempDir()), false);
});

test('tool status covers edits, searches, MCP and command failures without exposing payloads', () => {
  const h = harness(() => {});
  const state = { seenTools: new Set() };
  for (const type of ['file_change', 'web_search', 'mcp_tool_call', 'todo_list']) {
    const input = JSON.stringify({ type: 'item.started', item: { id: type, type, text: 'SECRET' } });
    const first = h.ai.parseCodexEventLine(input, state);
    assert.ok(first.status); assert.ok(first.log);
    assert.equal(h.ai.parseCodexEventLine(input, state).log, null);
    assert.doesNotMatch(JSON.stringify(first), /SECRET/);
  }
  assert.match(h.ai.parseCodexEventLine(JSON.stringify({ type: 'item.completed', item: { id: 'x', type: 'command_execution', exit_code: 1 } }), state).status, /失败/);
  assert.equal(h.ai.parseCodexEventLine('null', state), null);
});

test('AGY still requests stream-json, and original event parser remains compatible', () => {
  const h = harness(() => {});
  const args = h.ai.buildCall({ backend: 'agy', agyPath: 'agy' }).args;
  assert.equal(args[args.indexOf('--output-format') + 1], 'stream-json');
  const state = { seenTools: new Set(), textLen: 0, genLogged: false };
  assert.match(h.ai.parseAgyEventLine('{"event":"init"}', state).status, /已启动/);
  assert.match(h.ai.parseAgyEventLine('{"event":"result","result":{"status":"OK"}}', state).status, /已完成/);
});
