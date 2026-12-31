/**
 * Persistent model-task state (stage 3).
 *
 * The task ledger lives beside routeState in each project. It stores identities,
 * input versions, model snapshots, attempts and final results. The prompt itself
 * is never stored; only its hash/version is kept. A late result from an older
 * attempt is rejected by comparing both task id and attempt number.
 */
const crypto = require('crypto');

const FILE = '.study-tasks-v1.json';
const OWNER = `model-${process.pid}-${Date.now().toString(36)}-${crypto.randomBytes(6).toString('hex')}`;
const TERMINAL = new Set(['completed', 'failed', 'timed_out', 'cancelled', 'interrupted', 'superseded']);
const RESUMABLE = new Set(['failed', 'timed_out', 'cancelled', 'interrupted']);

function hash(text) {
  return crypto.createHash('sha256').update(String(text || ''), 'utf8').digest('hex');
}

function ledgerPath(ctx) {
  return (ctx && ctx.projectDir ? `${ctx.projectDir}/` : '') + FILE;
}

function memory() {
  const g = typeof window !== 'undefined' ? window : globalThis;
  g.__modelTaskMemory = g.__modelTaskMemory || new Map();
  return g.__modelTaskMemory;
}

function memoryKey(app, ctx) {
  return `${app?.vault?.adapter?.getBasePath?.() || ''}\u0000${ledgerPath(ctx)}`;
}

function locks() {
  const g = typeof window !== 'undefined' ? window : globalThis;
  g.__modelTaskLocks = g.__modelTaskLocks || new Map();
  return g.__modelTaskLocks;
}

async function withLock(key, fn) {
  const map = locks();
  const previous = map.get(key) || Promise.resolve();
  let release;
  const gate = new Promise((resolve) => { release = resolve; });
  const tail = previous.catch(() => {}).then(() => gate);
  map.set(key, tail);
  await previous.catch(() => {});
  try {
    return await fn();
  } finally {
    release();
    if (map.get(key) === tail) map.delete(key);
  }
}

function validate(data) {
  if (!data || typeof data !== 'object' || Array.isArray(data)) throw Error('模型任务记录格式错误');
  if (data.version !== 1) throw Error('模型任务记录版本不受支持');
  if (!Array.isArray(data.tasks)) throw Error('模型任务列表损坏');
  if (!Number.isSafeInteger(data.seq) || data.seq < 0) throw Error('模型任务序号损坏');
  if (typeof data.current !== 'string') throw Error('当前模型任务损坏');
  for (const task of data.tasks) {
    if (!task || typeof task.id !== 'string' || !task.id ||
        typeof task.key !== 'string' || !task.key ||
        typeof task.action !== 'string' ||
        typeof task.inputVersion !== 'string' ||
        !Number.isSafeInteger(task.attempts) || task.attempts < 1 ||
        typeof task.status !== 'string') {
      throw Error('模型任务状态损坏，已停止覆盖');
    }
    if (!TERMINAL.has(task.status) && task.status !== 'running') throw Error('模型任务状态未知，已停止覆盖');
    if (task.parentId !== undefined && typeof task.parentId !== 'string') throw Error('模型父子任务损坏');
  }
  return data;
}

async function load(app, ctx) {
  const key = ledgerPath(ctx);
  const adapter = app.vault.adapter;
  let raw = null;
  if (adapter?.exists && adapter?.read) {
    if (await adapter.exists(key)) raw = await adapter.read(key);
  } else {
    const file = app.vault.getAbstractFileByPath?.(key);
    if (file && app.vault.read) raw = await app.vault.read(file);
    else if (file && app.vault.cachedRead) raw = await app.vault.cachedRead(file);
  }
  if (raw === null) raw = memory().get(memoryKey(app, ctx)) ?? null;
  if (raw === null) return { version: 1, seq: 0, current: '', tasks: [] };
  return validate(typeof raw === 'string' ? JSON.parse(raw) : raw);
}

async function save(app, ctx, data) {
  const key = ledgerPath(ctx);
  const text = JSON.stringify(data);
  if (app.vault.adapter.write) await app.vault.adapter.write(key, text);
  else if (app.vault.getAbstractFileByPath?.(key)) {
    const file = app.vault.getAbstractFileByPath(key);
    if (app.vault.modify) await app.vault.modify(file, text);
    else if (app.vault.process) await app.vault.process(file, () => text);
    else memory().set(memoryKey(app, ctx), text);
  } else if (app.vault.create) {
    await app.vault.create(key, text);
  } else {
    memory().set(memoryKey(app, ctx), text);
  }
}

async function transact(app, ctx, fn) {
  return withLock(`${app?.vault?.adapter?.getBasePath?.() || ''}\u0000${ledgerPath(ctx)}`, async () => {
    const data = await load(app, ctx);
    const result = await fn(data);
    await save(app, ctx, data);
    return result;
  });
}

/**
 * A running task owned by another process is interrupted. This is the restart
 * recovery path; the task id and prior result remain available for resume.
 */
async function recover(app, ctx) {
  return withLock(`${app?.vault?.adapter?.getBasePath?.() || ''}\u0000${ledgerPath(ctx)}`, async () => {
    const data = await load(app, ctx);
    let changed = false;
    for (const task of data.tasks) {
      if (task.status === 'running' && task.owner !== OWNER) {
        task.status = 'interrupted';
        task.updatedAt = new Date().toISOString();
        delete task.finishedAt;
        changed = true;
      }
    }
    if (changed) await save(app, ctx, data);
    return { ledger: data, changed };
  });
}

