/**
 * 掌握账本与错因/去重引擎（Scripts/lib_ledger.js）—— 100% 纯函数，零 Obsidian 依赖。
 * 作用：
 *   1. 按附录 C 从原始记录（进度.md / 测验/*.md / 概念词表.md 或 知识点清单.md）确定性生成「掌握账本.md」；
 *   2. 将历史薄弱点全量映射到知识点并输出近似重复合并建议（只读分析，不修改原表）；
 *   3. 按附录 D 解析/建议错因分类（知识错误 / 表达不完整 / 审题问题 / 题目/批改问题），只有知识错误进复习队列。
 * 注意：Templater 会把 Scripts/ 下每个 .js 当成用户函数加载，module.exports 必须是函数且不得有顶层相对 require。
 */

const ERROR_TYPES = ['知识错误', '表达不完整', '审题问题', '题目/批改问题'];
const JUDGE_MAP = { success: '✅', warning: '⚠️', failure: '❌' };

const norm = (s) => String(s || '').replace(/\r/g, '');
const pad2 = (n) => String(n).padStart(2, '0');
const stripMdExt = (p) => String(p || '').replace(/\.md$/i, '');
const baseName = (p) => stripMdExt(String(p || '').split('/').pop());

// ---------- 错因分类（附录 D） ----------
function parseExplicitErrorType(feedback) {
  const m = norm(feedback).match(/错因类型[：:]\s*(知识错误|表达不完整|审题问题|题目\/批改问题)/);
  return m ? m[1] : '';
}

function suggestErrorType(judge, feedback, qtext = '') {
  if (judge === '✅') return '无';
  const explicit = parseExplicitErrorType(feedback);
  if (explicit) return explicit;
  const fb = norm(feedback);
  if (/超出讲义|题干没问|题目未问|得分点不合理|申诉成立/.test(fb)) return '题目/批改问题';
  if (/注意题干问的是|看错了题干|没看清题|答非所问|审题/.test(fb)) return '审题问题';
  if (judge === '⚠️' && /方向对|大方向对|思路对|基本对|核心对|结论.*对/.test(fb) && !/概念混淆|事实错误|语法错误|原理错|反了|误解/.test(fb)) {
    return '表达不完整';
  }
  return '知识错误';
}

function shouldEnterReview(judge, errorType) {
  if (!judge || judge === '✅') return false;
  return !errorType || errorType === '知识错误';
}

