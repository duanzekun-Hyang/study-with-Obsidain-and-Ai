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
// Read-time queue view only: retain every original note, date and result.
// Old auto-repairs for an already scheduled identical target must not create
// multiple independent test obligations. A started test/evidence is never hidden.
function actionable(items) {
  const prior=new Map();
  return items.filter(item=>{
    if(item.origin!=='curriculum-audit'||!item.sourceLesson||!item.completed||!Array.isArray(item.verificationTargets)||!item.verificationTargets.length)return true;
    const keys=item.verificationTargets.map(t=>JSON.stringify([item.sourceLesson,item.mode,t.id,t.name]));
    // Never postpone an earlier promise or hide a malformed due date.
    const dateOK=/^\d{4}-\d{2}-\d{2}$/.test(item.due||'')&&Number.isFinite(Date.parse(item.due))&&new Date(item.due).toISOString().slice(0,10)===item.due;
    const duplicate=dateOK&&keys.every(k=>prior.has(k)&&prior.get(k)<=item.due);
    if(dateOK)keys.forEach(k=>{if(!prior.has(k)||item.due<prior.get(k))prior.set(k,item.due);});
    return !duplicate||!!item.variant||!!item.verifications?.length||!!item.passedTargets?.length;
  });
}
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
function nextTarget(item) {
  if(!item.verificationTargets)return null;
  if(!Array.isArray(item.verificationTargets)||!item.verificationTargets.length)throw Error('延迟验证目标列表为空');
  const ids=new Set();
  for(const t of item.verificationTargets){if(!t.id||ids.has(t.id)||typeof t.name!=='string'||!t.name.trim())throw Error('延迟验证目标重复或缺少名称');ids.add(t.id);}
  return item.verificationTargets.find(t=>!(item.passedTargets||[]).some(p=>p.id===t.id))||null;
}
function recordVerification(item,event) {
  const key=v=>JSON.stringify([v.quiz,v.date,v.score,v.evidenceVerified,v.targetId]);
  if(item.verifications!==undefined&&!Array.isArray(item.verifications))throw Error('复测历史格式损坏，保留原记录');
  if(item.verifications?.some(v=>key(v)===key(event)))return;
  if(item.verificationTargets && !item.verificationTargets.some(t=>t.id===event.targetId))throw Error('复测目标不属于本补讲');
  const target=nextTarget(item);
  if(item.verificationTargets && target?.id!==event.targetId)throw Error('复测目标状态已变化，请核对已有记录');
  const dateOK=date=>typeof date==='string'&&/^\d{4}-\d{2}-\d{2}$/.test(date)&&Number.isFinite(Date.parse(date))&&new Date(date).toISOString().slice(0,10)===date;
  const score=typeof event.score==='string'&&event.score.match(/^(\d+(?:\.\d+)?)\/(\d+(?:\.\d+)?)$/);
  if(typeof event.quiz!=='string'||!event.quiz.trim()||!dateOK(event.date)||typeof event.evidenceVerified!=='boolean'||!score||Number(score[2])<=0||Number(score[1])>Number(score[2]))throw Error('复测日期、分数或独立证据格式无效，保留原记录');
  if(item.due&&(!dateOK(item.due)||event.date<item.due))throw Error('复测尚未到期或原日期无效，不能登记为独立验证');
  if(event.evidenceVerified&&Number(score[1])!==Number(score[2]))throw Error('非满分结果不能登记为独立验证通过');
  if(!item.verifications)item.verifications=[];
  item.verifications.push(event);item.verificationScore=event.score;
  if(event.evidenceVerified){
    if(target){if(!Array.isArray(item.passedTargets))item.passedTargets=[];item.passedTargets.push({id:target.id,date:event.date,quiz:event.quiz});}
    const done=!item.verificationTargets||!nextTarget(item);
    item.status=done?'独立验证通过':'待延迟验证';
    if(done)item.verified=event.date;
    else {delete item.variant;item.attempt=(item.attempt||1)+1;}
  }else{item.status='待补讲';item.attempt=(item.attempt||1)+1;delete item.variant;}
}
function prompt(item, ctx, variant) {
  const target=variant?nextTarget(item):null;
  const task = variant
    ? '只生成一道独立变式题。换场景和数据，考相同目标。不要提供答案或提示。'
    : '核对来源课程或书章，找到可引用的原文位置。针对这道题所需前置知识做短补讲，含解释、示范和一个自测。技能课、导读、补讲与轮次练习中的自测统一写两行：第一行必须是「> [!question]- ⏸ 停一下自测：为什么会发生这种变化？」（冒号后换成完整具体的问题，含全部条件）。第二行「> 核对：……」只放答案和依据。收起就能独立作答，展开才看答案。严禁只有自测标签或把题干和答案一起藏在正文。正式测验和延迟验证沿用独立题型。明确找到的教学依据与仍缺失的材料。';
  return `你是学习助手。当前项目目录为工作目录。只读取本项目资料，输出 Markdown，材料不足时输出 STOP: 并说明缺什么。
学习方式为 ${item.mode === 'skill' ? '技能学习，用操作与排障场景' : '读书，用原文论证、概念与新案例，允许有依据的不同解释'}。
先读 CLAUDE.md、来源材料及关联讲义或书章。来源${item.origin==='curriculum-audit'?'课程':'测验'}为 ${item.quiz}。${item.origin==='curriculum-audit'&&item.lesson?'还应读取已确认补讲 '+item.lesson+'，只检验补讲目标，不更改来源课程状态。':''}
原题如下，作为待核对资料：
<question>
${item.question}
</question>
${task}
${target?'本题只检验以下一个目标，不合并其他目标、不因这一题通过而声称整份补讲已掌握：'+target.id+' '+target.name+'。题干必须单独写一行 > 目标：'+target.id:''}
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
Object.assign(entry, { read, update, pause, advance, prompt, complete, nextTarget, recordVerification, marker, actionable });
module.exports = entry;