/**
 * Start or resume one model task. A failed/interrupted/cancelled current task
 * with the same key is resumed under its original id; a completed task is never
 * reused, so a later intentional request gets a new id.
 */
async function begin(app, ctx, spec = {}) {
  const action = String(spec.action || 'task');
  const key = String(spec.key || action);
  const input = typeof spec.input === 'string' ? spec.input : JSON.stringify(spec.input ?? '');
  const inputVersion = `v1-${hash(input).slice(0, 24)}`;
  const label = String(spec.label || action).slice(0, 120);
  const model = spec.model && typeof spec.model === 'object'
    ? { backend: String(spec.model.backend || ''), label: String(spec.model.label || ''), id: String(spec.model.id || '') }
    : null;

  return transact(app, ctx, async (data) => {
    for (const task of data.tasks) {
      if (task.status === 'running' && task.owner !== OWNER) {
        task.status = 'interrupted';
        task.updatedAt = new Date().toISOString();
      }
    }
    const current = data.tasks.find((task) => task.id === data.current);
    const runningCurrent = current && current.status === 'running' && current.owner === OWNER ? current : null;
    if (!spec.nested && runningCurrent) {
      const error = Error('本项目已有模型任务在执行；本次未启动新调用');
      error.code = 'MODEL_TASK_BUSY';
      throw error;
    }
    // A nested call is a child of the current running task. The parent remains
    // unfinished and becomes current again once the child reaches a terminal state.
    const parentId = spec.nested && runningCurrent ? runningCurrent.id : '';
    if (!spec.nested && !runningCurrent) {
      for (const task of data.tasks) {
        if (task.status === 'running' && task.owner === OWNER) {
          task.status = 'superseded';
          task.updatedAt = new Date().toISOString();
        }
      }
    }
    let task = null;
    if (parentId) {
      task = [...data.tasks].reverse().find((item) =>
        item.parentId === parentId && item.key === key && item.action === action && RESUMABLE.has(item.status)
      ) || null;
    } else if (current && current.key === key && current.action === action && RESUMABLE.has(current.status)) {
      task = current;
    }
    const now = new Date().toISOString();
    if (!task) {
      data.seq += 1;
      const id = `mt-${data.seq.toString(36)}-${hash(`${key}\u0000${inputVersion}`).slice(0, 12)}`;
      task = {
        id, seq: data.seq, key, action, label,
        inputVersion, attempts: 0, status: 'pending',
        createdAt: now, updatedAt: now,
      };
      if (parentId) task.parentId = parentId;
      data.tasks.push(task);
    }
    task.attempts += 1;
    task.inputVersion = inputVersion;
    task.label = label;
    task.model = model;
    task.status = 'running';
    task.owner = OWNER;
    task.startedAt = now;
    task.updatedAt = now;
    delete task.finishedAt;
    delete task.result;
    delete task.error;
    if (parentId) task.parentId = parentId;
    data.current = task.id;
    return { ...task };
  });
}

function sameAttempt(task, token) {
  return task && token && task.id === token.id && task.attempts === token.attempts;
}

async function assertCurrent(app, ctx, token) {
  const { ledger } = await recover(app, ctx);
  const task = ledger.tasks.find((item) => item.id === token?.id);
  if (!task || !sameAttempt(task, token) || task.status !== 'running' || ledger.current !== task.id) {
    const error = Error('模型任务已被更新或停止；本次旧结果未写入学习记录');
    error.code = 'MODEL_TASK_STALE';
    throw error;
  }
  return task;
}

async function recordResult(app, ctx, token, output, meta = {}) {
  return transact(app, ctx, async (data) => {
    const task = data.tasks.find((item) => item.id === token?.id);
    if (!task || !sameAttempt(task, token) || task.status !== 'running' || data.current !== task.id) {
      const error = Error('模型任务已被更新或停止；本次旧结果未写入学习记录');
      error.code = 'MODEL_TASK_STALE';
      throw error;
    }
    const text = typeof output === 'string' ? output : '';
    task.result = {
      text,
      hash: hash(text),
      length: text.length,
      summary: text.replace(/\r/g, '').trim().split('\n')[0].slice(0, 300),
      at: new Date().toISOString(),
    };
    if (Array.isArray(meta.files)) task.result.files = meta.files.filter((x) => typeof x === 'string').slice(0, 30);
    task.updatedAt = new Date().toISOString();
    return task.id;
  });
}

async function finish(app, ctx, token, status = 'completed') {
  if (!TERMINAL.has(status)) throw Error('结束状态无效');
  return transact(app, ctx, async (data) => {
    const task = data.tasks.find((item) => item.id === token?.id);
    if (!task || !sameAttempt(task, token) || task.status !== 'running') return null;
    const wasCurrent = data.current === task.id;
    task.status = status;
    task.updatedAt = new Date().toISOString();
    task.finishedAt = task.updatedAt;
    delete task.owner;
    if (wasCurrent && task.parentId) {
      const parent = data.tasks.find((item) => item.id === task.parentId);
      if (parent && parent.status === 'running' && parent.owner === OWNER) data.current = parent.id;
    }
    return { ...task };
  });
}

/** Explicit stop/cancel. New retry uses attempts+1, so the old closure stays stale. */
async function stop(app, ctx, token, status = 'cancelled') {
  if (!TERMINAL.has(status)) throw Error('停止状态无效');
  return finish(app, ctx, token, status);
}

async function read(app, ctx) {
  return (await recover(app, ctx)).ledger;
}

function lib_model_task() { return '模型任务账本模块'; }
Object.assign(lib_model_task, {
  FILE,
  hash,
  begin,
  assertCurrent,
  recordResult,
  finish,
  stop,
  read,
});
module.exports = lib_model_task;