// ---------- 词表解析（兼容 概念词表.md 与 阶段 2 的 标准/知识点清单.md） ----------
const GENERIC_ALIASES = new Set([
  '管理', '基础', '配置', '安装', '查看', '系统', '文件', '服务', '安全', '网络', '使用',
  '重启', '关机', '机制', '原理', '常用', '工具', '命令', '查询', '检查', '排查', '操作',
  '概念', '思路', '方法', '实战', '综合', '方案', '模式', '规则', '结构', '体系', '控制',
  '注意点', '特征', '基础编辑',
]);
function isValidAlias(tok) {
  if (!tok || tok.length < 2) return false;
  if (GENERIC_ALIASES.has(tok)) return false;
  if (/^\$[0-9#@*?!_-]*$/.test(tok)) return false; // 过滤 $0/$1/$#/$? 等 shell 变量碎片
  if (/^["']/.test(tok)) return false;
  return true;
}
function parseKnowledgeItems(dictText, standardText = '') {
  const items = [];
  const seen = new Set();
  if (standardText && /\|\s*编号\s*\|\s*知识点\s*\|/.test(standardText)) {
    for (const line of norm(standardText).split('\n')) {
      if (!/^\|/.test(line) || /^\|\s*[-:]+\s*\|/.test(line)) continue;
      const c = line.split('|').slice(1, -1).map((x) => x.trim());
      if (c.length < 7 || c[0] === '编号') continue;
      const id = c[0];
      if (!id || seen.has(id)) continue;
      seen.add(id);
      const name = c[1];
      const level = c[4] || '待定';
      const unitM = String(c[6] || '').match(/\d+/);
      const checklistStatus = c[8] || '';
      const rawAliases = [name, ...name.split(/[（()）\/、,，\s`]+/).filter(isValidAlias)];
      items.push({ id, name, level, unit: unitM ? pad2(unitM[0]) : '', checklistStatus, aliases: [...new Set(rawAliases)] });
    }
    if (items.length) return items;
  }
  let seq = 0;
  for (const line of norm(dictText).split('\n')) {
    if (!/^\|/.test(line) || /^\|\s*[-:]+\s*\|/.test(line)) continue;
    const c = line.split('|').slice(1, -1).map((x) => x.trim());
    if (c.length < 3 || /^概念$/.test(c[0])) continue;
    seq++;
    const name = c[0].replace(/[\\/:*?"<>|#^[\]]/g, ' ').replace(/\s+/g, ' ').trim();
    const unitM = String(c[2] || '').match(/\d+/);
    const unit = unitM ? pad2(unitM[0]) : '00';
    const id = `CP-${unit}-${pad2(seq)}`;
    if (seen.has(id)) continue;
    seen.add(id);
    const aliases = String(c[1] || '').split(/[,，、]/).map((a) => a.trim()).filter(Boolean);
    if (!aliases.includes(c[0])) aliases.unshift(c[0]);
    items.push({ id, name, level: '待定', unit, aliases: [...new Set(aliases)] });
  }
  return items;
}

function escapeRe(s) { return String(s).replace(/[.*+?^${}()|[\]\\]/g, '\\$&'); }
function buildAliasRe(alias) {
  const a = String(alias || '').trim();
  if (!a) return null;
  const sw = /^[A-Za-z0-9_]/.test(a);
  const ew = /[A-Za-z0-9_]$/.test(a);
  return new RegExp(`${sw ? '(?<![A-Za-z0-9_\\-])' : ''}${escapeRe(a)}${ew ? '(?![A-Za-z0-9_])' : ''}`, /[A-Za-z]/.test(a) ? 'gi' : 'g');
}
function parseStudiedUnits(progressText) {
  const studied = new Set();
  const sec = norm(progressText).match(/##\s*课程进度\n([\s\S]*?)(?=\n##\s|$)/);
  if (!sec) return studied;
  for (const line of sec[1].split('\n')) {
    if (!/^\|/.test(line) || /^\|\s*(课程|章节|[-:]+)\s*\|/.test(line)) continue;
    const c = line.split('|').slice(1, -1).map((x) => x.trim());
    if (c.length < 2) continue;
    const status = c[1];
    if (!status || status === '未开始') continue;
    const m = c[0].match(/\/(\d{1,2})-/) || c[0].match(/\b(\d{1,2})\b/);
    if (m) studied.add(pad2(m[1]));
  }
  return studied;
}
function matchItem(text, compiledItems, preferUnit = '', allowedUnits = null) {
  const clean = norm(text).replace(/\[\[[^\]]*\]\]/g, ' ').replace(/https?:\/\/\S+/g, ' ');
  const hasAllowed = allowedUnits && allowedUnits.size > 0;
  let best = null;
  for (const it of compiledItems) {
    if (hasAllowed && (!it.unit || !allowedUnits.has(it.unit))) continue;
    let score = 0;
    for (const re of it.res) {
      re.lastIndex = 0;
      const m = clean.match(re);
      if (m) score += m.length * 2;
    }
    if (score > 0 && preferUnit && it.unit === preferUnit) score += 5;
    if (score > 0 && (!best || score > best.score)) best = { item: it, score };
  }
  return best ? best.item : null;
}

// ---------- 薄弱点解析与近似重复检测 ----------
function parseWeakPointRows(progressText) {
  const out = [];
  const wk = norm(progressText).match(/## 薄弱点\n([\s\S]*?)(?=\n## |$)/);
  if (!wk) return out;
  let idx = 0;
  for (const line of wk[1].split('\n')) {
    if (!/^\|/.test(line) || /^\|\s*(知识点|[-:]+)\s*\|/.test(line)) continue;
    const c = line.split('|').slice(1, -1).map((x) => x.trim());
    if (c.length < 4) continue;
    idx++;
    const unitM = c[1].match(/\/(\d+)-/) || c[0].match(/第\s*0?(\d{1,2})\s*[课章]/);
    out.push({
      seq: idx,
      id: `W-${(c[2] || '0000-00-00').replace(/[^0-9-]/g, '')}-${pad2(idx)}`,
      text: c[0],
      source: c[1],
      date: c[2],
      status: c[3],
      unit: unitM ? pad2(unitM[1]) : '',
    });
  }
  return out;
}

function bigrams(s) {
  const clean = norm(s).toLowerCase().replace(/[`*_\s，。、；：！？（）()\[\]\/\-:.,'"“”‘’]/g, '');
  const set = new Set();
  for (let i = 0; i < clean.length - 1; i++) set.add(clean.slice(i, i + 2));
  return set;
}
function jaccard(a, b) {
  if (!a.size || !b.size) return 0;
  let inter = 0;
  for (const x of a) if (b.has(x)) inter++;
  return inter / (a.size + b.size - inter);
}

function findDuplicateWeakPoints(weakRows, threshold = 0.28) {
  const rows = weakRows.map((r) => ({ ...r, bg: bigrams(r.text) }));
  const pairs = [];
  for (let i = 0; i < rows.length; i++) {
    for (let j = i + 1; j < rows.length; j++) {
      if (rows[i].unit && rows[j].unit && rows[i].unit !== rows[j].unit) continue;
      const sim = jaccard(rows[i].bg, rows[j].bg);
      if (sim >= threshold) {
        pairs.push({
          a: rows[i],
          b: rows[j],
          similarity: Math.round(sim * 100),
        });
      }
    }
  }
  return pairs.sort((x, y) => y.similarity - x.similarity);
}

// ---------- 不可替代的作答证据（保存在原题内，不新增交互） ----------
const ATTEMPT_RE = /<!-- STUDY_ATTEMPT ([^\n]*?) -->/g;
function questionSection(text,qno) {
  const heads=[...norm(text).matchAll(/^## 第\s*(\d+)\s*题.*$/gm)];
  const i=heads.findIndex(h=>Number(h[1])===Number(qno));
  if(i<0) throw Error('无法定位作答证据的题号');
  return {start:heads[i].index,end:heads[i+1]?.index ?? text.length};
}
function attemptEvidence(section) {
  const events=[];let malformed=false;
  for(const m of norm(section).matchAll(ATTEMPT_RE)) {
    try { const e=JSON.parse(m[1]);
      const sectionNo=section.match(/^## 第\s*(\d+)\s*题/m)?.[1];
      if(e.version!==1 || (sectionNo && Number(e.qno)!==Number(sectionNo)) || !['normal','stuck','end'].includes(e.kind) || !['none_observed','hint','answer'].includes(e.help) || typeof e.answer!=='string' || !e.answer.trim() || !Number.isFinite(Date.parse(e.at))) throw Error();
      events.push(e);
    } catch(_){malformed=true;}
  }
  const help=events.some(e=>e.help==='answer')?'answer':events.some(e=>e.help==='hint')?'hint':'none_observed';
  // 兼容升级前留下的求助/反馈；不把旧请求重新解释成无帮助作答。
  const lastAttempt=[...norm(section).matchAll(ATTEMPT_RE)].at(-1);
  const priorFeedback=lastAttempt && /^>\s*\[!(?:success|warning|failure|tip)\]/m.test(section.slice(0,lastAttempt.index));
  const legacyHelp=/(?:^|\n)(?:卡住了?|没思路|看答案)(?:[，,。！!：:\s]|$)|^>\s*\[!tip\].*(?:提示|答案)/m.test(section);
  return {events,firstAnswer:events[0]?.answer,help,known:events.length>0&&!malformed,
    independent:events.length>0&&!malformed&&!legacyHelp&&!priorFeedback&&help==='none_observed'&&events.some(e=>e.kind==='normal'),malformed};
}
function recordAttempt(text,qno,kind,answer,at,studyDate=String(at).slice(0,10)) {
  if(!['normal','stuck','end'].includes(kind) || !String(answer||'').trim() || !Number.isFinite(Date.parse(at))) throw Error('作答证据参数无效');
  const {start,end}=questionSection(text,qno),sec=text.slice(start,end);
  const old=attemptEvidence(sec);
  if(old.malformed) throw Error('作答证据损坏，保留现场并停止提交');
  const help=kind==='stuck'?(/(?:^|\n|\d+[.、)）]\s*)看答案(?:[，,。！!：:\s]|$)/.test(answer)?'answer':'hint'):'none_observed';
  const prev=old.events.at(-1);
  if(prev?.answer===answer && prev?.kind===kind) return text;
  if(!/^\d{4}-\d{2}-\d{2}$/.test(studyDate) || !Number.isFinite(Date.parse(studyDate)) || new Date(studyDate).toISOString().slice(0,10)!==studyDate) throw Error('作答日期无效');
  const event={version:1,qno:Number(qno),kind,help,answer,at,studyDate};
  const encoded=JSON.stringify(event).replace(/</g,'\\u003c').replace(/>/g,'\\u003e').replace(/-/g,'\\u002d');
  return text.slice(0,end)+'\n<!-- STUDY_ATTEMPT '+encoded+' -->\n'+text.slice(end);
}
function isDelayed(date,baseline) {
  const valid=d=>/^\d{4}-\d{2}-\d{2}$/.test(d)&&Number.isFinite(Date.parse(d))&&new Date(d).toISOString().slice(0,10)===d;
  return valid(date)&&valid(baseline)&&date>baseline;
}
function verificationBaseline(progress,links) {
  if(!links.length) return '';
  const dates=[];
  for(const link of links){
    const row=norm(progress).split('\n').find(l=>/^\|/.test(l)&&l.match(/\[\[([^\]|]+)(?:\|[^\]]+)?\]\]/)?.[1]===stripMdExt(link));
    const date=row?.split('|')[3]?.trim();
    if(!date || !/^\d{4}-\d{2}-\d{2}$/.test(date) || !Number.isFinite(Date.parse(date)) || new Date(date).toISOString().slice(0,10)!==date) return '';
    dates.push(date);
  }
  return dates.sort().at(-1);
}

// ---------- 测验解析 ----------
function parseQuizQuestions(quizPath, md, options={}) {
  const t = norm(md);
  const fmM = t.match(/^---\n([\s\S]*?)\n---\n?/);
  const fm = fmM ? fmM[1] : '';
  const body = (fmM ? t.slice(fmM[0].length) : t).split(/^## 测验总结/m)[0];
  const scalar = (k) => {
    const m = fm.match(new RegExp(`^${k}:\\s*(.*)$`, 'm'));
    return m ? m[1].trim().replace(/^"|"$/g, '') : '';
  };
  const kind = scalar('kind');
  const mappedReview = kind === '复习' && Number(scalar('review_questions')) > 0;
  const knowledgeIds = (fm.match(/^review_knowledge:[ \t]*\n((?:[ \t]+- +[^\n]+\n?)+)/m)?.[1] || '')
    .split('\n').map((line) => line.match(/^\s*-\s*"?([A-Z][A-Z0-9.-]+)"?\s*$/)?.[1]).filter(Boolean);
  const date = (scalar('settled') || scalar('created') || '').slice(0, 10);
  const chLink = scalar('chapter').replace(/^\[\[|\]\]$/g, '').split('|')[0];
  const unitM = (scalar('unit') || baseName(chLink)).match(/^(\d+)/);
  const unit = unitM ? pad2(unitM[1]) : '';
  const heads = [...body.matchAll(/^## 第\s*(\d+)\s*题.*$/gm)];
  const qs = [];
  for (let i = 0; i < heads.length; i++) {
    const sec = body.slice(heads[i].index, i + 1 < heads.length ? heads[i + 1].index : undefined);
    if (sec.includes('<!-- STUDY_TEACHING_GAP -->') || /^> \[!(?:abstract|warning)\] (?:⏳ )?第 \d+ 题(?:批改中|这次没批改上)/m.test(sec)) continue;
    const ansIdx = sec.search(/^\*\*我的回答/m);
    const qtext = (ansIdx === -1 ? sec : sec.slice(0, ansIdx)).trim();
    const judges = [...sec.matchAll(/^>\s*\[!(success|warning|failure)\](?![ \t]*(?:✍️?[ \t]*)?高把握错因归因|[ \t]*(?:⏳ )?第 \d+ 题(?:批改中|这次没批改上))/gm)];
    if (!judges.length) continue;
    const lastJ = judges[judges.length - 1];
    const judge = JUDGE_MAP[lastJ[1]];
    const confs = [...sec.matchAll(/^把握[：:]\s*([1-5])\s*\/\s*5/gm)];
    const conf = confs.length ? Number(confs[confs.length - 1][1]) : null;
    if (mappedReview && !conf) continue;
    const qno = Number(heads[i][1]);
    const taggedIds=[...qtext.matchAll(/(?:知识点|目标)[：:]\s*([A-Z][A-Z0-9.-]*)/g)].map(m=>m[1]);
    const explicitId=knowledgeIds[qno-1] || (taggedIds.length===1&&!taggedIds[0].startsWith('GOAL-')?taggedIds[0]:undefined);
    const evidence = attemptEvidence(sec);
    const variant = kind === '复习' || kind === '第二轮';
    const independent = evidence.independent;
    // 使用作答当天，而不是结算当天；隔天重试结算不能把同日练习变成延迟证据。
    const assessedDate=evidence.events.find(e=>e.kind==='normal')?.studyDate || '';
    const delayed = isDelayed(assessedDate, scalar('verification_after'));
    const gapEligible=options.forSettlement===true || !scalar('teaching_gap') || (scalar('gap_evidence')==='独立通过' && scalar('status')==='已完成');
    const qualifiesMastery = gapEligible && judge==='✅' && variant && independent && delayed && scalar('evidence_version') === '1';
    const feedback = sec.slice(lastJ.index).split(/\n(?!>)/)[0];
    const errorType = suggestErrorType(judge, feedback, qtext);
    const explicitType = parseExplicitErrorType(feedback);
    qs.push({
      quizPath,
      quizLink: stripMdExt(quizPath),
      quizBase: baseName(quizPath),
      kind,
      date,
      unit,
      qno,
      knowledgeId: explicitId,
      qtext,
      judge,
      conf,
      feedback,
      errorType,
      explicitType,
      isVariant: variant,
      evidence, independent, delayed, qualifiesMastery,
    });
  }
  return qs;
}

function addDays(ymd, d) {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(String(ymd || ''))) return '';
  const [y, m, day] = ymd.split('-').map(Number);
  const dt = new Date(Date.UTC(y, m - 1, day + Number(d || 0)));
  return dt.toISOString().slice(0, 10);
}

// ---------- 主流程：生成掌握账本 + 去重建议 + 错因建议表 ----------
function buildMasteryLedger(opts) {
  const {
    projectName = '',
    dictText = '',
    standardText = '',
    progressText = '',
    quizFiles = [],
    today = '',
  } = opts || {};

  const rawItems = parseKnowledgeItems(dictText, standardText);
  const compiled = rawItems.map((it) => ({ ...it, res: it.aliases.map(buildAliasRe).filter(Boolean) }));
  const studiedUnits = parseStudiedUnits(progressText);
  const weakRows = parseWeakPointRows(progressText);
  const dupPairs = findDuplicateWeakPoints(weakRows);

  const allQuestions = [];
  for (const qf of quizFiles) {
    if (!qf || !qf.path || qf.path.includes('/.题库/')) continue;
    allQuestions.push(...parseQuizQuestions(qf.path, qf.content));
  }
  allQuestions.sort((a, b) => String(a.date).localeCompare(String(b.date)) || a.qno - b.qno);

  // 为每个知识点聚合：薄弱点 + 题目证据 + 状态
  const entries = new Map();
  for (const it of rawItems) {
    entries.set(it.id, {
      id: it.id,
      name: it.name,
      level: it.level,
      unit: it.unit,
      unresolved: [],
      evidence: [],
      lastWrongDate: '',
      latestVariantOkDate: '',
      studied: false,
      round: 1,
    });
  }
  const ensureUnmapped = () => {
    if (!entries.has('UNMAPPED')) {
      entries.set('UNMAPPED', {
        id: 'UNMAPPED',
        name: '未归类历史薄弱点（待阶段 2 映射到标准编号）',
        level: '待定',
        unit: '',
        unresolved: [],
        evidence: [],
        lastWrongDate: '',
        latestVariantOkDate: '',
        studied: true,
        round: 1,
      });
    }
    return entries.get('UNMAPPED');
  };

  // 1. 挂载所有历史薄弱点（确保 100% 不丢失）
  const weakMapping = [];
  for (const w of weakRows) {
    const matched = matchItem(w.text, compiled, w.unit, studiedUnits);
    const target = matched ? entries.get(matched.id) : ensureUnmapped();
    target.studied = true;
    weakMapping.push({ weak: w, kpId: target.id, kpName: target.name });
    if (/待巩固/.test(w.status)) {
      target.unresolved.push({
        id: w.id,
        source: w.source,
        errorType: '知识错误',
        severity: /高把握/.test(w.text) ? '高把握错' : '待巩固',
        desc: w.text,
        date: w.date,
      });
      if (w.date > target.lastWrongDate) target.lastWrongDate = w.date;
    } else {
      target.evidence.push(`${w.date || '历史'} 薄弱点已巩固：${w.text.slice(0, 48)}`);
    }
  }

  // 2. 挂载所有测验题目与错因建议
  const wrongSuggestions = [];
  for (const q of allQuestions) {
    const matched = q.knowledgeId ? null : matchItem(`${q.qtext}\n${q.feedback}`, compiled, q.unit);
    const target = entries.get(q.knowledgeId || matched?.id);
    if (q.judge !== '✅') {
      wrongSuggestions.push({
        ...q,
        kpId: target ? target.id : 'UNMAPPED',
        kpName: target ? target.name : '未归类',
        enterReview: shouldEnterReview(q.judge, q.errorType),
      });
    }
    if (!target) continue;
    target.studied = true;
    if (q.isVariant) target.round = Math.max(target.round, 2);
    if (q.judge === '✅') {
      target.evidence.push(`${q.date} ${q.kind}第 ${q.qno} 题 ✅${q.qualifiesMastery ? '（延迟变式；未观察到求助）' : q.evidence.help === 'answer' ? '（看答案后）' : q.evidence.help === 'hint' ? '（提示后）' : q.evidence.known ? '（独立性或延迟条件不足）' : '（历史帮助条件未记录）'}`);
      // 自动别名匹配只用于归类，不足以证明某个具体知识点已独立掌握。
      if (q.qualifiesMastery && q.knowledgeId===target.id && q.date > target.latestVariantOkDate) {
        target.latestVariantOkDate = q.date;
        // 旧错题保留在原始记录中；后一天的合格变式才解除同一知识点的旧待验证项。
        // 同日记录没有可靠先后次序，未知日期也不能自动清除。
        target.unresolved=target.unresolved.filter(u=>!isDelayed(q.date,u.date));
      }
    } else if (shouldEnterReview(q.judge, q.errorType)) {
      const sev = q.judge === '❌' && Number(q.conf) >= 4 ? '高把握错' : (q.judge === '❌' ? '错' : '半对');
      // 若同日期同来源尚未收录薄弱点，补充进未解决列表
      const srcLink = `[[${q.quizLink}#第 ${q.qno} 题]]`;
      if (!target.unresolved.some((u) => u.source === srcLink)) {
        target.unresolved.push({
          id: `Q-${(q.date || '0000-00-00')}-${pad2(q.qno)}`,
          source: srcLink,
          errorType: q.errorType,
          severity: sev,
          desc: q.qtext.replace(/^##.*\n/, '').replace(/^>\s*/gm, '').replace(/\s+/g, ' ').trim().slice(0, 72),
          date: q.date,
        });
      }
      if (q.date > target.lastWrongDate) target.lastWrongDate = q.date;
    }
  }

  // 3. 计算每个知识点最终状态与下次检验日期（严格按附录 C）
  const records = [];
  const counts = { 未学: 0, 学过: 0, 不稳: 0, 稳定: 0 };
  for (const e of entries.values()) {
    let status = '未学';
    if (e.unresolved.length > 0) status = '不稳';
    else if (e.latestVariantOkDate && (!e.lastWrongDate || e.latestVariantOkDate >= e.lastWrongDate)) status = '稳定';
    else if (e.studied || e.evidence.length > 0) status = '学过';
    counts[status]++;
    const baseDate = e.lastWrongDate || today;
    const nextCheck = status === '不稳' && baseDate ? addDays(baseDate, 3) : (status === '稳定' && e.latestVariantOkDate ? addDays(e.latestVariantOkDate, 14) : '');
    records.push({ ...e, status, nextCheck });
  }

  // 4. 渲染「掌握账本.md」（附录 C YAML 块）
  const yamlQuote = (s) => JSON.stringify(String(s || ''));
  const yamlBlocks = records.filter((r) => r.status !== '未学' || r.id === 'UNMAPPED').map((r) => {
    const lines = [
      `${r.id}:`,
      `  名称: ${yamlQuote(r.name)}`,
      `  等级: ${r.level}`,
      `  状态: ${r.status}`,
      r.unresolved.length ? '  未解决:' : '  未解决: []',
      ...r.unresolved.flatMap((u) => [
        `    - id: ${u.id}`,
        `      来源: ${yamlQuote(u.source)}`,
        `      错因: ${u.errorType}`,
        `      严重度: ${u.severity}`,
        `      描述: ${yamlQuote(u.desc)}`,
      ]),
      `  下次检验: ${r.nextCheck || '无'}`,
      r.evidence.length ? '  证据:' : '  证据: []',
      ...r.evidence.slice(-5).map((ev) => `    - ${yamlQuote(ev)}`),
      `  轮次: ${r.round}`,
    ];
    return lines.join('\n');
  });

  const ledgerMd = [
    '---',
    'type: 掌握账本',
    'generated: true',
    `project: ${yamlQuote(projectName)}`,
    `total_kps: ${records.length}`,
    `unstable_count: ${counts.不稳}`,
    `stable_count: ${counts.稳定}`,
    `weak_total: ${weakRows.length}`,
    '---',
    `# 掌握账本 · ${projectName}`,
    '',
    '> [!info] 本文件由脚本根据 `进度.md`、`测验/*.md`、`概念词表.md`（阶段 2 后升级为 `标准/知识点清单.md`）确定性生成，可随时幂等重建，请勿手改。',
    '',
    `- **知识点状态汇总**：🔴 不稳 **${counts.不稳}** | 🟡 学过 **${counts.学过}** | 🟢 稳定 **${counts.稳定}** | ⚪ 未学 **${counts.未学}**`,
    `- **历史薄弱点全量映射**：共 **${weakRows.length}** 条（待巩固 ${weakRows.filter((w) => /待巩固/.test(w.status)).length} / 已巩固 ${weakRows.filter((w) => /已巩固/.test(w.status)).length}），全部已保留在账本中；原 \`进度.md\` 未作删改。`,
    '',
    '## 账本明细（YAML · 仅展示已学习/不稳/稳定知识点）',
    '```yaml',
    yamlBlocks.join('\n'),
    '```',
    '',
  ].join('\n');

  // 5. 渲染「薄弱点去重建议.md」
  const dupMd = [
    '---',
    'type: 薄弱点去重建议',
    'generated: true',
    `project: ${yamlQuote(projectName)}`,
    `candidate_pairs: ${dupPairs.length}`,
    '---',
    `# 薄弱点去重建议 · ${projectName}`,
    '',
    '> [!info] 本表仅由脚本自动识别近似重复项，**尚未修改 `进度.md` 原表**。请在审批点 2 勾选确认是否合并。',
    '',
    '| 确认 | 相似度 | 课号 | 条目 A | 条目 B | 建议操作 |',
    '|---|---|---|---|---|---|',
    ...(dupPairs.length
      ? dupPairs.map((p) => `| [ ] | ${p.similarity}% | ${p.a.unit || '—'} | ${p.a.id}: ${p.a.text.replace(/\|/g, '/')} (${p.a.status}) | ${p.b.id}: ${p.b.text.replace(/\|/g, '/')} (${p.b.status}) | 建议合并保留较完整一条 |`)
      : ['| — | — | — | 未发现高相似度重复项 | — | — |']),
    '',
  ].join('\n');

  // 6. 渲染「错题错因建议分类.md」
  const typeCounts = Object.fromEntries(ERROR_TYPES.map((k) => [k, 0]));
  for (const s of wrongSuggestions) typeCounts[s.errorType] = (typeCounts[s.errorType] || 0) + 1;
  const errMd = [
    '---',
    'type: 错因建议分类',
    'generated: true',
    `project: ${yamlQuote(projectName)}`,
    `wrong_total: ${wrongSuggestions.length}`,
    '---',
    `# 错题错因建议分类 · ${projectName}`,
    '',
    '> [!info] 按任务书附录 D 自动给出历史错题/半对题的建议错因分类，供审批点 2 抽查确认。后续新题由 AI 批改时直接输出 `错因类型`，**仅「知识错误」进入复习队列**。',
    '',
    `- **分布汇总**：知识错误 **${typeCounts['知识错误']}** | 表达不完整 **${typeCounts['表达不完整']}** | 审题问题 **${typeCounts['审题问题']}** | 题目/批改问题 **${typeCounts['题目/批改问题']}**`,
    '',
    '| 日期 | 测验与题号 | 判定 | 把握 | 归属知识点 | 建议错因 | 进复习队列 | 依据节选 |',
    '|---|---|---|---|---|---|---|---|',
    ...wrongSuggestions.map((s) => `| ${s.date} | [[${s.quizLink}#第 ${s.qno} 题\\|${s.quizBase} 第${s.qno}题]] | ${s.judge} | ${s.conf ? `${s.conf}/5` : '—'} | ${s.kpId} ${s.kpName} | **${s.errorType}**${s.explicitType ? '' : '（建议）'} | ${s.enterReview ? '是' : '否'} | ${s.feedback.replace(/^>\s*/gm, '').replace(/\|/g, '/').replace(/\s+/g, ' ').trim().slice(0, 48)} |`),
    '',
  ].join('\n');

  return {
    ledgerMd,
    dupMd,
    errMd,
    stats: {
      totalKps: records.length,
      counts,
      weakTotal: weakRows.length,
      weakMapped: weakMapping.filter((x) => x.kpId !== 'UNMAPPED').length,
      weakUnmapped: weakMapping.filter((x) => x.kpId === 'UNMAPPED').length,
      dupPairs: dupPairs.length,
      wrongTotal: wrongSuggestions.length,
      typeCounts,
    },
    records,
  };
}

// ---------- 阶段 4：里程碑第二轮靶向选点、按知识点复习、变式题转稳定与跳过记录 ----------
function parseMissingLog(md) {
  const out = [];
  for (const line of norm(md).split('\n')) {
    if (!/^\|/.test(line) || /^\|\s*(日期|[-:]+)\s*\|/.test(line)) continue;
    const c = line.split('|').slice(1, -1).map((x) => x.trim());
    if (c.length < 7 || c[6] === '已补讲') continue;
    out.push({ date: c[0], kpId: c[1], name: c[2], level: c[3], source: c[4], reason: c[5], status: c[6] });
  }
  return out;
}

function selectMilestoneRound2Items({ records = [], missingLogMd = '', milestoneUnits = [], weightMap = {} }) {
  const unitSet = new Set(milestoneUnits.map((u) => pad2(u)));
  const missing = parseMissingLog(missingLogMd);
  const byId = new Map();
  for (const r of records) {
    if (r.level === '点到' || r.level === '不讲') continue;
    if (unitSet.size && (!r.unit || !unitSet.has(pad2(r.unit)))) continue;
    const knowledgeUnresolved = (r.unresolved || []).filter((u) => !u.errorType || u.errorType === '知识错误');
    if (r.status !== '不稳' && !knowledgeUnresolved.length) continue;
    const weight = Number(weightMap[r.id] || r.weight || 3);
    const hasHigh = knowledgeUnresolved.some((u) => u.severity === '高把握错');
    const maxSev = knowledgeUnresolved.reduce((acc, u) => Math.max(acc, u.severity === '高把握错' ? 3 : u.severity === '错' ? 2 : 1), 1);
    const priority = Math.round(weight * maxSev * (hasHigh ? 1.5 : 1) * 10) / 10;
    byId.set(r.id, {
      id: r.id,
      name: r.name,
      level: r.level,
      unit: r.unit,
      priority,
      hasHighConfError: hasHigh,
      unresolved: knowledgeUnresolved,
      missingFeedback: [],
    });
  }
  for (const m of missing) {
    if (m.level === '点到') continue;
    if (!byId.has(m.kpId)) {
      byId.set(m.kpId, {
        id: m.kpId,
        name: m.name,
        level: m.level,
        unit: '',
        priority: 9,
        hasHighConfError: false,
        unresolved: [],
        missingFeedback: [m.reason],
      });
    } else {
      byId.get(m.kpId).missingFeedback.push(m.reason);
      byId.get(m.kpId).priority += 2;
    }
  }
  return [...byId.values()].sort((a, b) => b.priority - a.priority);
}

function selectDueKpRecall({ records = [], today = '', cap = 6, studiedUnits = null }) {
  if (studiedUnits !== null && typeof studiedUnits.has !== 'function') throw Error('已学课程集合格式无效');
  const hasStudied = studiedUnits !== null;
  const list = [];
  for (const r of records) {
    if (r.id === 'UNMAPPED' || !r.unit || r.level === '点到' || r.level === '不讲') continue;
    if (hasStudied && !studiedUnits.has(pad2(r.unit))) continue;
    const isUnstable = r.status === '不稳';
    const nextReview = r.nextReview || r.nextCheck;
    const isDue = nextReview && today && nextReview <= today;
    if (!isUnstable && !isDue) continue;
    const hasHigh = (r.unresolved || []).some((u) => u.severity === '高把握错');
    list.push({
      id: r.id,
      name: r.name,
      unit: r.unit,
      status: r.status,
      nextReview: nextReview || today,
      unresolvedCount: (r.unresolved || []).length,
      score: (hasHigh ? 10 : 0) + (isUnstable ? 5 : 0) + (isDue ? 3 : 0),
    });
  }
  list.sort((a, b) => b.score - a.score || String(a.nextReview).localeCompare(String(b.nextReview)));
  return list.slice(0, cap);
}

function nextIntervalDays(curDays, passed, intervals = [3, 14, 30]) {
  if (!passed) return intervals[0] || 3;
  const idx = intervals.findIndex((d) => d > (Number(curDays) || 0));
  return idx >= 0 ? intervals[idx] : intervals[intervals.length - 1] * 2;
}

function applyVariantPass(records, kpId, evidenceNote = '独立通过变式题') {
  return (records || []).map((r) => {
    if (r.id !== kpId) return r;
    const ev = [...(r.evidence || []), `${evidenceNote} ✅（独立）`];
    return { ...r, status: '稳定', unresolved: [], evidence: ev, round: Math.max(2, Number(r.round) || 1) };
  });
}

function appendSkipRecord(existingMd, { today = '', unit = '', reason = '' }) {
  const header = [
    '# 开课前置检查跳过记录',
    '',
    '| 日期 | 跳过进入的课程 | 跳过原因 |',
    '|---|---|---|',
  ].join('\n');
  const base = norm(existingMd).trim() || header;
  const row = `| ${today || '—'} | 第 ${pad2(unit)} 课 | ${String(reason || '未填写').replace(/\|/g, '｜')} |`;
  return `${base}\n${row}\n`;
}

function lib_ledger() { return lib_ledger; }
Object.assign(lib_ledger, {
  ERROR_TYPES,
  parseExplicitErrorType,
  suggestErrorType,
  shouldEnterReview,
  parseKnowledgeItems,
  parseWeakPointRows,
  findDuplicateWeakPoints,
  parseQuizQuestions, attemptEvidence, recordAttempt, questionSection, isDelayed, verificationBaseline,
  buildMasteryLedger,
  parseMissingLog,
  selectMilestoneRound2Items,
  selectDueKpRecall,
  nextIntervalDays,
  applyVariantPass,
  appendSkipRecord,
});
module.exports = lib_ledger;
