/** FSRS-6, ts-fsrs 5.4.1. A card's state, legacy snapshot and events are one atomic Markdown-line update. */
const State = { New: 0, Learning: 1, Review: 2, Relearning: 3 };
let vendorCache;
function vendor() {
  if (!vendorCache) {
    const path = require('path');
    const base = typeof __dirname !== 'undefined' ? __dirname : path.join(app.vault.adapter.getBasePath(), 'Scripts');
    vendorCache = require(path.join(base, 'vendor/ts-fsrs/dist/index.cjs'));
  }
  return vendorCache;
}
const { randomUUID, createHash } = require('crypto');
const { Buffer } = require('buffer');
const META = /\s*<!--SWFSRS:([^]*?)-->/g;
const SR = /\s*<!--SR:!(\d{4}-\d{2}-\d{2}),(\d+),(\d+)-->\s*$/;
const GRADES = { again: 1, hard: 2, good: 3, easy: 4 };
const copy = (v) => JSON.parse(JSON.stringify(v));
const day = (d) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
function validDate(v) { return typeof v === 'string' && Number.isFinite(Date.parse(v)); }
function checkState(s) {
  if (!s || !validDate(s.due) || (s.last_review != null && !validDate(s.last_review))) throw Error('FSRS 日期损坏，已停止写入');
  if (![0, 1, 2, 3].includes(s.state)) throw Error('FSRS 状态损坏，已停止写入');
  for (const k of ['stability', 'difficulty', 'elapsed_days', 'scheduled_days', 'reps', 'lapses', 'learning_steps']) {
    if (!Number.isFinite(s[k]) || s[k] < 0) throw Error(`FSRS ${k} 损坏，已停止写入`);
  }
  if (s.difficulty > 10 || (s.state !== State.New && (s.stability <= 0 || s.difficulty < 1))) throw Error('FSRS 记忆状态损坏，已停止写入');
  for (const k of ['reps', 'lapses', 'learning_steps']) if (!Number.isInteger(s[k])) throw Error('FSRS 计数损坏，已停止写入');
  return s;
}
function checkData(data) {
  if (!data || data.schema !== 1 || data.model !== 'FSRS-6' || data.library !== '5.4.1') throw Error('未知刷卡数据版本，请使用兼容版本，不能重置为新卡');
  if (typeof data.id !== 'string' || !/^[\w-]{16,64}$/.test(data.id) || !Array.isArray(data.events)) throw Error('刷卡身份或日志损坏');
  if (data.state) checkState(data.state);
  if (data.legacy && (!/^\d{4}-\d{2}-\d{2}$/.test(data.legacy.due) || !validDate(data.legacy.due) || !Number.isInteger(data.legacy.ivl) || data.legacy.ivl < 1 || !Number.isFinite(data.legacy.ease))) throw Error('旧排期快照损坏');
  for (const event of data.events) {
    if (!event || !validDate(event.at) || ![1, 2, 3, 4].includes(event.rating) || typeof event.id !== 'string') throw Error('评分日志损坏');
    if (event.before) checkState(event.before);
    checkState(event.after);
    if (event.undoneAt && !validDate(event.undoneAt)) throw Error('撤销日志损坏');
  }
  return data;
}
function encode(data) {
  checkData(data);
  const json = JSON.stringify(data);
  const digest = createHash('sha256').update(json).digest('hex').slice(0, 16);
  return `<!--SWFSRS:${digest}:${Buffer.from(json, 'utf8').toString('base64')}-->`;
}
function decode(token) {
  const m = token.match(/^([a-f0-9]{16}):([A-Za-z0-9+/=]+)$/);
  if (!m) throw Error('刷卡元数据损坏，原数据已保留');
  const json = Buffer.from(m[2], 'base64').toString('utf8');
  if (createHash('sha256').update(json).digest('hex').slice(0, 16) !== m[1]) throw Error('刷卡元数据校验失败，原数据已保留');
  return checkData(JSON.parse(json));
}
function parse(line) {
  const raw = String(line).replace(/\r$/, '');
  if (!raw.includes('::') || /^\s*(#|>|```|%%)/.test(raw)) return null;
  let data = null, count = 0;
  let body = raw.replace(META, (_, token) => { count++; data = decode(token); return ''; });
  if (count > 1 || (body.includes('<!--SWFSRS:'))) throw Error('卡片存在重复或不完整的元数据');
  if (/<!--SR:!fsrs/i.test(body)) throw Error('检测到插件 FSRS 卡片，需显式导入，不能当新卡覆盖');
  const sr = body.match(SR);
  if (sr) body = body.slice(0, sr.index);
  else if (/<!--SR:/.test(body)) throw Error('卡片旧排期格式损坏，已停止写入');
  const i = body.indexOf('::');
  const q = body.slice(0, i).trim(), a = body.slice(i + 2).trim();
  if (!q || !a) return null;
  const due = sr ? sr[1] : null, ivl = sr ? Number(sr[2]) : 0, ease = sr ? Number(sr[3]) : 250;
  if (data?.state && due !== day(new Date(data.state.due))) throw Error('卡片排期与 FSRS 状态不一致，可能发生同步冲突');
  if (data?.state && (ivl !== Math.max(0, Math.round(data.state.scheduled_days)) || ease !== (data.compatEase || data.legacy?.ease || 250))) throw Error('兼容排期与 FSRS 状态不一致，可能发生同步冲突');
  if (data && !data.state && data.legacy && (due !== data.legacy.due || ivl !== data.legacy.ivl || ease !== data.legacy.ease)) throw Error('卡片排期与迁移快照不一致，可能被其他调度器修改');
  return { q, a, due, ivl, ease, raw, fsrs: data, difficulty: data?.state?.difficulty, lapses: data?.state?.lapses };
}
function identity(card) {
  return card.fsrs ? copy(checkData(card.fsrs)) : {
    schema: 1, id: randomUUID(), model: 'FSRS-6', library: '5.4.1', state: null, events: [],
    legacy: card.due ? { due: card.due, ivl: card.ivl, ease: card.ease, provenance: 'legacy-approximation' } : null,
  };
}
function serialize(card, data = card.fsrs) {
  let due = card.due, ivl = card.ivl, ease = card.ease;
  if (data?.compatEase) ease = data.compatEase;
  if (data?.state) { due = day(new Date(data.state.due)); ivl = Math.max(0, Math.round(data.state.scheduled_days)); }
  else if (data?.legacy) ({ due, ivl, ease } = data.legacy);
  else if (data && !data.state) { due = null; ivl = 0; ease = 250; }
  return `${card.q}::${card.a}${data ? ` ${encode(data)}` : ''}${due ? ` <!--SR:!${due},${ivl},${ease}-->` : ''}`;
}
function initialize(card) {
  if (card.fsrs) return card.raw;
  const sr = card.raw.match(SR);
  const body = sr ? card.raw.slice(0, sr.index) : card.raw;
  return `${body} ${encode(identity(card))}${sr ? ` ${sr[0].trim()}` : ''}`;
}
function hydrate(state) {
  checkState(state);
  return { ...copy(state), due: new Date(state.due), ...(state.last_review ? { last_review: new Date(state.last_review) } : {}) };
}
function legacyState(card, now) {
  const { createEmptyCard } = vendor();
  if (!card.due) return createEmptyCard(now);
  if (!Number.isInteger(card.ivl) || card.ivl < 1) throw Error('旧卡间隔无效，不能自动近似转换');
  const due = new Date(`${card.due}T00:00:00`);
  const last = new Date(due); last.setDate(last.getDate() - card.ivl);
  return { ...createEmptyCard(due), state: State.Review, stability: Math.max(0.1, card.ivl),
    difficulty: Math.min(10, Math.max(1, 1 + (370 - card.ease) * 9 / 240)),
    last_review: last, scheduled_days: card.ivl, reps: 0, lapses: 0 };
}
function retention(value = 0.9) {
  const n = Number(value);
  if (!Number.isFinite(n) || n < 0.7 || n > 0.97) throw Error('FSRS 目标记忆率应在 0.70～0.97 之间');
  return n;
}
function isDue(card, now = new Date()) {
  if (card.fsrs?.state) return new Date(card.fsrs.state.due).getTime() <= now.getTime();
  return !card.due || card.due <= day(now);
}
function dueTime(card) { return card.fsrs?.state?.due || (card.due ? `${card.due}T00:00:00` : '1970-01-01'); }
function next(card, grade, now = new Date(), desired = 0.9, mode = 'fsrs') {
  if (!GRADES[grade] || !Number.isFinite(now.getTime())) throw Error('评分或时间无效');
  if (!['fsrs', 'legacy'].includes(mode)) throw Error('未知卡片调度模式');
  if (!isDue(card, now)) throw Error('尚未到复习时间，本次不能作为正式评分');
  const data = identity(card), before = data.state ? copy(data.state) : null;
  const state = before ? hydrate(before) : legacyState(card, now);
  let after;
  if (mode === 'legacy') {
    let ivl = card.ivl, ease = card.ease;
    if (grade === 'again') { ivl = 1; ease = Math.max(130, ease - 20); }
    else if (grade === 'hard') ivl = Math.max(1, Math.round(ivl * 1.2));
    else if (grade === 'good') ivl = !card.due ? 3 : Math.max(ivl + 1, Math.round(ivl * ease / 100));
    else { ease += 20; ivl = !card.due ? 4 : Math.max(ivl + 2, Math.round(ivl * ease / 100 * 1.3)); }
    const due = new Date(now); due.setDate(due.getDate() + ivl);
    after = { ...state, due, state: State.Review, stability: ivl, difficulty: Math.min(10, Math.max(1, state.difficulty || 5)), scheduled_days: ivl, last_review: now, reps: state.reps + 1, lapses: state.lapses + Number(grade === 'again') };
    data.compatEase = ease;
  } else {
    after = vendor().fsrs({ request_retention: retention(desired), enable_fuzz: false }).next(state, now, GRADES[grade]).card;
  }
  data.state = copy(after);
  data.events.push({ id: randomUUID(), at: now.toISOString(), rating: GRADES[grade], before, beforeEase: card.ease, after: copy(after), mode, retention: retention(desired) });
  return { data, raw: serialize({ ...card, ease: data.compatEase || card.ease }, data) };
}
function undo(card, now = new Date()) {
  if (!card.fsrs) throw Error('这张卡没有可撤销的新评分');
  const data = copy(card.fsrs);
  const event = [...data.events].reverse().find(e => !e.undoneAt);
  if (!event) throw Error('这张卡没有可撤销的新评分');
  event.undoneAt = now.toISOString(); data.state = event.before; data.compatEase = event.beforeEase || 250;
  return serialize(card, data);
}
function latestReview(card) { return [...(card.fsrs?.events || [])].reverse().find(e => !e.undoneAt) || null; }
function assertUnique(cards) {
  const seen = new Set();
  for (const c of cards) if (c.fsrs) { if (seen.has(c.fsrs.id)) throw Error('检测到重复 cardId，请先处理复制/同步冲突；本次未写入评分'); seen.add(c.fsrs.id); }
}
function lib_fsrs() { return '学习助手内部 FSRS 模块'; }
Object.assign(lib_fsrs, { parse, serialize, initialize, identity, next, undo, isDue, dueTime, latestReview, assertUnique, day, legacyState, retention });
module.exports = lib_fsrs;
