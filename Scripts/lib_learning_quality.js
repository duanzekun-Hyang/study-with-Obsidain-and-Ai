const crypto = require('crypto');
function entry() { return entry; }
const rel = (ctx, p) => ctx.projectDir ? ctx.projectDir + '/' + p : p;
const digest = (text) => crypto.createHash('sha256').update(text).digest('hex');
async function optional(app, p) {
  if (!(await app.vault.adapter.exists(p))) return null;
  return app.vault.adapter.read(p);
}
async function state(app, ctx) {
  const text = await optional(app, rel(ctx, '标准/教学核验.json'));
  if (text === null) return {};
  const value = JSON.parse(text);
  if (!value || Array.isArray(value) || typeof value !== 'object') throw Error('教学核验记录格式损坏');
  return value;
}
async function save(app, ctx, file, record) {
  const dir = rel(ctx, '标准');
  if (!(await app.vault.adapter.exists(dir))) await app.vault.createFolder(dir);
  const p = rel(ctx, '标准/教学核验.json');
  if (!(await app.vault.adapter.exists(p))) await app.vault.create(p, '{}');
  await app.vault.process(app.vault.getAbstractFileByPath(p), (text) => {
    const data = JSON.parse(text);
    if (!data || Array.isArray(data) || typeof data !== 'object') throw Error('教学核验记录格式损坏');
    const { history = [], ...previous } = data[file.path] || {};
    if (JSON.stringify(previous) === JSON.stringify(record)) return text;
    data[file.path] = { ...record, history: Object.keys(previous).length ? [...history, previous] : history };
    return JSON.stringify(data, null, 2);
  });
}
function goals(text, unit, kps) {
  text = text.replace(/\r/g, '');
  const assigned = kps.filter((k) => Number(k.unit) === Number(unit) && ['详讲','讲清'].includes(k.level) && k.status !== '用户决定不讲');
  if (assigned.length) return assigned.map((k) => ({ id:k.id, name:k.name }));
  const sec = text.match(/^## (?:学习目标|完成标准)\s*\n([\s\S]*?)(?=^## |$(?![\s\S]))/m);
  const reading = text.match(/^## 读前问题\s*\n([\s\S]*?)(?=^## |$(?![\s\S]))/m);
  if (!sec && reading) return reading[1].split('\n').filter((l) => /^\d+[.、]\s+/.test(l)).map((l, i) => ({ id: 'GOAL-' + i, name: l.replace(/^\d+[.、]\s+/, '').trim() }));
  return (sec?.[1] || '').split('\n').filter((l) => /^-\s+(?:\[[ xX]\]\s*)?\S/.test(l)).map((l,i) => ({
    id: 'GOAL-' + i, name:l.replace(/^-\s+(?:\[[ xX]\]\s*)?/,'').trim(),
  }));
}
function material(text) {
  const sections = [...text.replace(/\r/g, '').matchAll(/^## ([^\n]+)\n([\s\S]*?)(?=^## |$(?![\s\S]))/gm)];
  return sections.filter((m) => /^(讲义|实操任务|原文|导读|阅读块|示范)/.test(m[1])).map((m) => m[0].trimEnd()).join('\n');
}
async function inspect(app, ctx, file, COV) {
  const text = await app.vault.read(file);
  const standard = await optional(app, rel(ctx, '标准/知识点清单.md'));
  const kps = standard === null ? [] : COV.parseStandardChecklist(standard);
  if (standard !== null && !kps.length) throw Error('标准清单为空或格式无法解析');
  const duplicates = kps.filter((k,i) => kps.findIndex((x)=>x.id===k.id)!==i);
  if (duplicates.length) throw Error('标准清单包含重复编号');
  const unit = Number(file.basename.match(/^\d+/)?.[0]);
  const targets = goals(text, unit, kps);
  const sourceLink = text.match(/^source:\s*"?\[\[([^\]|]+)(?:\|[^\]]+)?\]\]/m)?.[1]
    || text.match(/^原文[：:]\s*\[\[([^\]|]+)(?:\|[^\]]+)?\]\]/m)?.[1];
  const original = sourceLink ? await optional(app, sourceLink.replace(/\.md$/, '') + '.md') : null;
  if (sourceLink && original === null) throw Error('书章原文链接缺失 ' + sourceLink);
  const sourceText = material(text) + (original === null ? '' : '\n原书材料\n' + original.replace(/\r/g, '').trim());
  const prerequisite = (text.replace(/\r/g, '').match(/^## 前置回顾\s*\n([\s\S]*?)(?=^## |$(?![\s\S]))/m)?.[1] || '').trim();
  const key = digest(JSON.stringify({sourceText, targets, prerequisite, standard, version:2}));
  const records = await state(app, ctx);
  const record = records[file.path];
  const valid = record?.hash === key && record.targets?.length === targets.length && targets.length > 0
    && targets.every((g) => record.targets.some((r)=>r.id===g.id && r.covered && sourceText.includes(r.quote)));
  const status = valid ? 'AI 核验通过' : !record ? '待教学核验'
    : record.hash === key ? '教学覆盖有缺口' : '教材已变化，待重新核验';
  return {text, sourceText, sourceLink, unit, targets, hash:key, status, valid, record};
}
function parseReview(out, snapshot) {
  const cleaned = out.trim().replace(/^```(?:json)?\s*/,'').replace(/\s*```$/,'');
  const value = JSON.parse(cleaned);
  if (!Array.isArray(value.targets) || value.targets.length !== snapshot.targets.length) throw Error('核验结果目标数不匹配');
  const targets = snapshot.targets.map((g) => {
    const matches = value.targets.filter((x)=>x.id===g.id);
    if(matches.length!==1) throw Error('核验目标编号重复或遗漏');
    const row=matches[0];
    if(typeof row.covered!=='boolean' || typeof row.reason!=='string') throw Error('核验结果缺少判定或依据');
    if(row.covered && (typeof row.quote!=='string' || row.quote.trim().length<12 || !(snapshot.sourceText || material(snapshot.text)).includes(row.quote))) throw Error('教学依据无法定位到正文');
    return {id:g.id,covered:row.covered,quote:row.quote||'',reason:row.reason};
  });
  return {hash:snapshot.hash,targets};
}
async function dependencies(app, ctx, file, COV) {
  const progress = await optional(app, rel(ctx, '进度.md')) || '';
  const issues = [];
  const visited = new Set();
  const direct = [];
  let declared = false;
  async function walk(note, stack) {
    const text = await app.vault.read(note);
    const sec = text.match(/^## 前置回顾\s*\n([\s\S]*?)(?=^## |$(?![\s\S]))/m);
    if (!sec) return;
    const links = [...sec[1].matchAll(/\[\[([^\]|]+)(?:\|[^\]]+)?\]\]/g)].map((m) => m[1].replace(/\.md$/, ''));
    if (note.path === file.path) {
      declared = links.length > 0 || /无前置|无需前置|独立章节/.test(sec[1]);
      direct.push(...links);
    }
    for (const link of links) {
      const parent = app.vault.getAbstractFileByPath(link + '.md');
      if (!parent) { issues.push({ link, reason: '前置材料不存在' }); continue; }
      if (stack.has(parent.path)) { issues.push({ link, reason: '前置关系形成循环' }); continue; }
      if (visited.has(parent.path)) continue;
      visited.add(parent.path);
      const check = await inspect(app, ctx, parent, COV);
      const row = progress.split('\n').find((l) => l.startsWith('| [[' + link + ']]'));
      const status = row ? row.split('|')[2].trim() : app.metadataCache.getFileCache(parent)?.frontmatter?.status;
      if (!check.valid) issues.push({ link, reason: check.status });
      else if (!/^(已测验|复习中|已掌握|已完成)$/.test(status || '')) issues.push({ link, reason: '前置学习尚无完成记录' });
      await walk(parent, new Set([...stack, parent.path]));
    }
  }
  await walk(file, new Set([file.path]));
  return { declared, issues, links: direct };
}
async function report(app,ctx,COV) {
  const prefix=rel(ctx,'章节/');
  const files=app.vault.getMarkdownFiles().filter(f=>f.path.startsWith(prefix)&&/^\d+/.test(f.basename));
  const rows=await Promise.all(files.map(async f=>({file:f,...await inspect(app,ctx,f,COV)})));
  return rows.sort((a,b)=>a.unit-b.unit);
}
Object.assign(entry,{rel,digest,state,save,goals,material,inspect,parseReview,dependencies,report});
module.exports=entry;
