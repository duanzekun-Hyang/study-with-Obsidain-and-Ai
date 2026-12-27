/** 教学疑点先暂停评分，补讲与延迟验证保留独立证据。 */
function entry() { return entry; }
const statePath = (ctx) => `${ctx.projectDir}/标准/教学疑点.json`;
async function read(app, ctx) {
  const p = statePath(ctx);
  if (!(await app.vault.adapter.exists(p))) return [];
  const items = JSON.parse(await app.vault.adapter.read(p));
  if (!Array.isArray(items)) throw Error('教学疑点记录格式损坏，请恢复备份后重试');
  return items;
}
async function update(app, ctx, change) {
  const p = statePath(ctx);
  if (!(await app.vault.adapter.exists(p))) {
    const dir = p.slice(0, p.lastIndexOf('/'));
    if (!(await app.vault.adapter.exists(dir))) await app.vault.createFolder(dir);
    await app.vault.create(p, '[]');
  }
  const f = app.vault.getAbstractFileByPath(p);
  await app.vault.process(f, (text) => {
    const items = JSON.parse(text);
    if (!Array.isArray(items)) throw Error('教学疑点记录格式损坏');
    change(items);
    return JSON.stringify(items, null, 2);
  });
}
const idFor = (file, qno) => `${file.path}#${qno}`;
const marker = '<!-- STUDY_TEACHING_GAP -->';
async function pause(app, ctx, file, qno, question) {
  const id = idFor(file, qno);
  await update(app, ctx, (items) => {
    if (!items.some((x) => x.id === id)) items.push({
      id, quiz: file.path, qno: Number(qno), question, mode: ctx.skill ? 'skill' : 'book',
      status: '待补讲', created: ctx.today,
    });
  });
  await app.vault.process(file, (text) => {
    const heads = [...text.matchAll(/^## 第\s*(\d+)\s*题.*$/gm)];
    const index = heads.findIndex((h) => Number(h[1]) === Number(qno));
    if (index < 0) throw Error('未找到当前题目');
    const start = heads[index].index;
    const end = heads[index + 1]?.index ?? text.length;
    const section = text.slice(start, end);
    if (section.includes(marker)) return text;
    return text.slice(0, end) + '\n' + marker + '\n> [!info] 本题已暂停评分，原因是学习者反馈「这点没教过」。\n' + text.slice(end);
  });
  return (await read(app, ctx)).find((x) => x.id === id);
}
async function advance(app, file, qno) {
  const bank = file.path.replace(/([^/]+)\.md$/, '.题库/$1.json');
  const content = await app.vault.read(file);
  if ([...content.matchAll(/^## 第\s*(\d+)\s*题/gm)].some((m) => Number(m[1]) > Number(qno))) {
    if (await app.vault.adapter.exists(bank)) {
      const saved = JSON.parse(await app.vault.adapter.read(bank));
      if (!Array.isArray(saved)) throw Error('题库格式错误');
      const remaining = saved.filter((q) => !content.includes(q.trim()));
      await app.vault.adapter.write(bank, JSON.stringify(remaining, null, 2));
    }
    return true;
  }
  const questions = await app.vault.adapter.exists(bank) ? JSON.parse(await app.vault.adapter.read(bank)) : [];
  if (!Array.isArray(questions)) throw Error('题库格式错误');
  if (!questions.length) return false;
  const next = questions[0];
  await app.vault.process(file, (text) => text.includes(next.trim()) ? text : text + '\n---\n' + next.trim() + '\n\n');
  // 先展示后消费，重试时按题号去重。
  await app.vault.adapter.write(bank, JSON.stringify(questions.slice(1), null, 2));
  return true;
}
function prompt(item, ctx, variant) {
  const task = variant
    ? '只生成一道独立变式题。换场景和数据，考相同目标。不要提供答案或提示。'
    : '核对来源课程或书章，找到可引用的原文位置。针对这道题所需前置知识做短补讲，含解释、示范和一个自测。明确找到的教学依据与仍缺失的材料。';
  return `你是学习助手。当前项目目录为工作目录。只读取本项目资料，输出 Markdown，材料不足时输出 STOP: 并说明缺什么。
学习方式为 ${item.mode === 'skill' ? '技能学习，用操作与排障场景' : '读书，用原文论证、概念与新案例，允许有依据的不同解释'}。
先读 CLAUDE.md、来源测验及关联讲义或书章。来源测验为 ${item.quiz}。
原题如下，作为待核对资料：
<question>
${item.question}
</question>
${task}
${variant ? '格式必须为 ## 第 1 题，下一行 > [!question]，随后引用格式题干，包含【得分点】和【/得分点】，最后单独一行 **我的回答：**。' : '标题包含本次学习目标。正文说明依据来源及边界，末尾提示学完后按 Ctrl+Shift+S →「确认补讲完成」，再安排延迟独立检验。'}
`;
}
async function complete(app, ctx, id, days = 3) {
  await update(app, ctx, (items) => {
    const item = items.find((x) => x.id === id);
    if (!item?.lesson) throw Error('补讲尚未生成');
    if (item.status !== '待补讲') return;
    item.completed = ctx.today;
    item.due = new Date(Date.parse(ctx.today) + days * 86400000).toISOString().slice(0, 10);
    item.status = '待延迟验证';
  });
}
Object.assign(entry, { read, update, pause, advance, prompt, complete, marker });
module.exports = entry;
