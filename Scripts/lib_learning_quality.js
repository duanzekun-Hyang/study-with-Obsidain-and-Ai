const crypto = require('crypto');
function entry() { return entry; }
const rel = (ctx, p) => ctx.projectDir ? ctx.projectDir + '/' + p : p;
const digest = (text) => crypto.createHash('sha256').update(text).digest('hex');
const REVIEW_POLICY = 'teaching-material-v2';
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
  const assigned = kps.filter((k) => k.unit !== '' && Number(k.unit) === Number(unit) && ['详讲','讲清'].includes(k.level) && k.status !== '用户决定不讲');
  const required = assigned.map((k) => ({ id:k.id, name:k.name, origin:'standard', source:k.source }));
  const secs = [...text.matchAll(/^## (?:学习目标|完成标准)\s*\n([\s\S]*?)(?=^## |$(?![\s\S]))/gm)];
  const reading = text.match(/^## 读前问题\s*\n([\s\S]*?)(?=^## |$(?![\s\S]))/m);
  const local = secs.map(s=>s[1]).join('\n').split('\n').filter((l) => /^(?:-\s+(?:\[[ xX]\]\s*)?|\d+[.、]\s+)\S/.test(l))
    .map(l=>l.replace(/^(?:-\s+(?:\[[ xX]\]\s*)?|\d+[.、]\s+)/,'').trim());
  // 读前问题也是教学承诺，不能被学习目标或标准清单遮蔽；只读取题目行。
  if (reading) local.push(...reading[1].split('\n').filter(l=>/^\d+[.、]\s+/.test(l)).map(l=>l.replace(/^\d+[.、]\s+/, '').trim()));
  const names=new Set(required.map(g=>g.name.trim()));
  for(const name of local) if(!names.has(name)){ names.add(name); required.push({id:'GOAL-'+required.filter(g=>g.origin==='chapter').length,name,origin:'chapter'}); }
  return required;
}
function material(text) {
  const sections = [...text.replace(/\r/g, '').matchAll(/^## ([^\n]+)\n([\s\S]*?)(?=^## |$(?![\s\S]))/gm)];
  return sections.filter((m) => /^(讲义|实操任务|原文|导读|阅读块|示范)/.test(m[1]))
    .map(m=>m[2].split(/^#{3,6}\s+(?:我的|学习者)(?:回答|总结|实操记录|理解).*$/m)[0].split(/^(?:在这节课当中，我|本节课我|我的笔记[：:])/m)[0])
    .join('\n').replace(/<!--[\s\S]*?-->/g,'')
    .replace(/^\*\*(?:我的|学习者)(?:回答|总结|理解)[^\n]*\*\*[\s\S]*?(?=^#{2,6}\s|$(?![\s\S]))/gm,'').trim();
}
// Questions and their folded keys are assessment, not prior instruction.
// Keep sourceText unchanged for hashes, and derive a stricter quote surface.
function teachingEvidence(text) {
  const lines=String(text).split('\n'),out=[];let skipping=0,fence=null;
  for(const line of lines){
    const depth=line.match(/^ {0,3}((?:> ?)+)/)?.[1]?.split('>').length-1||0;
    const plain=line.replace(/^ {0,3}(?:> ?)+/,'');
    if(skipping){
      if(depth>=skipping||(line.trim()&&!/^#{1,6}\s/.test(line)&&!depth)){out.push('');continue;}
      skipping=0;
    }
    if(fence){if(fence.test(plain))fence=null;out.push(line);continue;}
    const marker=plain.match(/^ {0,3}(`{3,}|~{3,})/);
    if(marker){fence=new RegExp('^ {0,3}'+marker[1][0]+'{'+marker[1].length+',}\\s*$');out.push(line);continue;}
    const callout=plain.match(/^\[!(question|quiz|faq|tip|example|note)\][-+]?\s*(.*)$/i);
    if(depth&&callout&&(/^(question|quiz)$/i.test(callout[1])||/自测/.test(callout[2]))){skipping=depth;out.push('');continue;}
    out.push(line);
  }
  return out.join('\n');
}
async function supplementBinding(app,ctx,file) {
  const raw=await optional(app,rel(ctx,'标准/教学补充.json'));
  if(raw===null)return null;
  const data=JSON.parse(raw);
  if(data.version!==1 || !data.lessons || typeof data.lessons!=='object')throw Error('教学补充绑定格式损坏');
  const binding=data.lessons[file.path];if(!binding)return null;
  if(!Array.isArray(binding.notes)||!Array.isArray(binding.prerequisites))throw Error('教学补充缺少材料或先修列表');
  const notes=[];
  for(const p of binding.notes){
    if(typeof p!=='string'||!p.startsWith(rel(ctx,'补讲/'))||p.includes('..')||p.includes('\\'))throw Error('补讲材料必须在本项目补讲目录');
    const text=await optional(app,p);if(text===null)throw Error('补讲材料缺失：'+p);
    const body=material(text);if(!body.trim())throw Error('补讲缺少教学正文：'+p);
    notes.push({path:p,body});
  }
  for(const p of binding.prerequisites)if(typeof p!=='string'||!p.startsWith(rel(ctx,'章节/'))||p.includes('..')||p.includes('\\'))throw Error('先修绑定必须是本项目章节');
  return {...binding,notes};
}
// 可选的范围依据绑定：只证明目标可追溯，不声称来源权威或范围绝对完整。
async function scopeAudit(app, ctx, kps) {
  const raw=await optional(app,rel(ctx,'标准/范围依据.json'));
  if(raw===null) return {status:'范围来源待核实',issues:[],fingerprint:null};
  const manifest=JSON.parse(raw);
  if(manifest.version!==1 || !Array.isArray(manifest.sources) || !manifest.sources.length || !Array.isArray(manifest.objectives) || !manifest.objectives.length) throw Error('范围依据格式无效');
  const sources=new Map(),contents=[];
  for(const s of manifest.sources){
    if(!s.id || sources.has(s.id) || typeof s.path!=='string' || !s.path || /(^[\\/]|:|(?:^|[\\/])\.\.(?:[\\/]|$))/.test(s.path)) throw Error('范围依据来源重复或路径无效');
    const body=await optional(app,rel(ctx,s.path));
    if(body===null) throw Error('范围依据材料缺失：'+s.path);
    sources.set(s.id,{...s,body});contents.push([s.path,body]);
  }
  const ids=new Set(),issues=[];
  for(const g of manifest.objectives){
    const source=sources.get(g.source);
    if(!g.id || ids.has(g.id) || typeof g.name!=='string' || !g.name.trim() || !source || typeof g.quote!=='string' || g.quote.trim().length<12 || !source.body.includes(g.quote)) throw Error('范围目标重复、缺少名称或原文依据无法定位');
    ids.add(g.id);
    if(g.required===false) continue;
    if(ctx.skill===false && !kps.length) {
      const files=app.vault.getMarkdownFiles().filter(f=>f.path.startsWith(rel(ctx,'章节/')));
      if(!/^\d+$/.test(String(g.unit ?? '')) || !files.some(f=>Number(f.basename.match(/^\d+/)?.[0])===Number(g.unit))) issues.push({id:g.id,name:g.name,reason:'读书范围目标尚未分配书章'});
      continue;
    }
    const kp=kps.find(k=>k.id===g.id);
    if(!kp || !kp.unit || !['详讲','讲清'].includes(kp.level) || kp.status==='用户决定不讲') issues.push({id:g.id,name:g.name,reason:'范围必学项尚未分配为必讲标准'});
  }
  return {status:issues.length?'范围必学项有缺口':'已绑定范围依据（完整性仍需复核）',issues,objectives:manifest.objectives,fingerprint:digest(JSON.stringify([manifest,contents]))};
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
  const scope = await scopeAudit(app, ctx, kps);
  if(ctx.skill===false && !kps.length) for(const g of scope.objectives || []) {
    if(g.required!==false && /^\d+$/.test(String(g.unit ?? '')) && Number(g.unit)===unit && !targets.some(t=>t.id===g.id)) targets.push({id:g.id,name:g.name,origin:'scope',source:g.source});
  }
  const binding=await supplementBinding(app,ctx,file);
  for(const [id,fix] of Object.entries(binding?.targetCorrections||{})) {
    const goal=targets.find(g=>g.id===id);
    if(!goal||fix.expectedName!==goal.name||typeof fix.name!=='string'||fix.name.trim().length<8||typeof fix.reason!=='string')throw Error('目标校正与当前章节不匹配，请复核：'+id);
    goal.originalName=goal.name;goal.name=fix.name;goal.correction=fix.reason;
  }
  const coreSourceText = material(text) + (original === null ? '' : '\n原书材料\n' + original.replace(/\r/g, '').trim());
  const noteSegments=(binding?.notes||[]).map(n=>'\n补讲材料 '+n.path+'\n'+n.body);
  const sourceText = coreSourceText + noteSegments.join('');
  const teachingText=teachingEvidence(material(text))+(original===null?'':'\n原书材料\n'+teachingEvidence(original.replace(/\r/g,'').trim()))
    +(binding?.notes||[]).map(n=>'\n补讲材料 '+n.path+'\n'+teachingEvidence(n.body)).join('');
  const prerequisite = (text.replace(/\r/g, '').match(/^## 前置回顾\s*\n([\s\S]*?)(?=^## |$(?![\s\S]))/m)?.[1] || '').trim()+(binding?'\n绑定先修：'+JSON.stringify(binding.prerequisites):'');
  const gapRaw=await optional(app,rel(ctx,'标准/教学疑点.json'));
  const gapItems=gapRaw===null?[]:JSON.parse(gapRaw);
  if(!Array.isArray(gapItems))throw Error('教学疑点格式损坏');
  const pending=gapItems.filter(g=>g.origin==='curriculum-audit'&&g.sourceLesson===file.path&&g.required!==false&&g.status==='待补讲');
  const remediation=gapItems.filter(g=>g.origin==='curriculum-audit'&&g.sourceLesson===file.path&&g.required!==false&&['待延迟验证','独立验证通过'].includes(g.status));
  const keyOf=(src)=>digest(JSON.stringify({sourceText:src, targets, prerequisite, standard, scope:scope.fingerprint, version:3}));
  let key = keyOf(sourceText);
  // 只兼容仍涵盖全部当前目标的旧核验；不批量改写旧记录或迫使未变章节重新调用 AI。
  const legacyMaterial=[...text.replace(/\r/g,'').matchAll(/^## ([^\n]+)\n([\s\S]*?)(?=^## |$(?![\s\S]))/gm)]
    .filter(m=>/^(讲义|实操任务|原文|导读|阅读块|示范)/.test(m[1])).map(m=>m[0].trimEnd()).join('\n');
  const legacySource=legacyMaterial+(original===null?'':'\n原书材料\n'+original.replace(/\r/g,'').trim());
  const legacyHash=scope.fingerprint===null && !binding ? digest(JSON.stringify({sourceText:legacySource,targets:targets.map(g=>({id:g.id,name:g.name})),prerequisite,standard,version:2})) : null;
  const records = await state(app, ctx);
  const record = records[file.path];
  // 只接受能逐字还原到已核验版本的旧补讲排版。原句、目标、书籍原文或先修有任何变化都会改变摘要。
  if(record && binding && record.hash!==key){
    const previous=sourceText.replace(/^(> \[!question\]- ⏸ 停一下自测（不计分）)：([^\n]+)\n(?=> )/gm,'$1\n> $2\n>\n');
    if(previous!==sourceText){
      const prior=keyOf(previous);
      if(prior===record.hash)key=prior;
    }
  }
  // Failed legacy reviews may have confused an outcome (验收通过/独立作答)
  // with missing instruction. Recheck once with the explicit teaching-only
  // policy; preserve old reviews and all positive, unchanged teaching evidence.
  const policyStale=!!record && record.reviewPolicy!==REVIEW_POLICY && record.targets?.some(t=>t.covered===false && /(?:实际|运行|执行|验收|通过|作答|独立完成)[^。；\n]*(?:证据|记录|结果)|实操通过状态/.test((t.reason||'')+' '+(t.quote||'')));
  const recordCurrent = record && !policyStale && (record.hash === key || record.hash === legacyHash);
  // Adding a new bound supplement can only add teaching evidence; it cannot make
  // an older covered target stop being covered. Recognize a previous review if
  // its exact hash matches the current material with a strict prefix of notes.
  // Source/target/standard/prerequisite edits still fail this check.
  const additiveRecord=(()=>{
    if(!record||!binding||recordCurrent||policyStale)return false;
    for(let n=0;n<noteSegments.length;n++){
      const candidate=coreSourceText+noteSegments.slice(0,n).join('');
      const previous=candidate.replace(/^(> \[!question\]- ⏸ 停一下自测（不计分）)：([^\n]+)\n(?=> )/gm,'$1\n> $2\n>\n');
      if(keyOf(candidate)===record.hash||(previous!==candidate&&keyOf(previous)===record.hash))return true;
    }
    return false;
  })();
  const coverageBasis=!!recordCurrent||additiveRecord;
  const recordCovers=(g)=>!!record&&Array.isArray(record.targets)&&record.targets.some((r)=>r && r.id===g.id && r.covered===true && typeof r.quote === 'string' && r.quote.trim().length >= 12 && sourceText.includes(r.quote)&&teachingText.includes(r.quote));
  const targetCovered=(g)=>!!recordCurrent&&recordCovers(g);
  const missingTargets=targets.filter((g)=>!recordCovers(g));
  // 已确认补讲的目标有两种合法状态：仍待延迟检验，或已通过独立检验。
  // 覆盖记录保持原判，不因学习者通过而倒推成“正文已经教清”。
  const targetAwaiting=(g)=>remediation.some((gap)=>gap.status==='待延迟验证'&&Array.isArray(gap.verificationTargets)&&gap.verificationTargets.some((t)=>t&&t.id===g.id));
  const targetPassed=(g)=>remediation.some((gap)=>Array.isArray(gap.passedTargets)&&gap.passedTargets.some((t)=>t&&t.id===g.id));
  const remediationPassed=coverageBasis && !pending.length && missingTargets.length>0 && missingTargets.every(targetPassed);
  const awaitingVerification=coverageBasis && !pending.length && missingTargets.length>0 && !remediationPassed &&
    missingTargets.every((g)=>targetPassed(g)||targetAwaiting(g)) && missingTargets.some((g)=>!targetPassed(g));
  const awaitingGaps=awaitingVerification
    ? remediation.filter((gap)=>gap.status==='待延迟验证'&&Array.isArray(gap.verificationTargets)&&gap.verificationTargets.some((t)=>t&&t.id&&missingTargets.some((g)=>!targetPassed(g)&&g.id===t.id)))
    : [];
  const awaitingDue=awaitingVerification ? awaitingGaps.map((gap)=>gap.due).filter((d)=>/^\d{4}-\d{2}-\d{2}$/.test(d||'')).sort()[0]||'' : '';
  const valid = !pending.length && recordCurrent && Array.isArray(record.targets) && record.targets?.length === targets.length && targets.length > 0
    && targets.every((g)=>targetCovered(g));
  const status = pending.length ? '待确认补讲（不改原成绩和进度）' : valid ? 'AI 核验通过'
    : remediationPassed ? '补讲已通过独立检验（覆盖记录保留）'
    : additiveRecord ? (awaitingVerification ? '已绑定补讲，待独立检验（原覆盖记录保留）' : '新增补讲后待复核覆盖')
    : !record ? '待教学核验'
    : recordCurrent ? '教学覆盖有缺口' : '教材或必教目标已变化，待重新核验';
  return {text, sourceText, teachingText, sourceLink, unit, targets, scope, binding,pending,hash:key, status, valid:!!valid, record,recordCurrent:!!recordCurrent,additiveRecord,policyStale,
    awaitingVerification:!!awaitingVerification,remediationPassed:!!remediationPassed,assessmentReady:!!valid||!!remediationPassed,
    awaitingTargets:missingTargets.map((g)=>g.id),awaitingDue};
}
function parseReview(out, snapshot) {
  const cleaned = out.trim().replace(/^```(?:json)?\s*/,'').replace(/\s*```$/,'');
  const value = JSON.parse(cleaned);
  if (!snapshot.targets.length) throw Error('没有学习目标，不能判为覆盖通过');
  if (!Array.isArray(value.targets) || value.targets.length !== snapshot.targets.length) throw Error('核验结果目标数不匹配');
  const targets = snapshot.targets.map((g) => {
    const matches = value.targets.filter((x)=>x.id===g.id);
    if(matches.length!==1) throw Error('核验目标编号重复或遗漏');
    const row=matches[0];
    if(typeof row.covered!=='boolean' || typeof row.reason!=='string') throw Error('核验结果缺少判定或依据');
    if(row.covered && (typeof row.quote!=='string' || row.quote.trim().length<12 || !(snapshot.teachingText??teachingEvidence(snapshot.sourceText||material(snapshot.text))).includes(row.quote))) throw Error('教学依据无法定位到正文讲解（自测答案不计为已教证据）');
    return {id:g.id,covered:row.covered,quote:row.quote||'',reason:row.reason};
  });
  return {hash:snapshot.hash,targets,reviewPolicy:REVIEW_POLICY};
}
async function dependencies(app, ctx, file, COV) {
  const progress = await optional(app, rel(ctx, '进度.md')) || '';
  const issues = [];
  const visited = new Set();
  const nodes = [];
  const direct = [];
  let declared = false;
  async function walk(note, stack) {
    const text = await app.vault.read(note);
    const sec = text.match(/^## 前置回顾\s*\n([\s\S]*?)(?=^## |$(?![\s\S]))/m);
    const binding=await supplementBinding(app,ctx,note);
    if (!sec && !binding) return;
    const links = [...new Set([...((sec?.[1]||'').matchAll(/\[\[([^\]|]+)(?:\|[^\]]+)?\]\]/g))].map((m) => m[1].replace(/\.md$/, '')).concat(binding?.prerequisites||[]))];
    if (note.path === file.path) {
      declared = !!binding || links.length > 0 || /无前置|无需前置|独立章节/.test(sec?.[1]||'');
      direct.push(...links);
    }
    for (const link of links) {
      const target=link.split('#')[0];
      const parent = app.metadataCache.getFirstLinkpathDest?.(target,note.path) || app.vault.getAbstractFileByPath(target.replace(/\.md$/,'') + '.md');
      if (!parent) { issues.push({ link, reason: '前置材料不存在' }); continue; }
      if (stack.has(parent.path)) { issues.push({ link, reason: '前置关系形成循环' }); continue; }
      // Current-step readiness uses declared direct prerequisites. A retrospective
      // repair in an ancestor must not recursively reset completed downstream study.
      // Still traverse the graph to reject missing links and cycles.
      if (note.path === file.path && !nodes.some(n=>n.file.path===parent.path)) {
        const check = await inspect(app, ctx, parent, COV);
        const row = progress.split('\n').find(l=>l.match(/\[\[([^\]|]+)(?:\|[^\]]+)?\]\]/)?.[1]?.replace(/\.md$/,'')===parent.path.replace(/\.md$/,''));
        const status = row ? row.split('|')[2].trim() : app.metadataCache.getFileCache(parent)?.frontmatter?.status;
        if (!check.assessmentReady && !check.awaitingVerification) issues.push({ link, reason: check.status });
        else if (!/^(已测验|复习中|已掌握|已完成)$/.test(status || '')) issues.push({ link, reason: '前置学习尚无完成记录' });
        nodes.push({file:parent,snapshot:check});
      }
      if (!visited.has(parent.path)) {
        visited.add(parent.path);
        await walk(parent, new Set([...stack, parent.path]));
      }
    }
  }
  await walk(file, new Set([file.path]));
  return { declared, issues, links: direct, nodes };
}
// Only the requested unit and its actual prerequisite chain; never the full course list.
async function blockingPlan(app,ctx,file,COV,includeOwn=true) {
  const own=await inspect(app,ctx,file,COV),deps=await dependencies(app,ctx,file,COV);
  // Preserve whether a row is the requested lesson or one of its prerequisites.
  // A prerequisite waiting for delayed verification is not a missing/stale review
  // task for the requested lesson; it must not hijack that lesson's gate.
  const relevant=[...(deps.nodes||[]).map(n=>({...n,own:false})),...(includeOwn?[{file,snapshot:own,own:true}]:[])];
  const pending=[],seen=new Set();
  for(const n of relevant)for(const gap of n.snapshot.pending||[])if(!seen.has(gap.id)){seen.add(gap.id);pending.push(gap);}
  const technical=relevant.filter(n=>!n.snapshot.assessmentReady && !(n.snapshot.pending||[]).length
    && (n.own || !n.snapshot.awaitingVerification));
  return {own,deps,pending,technical,ready:(!includeOwn||own.assessmentReady)&&!deps.issues.length};
}
function validateQuizTargets(questions, profiles) {
  if(!questions.length || !profiles.length) throw Error('测验缺少已核验目标');
  questions.forEach((question,i)=>{
    const profile=profiles.length===1?profiles[0]:profiles[i];
    if(!profile || (!profile.valid && !profile.remediationPassed)) throw Error('出题来源尚未通过当前版本教学核验');
    const before=question.split(/^\*\*我的回答/m)[0];
    const ids=[...before.matchAll(/(?:知识点|目标)[：:]\s*([A-Z][A-Z0-9.-]*(?:\s*[,，、]\s*[A-Z][A-Z0-9.-]*)*)/g)].flatMap(m=>m[1].split(/\s*[,，、]\s*/));
    const allowed=new Set(profile.targets.map(g=>g.id));
    if(!ids.length || ids.some(id=>!allowed.has(id))) throw Error(`第 ${i+1} 题未绑定已教目标或超出本次范围`);
  });
  return true;
}
async function report(app,ctx,COV) {
  const prefix=rel(ctx,'章节/');
  const files=app.vault.getMarkdownFiles().filter(f=>f.path.startsWith(prefix)&&/^\d+/.test(f.basename));
  const rows=await Promise.all(files.map(async f=>({file:f,...await inspect(app,ctx,f,COV)})));
  return rows.sort((a,b)=>a.unit-b.unit);
}
Object.assign(entry,{rel,digest,state,save,goals,material,teachingEvidence,supplementBinding,scopeAudit,inspect,parseReview,dependencies,blockingPlan,validateQuizTargets,report});
module.exports=entry;
