/**
 * 纯函数核心模块（Scripts/lib_core.js）—— 不依赖 Obsidian API，可直接用 `node --test` 运行单测。
 * 注意：Templater 会把 Scripts/ 下的每个 .js 都当成用户函数加载，所以 module.exports 必须是函数。
 */

const JUDGE = { success: '✅', warning: '⚠️', failure: '❌' };
const JUDGE_SCORE = { '✅': 1, '⚠️': 0.5, '❌': 0 };
const RUBRIC_RE = /\n*(?:>\s*)?【得分点】[^\n]*\n([\s\S]*?)(?:\n(?:>\s*)?【\/得分点】[^\n]*|(?=\n\*\*我的回答)|\s*$)/g;

const isNone = (v) => /^(无|没有|不需要|none|-)?$/i.test(String(v || '').trim()) && String(v || '').trim() !== '';
const isEmpty = (v) => !String(v === undefined || v === null ? '' : v).trim();
const notShellEnv = (shell) => /powershell|pwsh|cmd/i.test(String(shell || ''));

const addDays = (d, n) => new Date(Date.parse(d) + n * 86400000).toISOString().slice(0, 10);
const daysBetween = (a, b) => Math.round((Date.parse(b) - Date.parse(a)) / 86400000);
const fmtScore = (x) => (Number.isInteger(x) ? String(x) : x.toFixed(1).replace(/\.0$/, ''));

function parseFrontmatter(text) {
  const m = String(text || '').replace(/\r/g, '').match(/^---\n([\s\S]*?)\n---/);
  const fm = {};
  if (!m) return fm;
  for (const line of m[1].split('\n')) {
    const kv = line.match(/^([^:#\s][^:]*):\s*(.*)$/);
    if (!kv) continue;
    let v = kv[2].trim();
    if (/^".*"$/.test(v)) { try { v = JSON.parse(v); } catch (_) { v = v.slice(1, -1); } }
    else if (/^'.*'$/.test(v)) v = v.slice(1, -1).replace(/''/g, "'");
    fm[kv[1].trim()] = v;
  }
  return fm;
}

// 优先读 CLAUDE.md 顶部 YAML frontmatter 的 mode，老项目无 frontmatter 时回退正则匹配
function getMode(claudeMd) {
  const fm = parseFrontmatter(claudeMd);
  const m = String(fm.mode || '').trim().toLowerCase();
  if (m === 'skill' || m === 'book') return m;
  return /^-\s*学习方式[：:]\s*技能模式/m.test(String(claudeMd || '')) ? 'skill' : 'book';
}

const isSkillMode = (claudeMd) => getMode(claudeMd) === 'skill';

function getBookMeta(claudeMd) {
  const fm = parseFrontmatter(claudeMd);
  const profile = /^(theory|engineering|humanities)$/.test(String(fm.book_profile || '').trim())
    ? String(fm.book_profile).trim() : 'humanities';
  const sourceLang = String(fm.source_language || '').trim().toLowerCase();
  const readingLang = String(fm.reading_language || 'zh').trim().toLowerCase();
  return {
    bookProfile: profile,
    sourceLang,
    readingLang,
    needsBilingual: !!(sourceLang && readingLang && sourceLang !== readingLang),
  };
}

function extractRubric(qText, fallbackNo) {
  const raw = String(qText || '');
  const hm = raw.match(/^## 第\s*(\d+)\s*题/m);
  const qno = hm ? String(Number(hm[1])) : String(fallbackNo || '');
  const found = [];
  const clean = raw.replace(RUBRIC_RE, (_, inner) => {
    const txt = String(inner || '').split('\n').map((l) => l.replace(/^\s*>\s?/, '').trim()).filter(Boolean).join('\n');
    if (txt) found.push(txt);
    return '\n';
  }).replace(/\n{3,}/g, '\n\n').trim();
  return { clean, qno, rubric: found.join('\n').trim() };
}

function parseRecallBank(body, expected) {
  const text = String(body || '').replace(/\r/g, '').replace(/^[ \t]*===第[ \t]*\d+[ \t]*题===[ \t]*$/gm, '');
  const heads = [...text.matchAll(/^## 第\s*(\d+)\s*题[^\n]*$/gm)];
  if (!expected || heads.length !== expected) return null;
  const questions = heads.map((head, i) => text.slice(head.index, heads[i + 1]?.index).trim());
  const valid = questions.every((q, i) => Number(heads[i][1]) === i + 1
    && /^>\s*\[!question\][^\n]*\n>\s*\S/m.test(q)
    && q.split('\n').some(l=>/^>\s*\S/.test(l)&&!/^>\s*(?:\[!|(?:目标|知识点)[：:])/.test(l))
    && /\*\*我的回答[：:]\*\*$/.test(q)
    && /【\/得分点】/.test(q)
    && extractRubric(q).rubric);
  return valid ? questions : null;
}

function judgeOf(text) {
  const m = String(text || '').match(/^>\s*\[!(success|warning|failure)\](?![ \t]*(?:✍️?[ \t]*)?高把握错因归因|[ \t]*(?:⏳ )?第 \d+ 题(?:批改中|这次没批改上))/m);
  return m ? JUDGE[m[1]] : null;
}

function parseQuizResults(content) {
  const text = String(content || '').replace(/\r/g, '');
  const heads = [...text.matchAll(/^## 第\s*(\d+)\s*题/gm)];
  const out = [];
  heads.forEach((h, i) => {
    const sec = text.slice(h.index, i + 1 < heads.length ? heads[i + 1].index : undefined).split(/^## 测验总结/m)[0];
    if (sec.includes('<!-- STUDY_TEACHING_GAP -->')) return;
    const js = [...sec.matchAll(/^>\s*\[!(success|warning|failure)\](?![ \t]*(?:✍️?[ \t]*)?高把握错因归因|[ \t]*(?:⏳ )?第 \d+ 题(?:批改中|这次没批改上))/gm)];
    if (!js.length) return;
    const cs = [...sec.matchAll(/^把握：([1-5])\/5\s*$/gm)];
    out.push({ q: Number(h[1]), judge: JUDGE[js[js.length - 1][1]], conf: cs.length ? Number(cs[cs.length - 1][1]) : null });
  });
  return out;
}

// 分数、完成排期、独立掌握分别取证。排期必须能追溯到唯一一道题。
function reviewEvidence(fm, content) {
  const all = parseQuizResults(content);
  if (fm.kind !== '复习') return { results: all, review: [] };
  const count = Number(fm.review_questions);
  const mapped = Number.isSafeInteger(count) && count > 0;
  const seen = new Set();
  const results = all.filter(r => r.conf && r.q >= 1 && (!mapped || r.q <= count));
  for (const r of results) {
    if (seen.has(r.q)) return {results:results.filter(x=>results.filter(y=>x.q===y.q).length===1),review:[]};
    seen.add(r.q);
  }
  const review = [];
  if (Array.isArray(fm.review) && mapped && fm.review.length === count &&
      (!fm.review_mode || ['calendar','skipped'].includes(fm.review_mode)) && !fm.teaching_gap) {
    const headings = [...content.matchAll(/^## 第\s*(\d+)\s*题/gm)].map(m=>Number(m[1]));
    if (headings.some((q,i)=>q!==i+1) || headings.length>count) return { results, review };
    const rows = fm.review.map(line => String(line).split('|'));
    const keys = rows.map(([link,which,date]) => [link.replace(/\.md$/,''),which,date].join('|'));
    for (const result of results) {
      const index = result.q - 1;
      const [link, which, date] = rows[index];
      if (rows[index].length !== 3 || !link || !/^D\+\d+(?:\(旧\))?$/.test(which) ||
          !/^\d{4}-\d{2}-\d{2}$/.test(date) || keys.indexOf(keys[index]) !== keys.lastIndexOf(keys[index])) continue;
      review.push({ link, which, date, mode: fm.review_mode || 'calendar', question: result.q,
        itemScore: scoreOf([result]).text });
    }
  }
  return { results, review };
}

function redoFeedback(results, questions) {
  const first = results.find(r => r.q === 1);
  const graded = questions.find(q => q.qno === 1);
  if (!first || !graded) return '- **独立重做**：本次缺少完整判定。';
  if (!graded.independent) return '- **反馈后重做**：保留判分，独立性证据不足。';
  return '- **反馈后重做**：' + (first.judge === '✅' ? '本次变式答对，延迟检验沿用原排期。' : '本次仍有缺口，随原复习再看。');
}

function practiceEvidence(text, number) {
  const body = String(text || '').replace(/\r/g,'').trim();
  if (/^(?:# 第.*课验收结果|.*通过[：:]?\s*\d+\s*\/\s*\d+)/m.test(body) && (body.match(/^# 第/gm)||[]).length!==1) return null;
  const header = body.match(/^# 第\s*(\d+)\s*课验收结果\s*$/m);
  const sums = [...body.matchAll(/^-\s*通过[：:]?\s*(\d+)\s*\/\s*(\d+)\s*$/gm)];
  if (!header || Number(header[1]) !== Number(number) || sums.length !== 1) return null;
  const [, pass, total] = sums[0].map(Number);
  const tasks = [...body.matchAll(/^-\s*(✅|❌)\s*任务\s*(\d+)[：:]/gm)];
  const ids = tasks.map(t=>Number(t[2]));
  // 旧课的一项任务可拆为多个检查点，必须全部通过才能关闭该任务。
  if (!total || pass > total || tasks.length !== total || tasks.filter(t=>t[1]==='✅').length !== pass ||
      ids[0]!==1 || ids.some((id,i)=>i && id!==ids[i-1] && id!==ids[i-1]+1)) return null;
  if (body.split('\n').filter(l=>/^-\s*(?:✅|❌)/.test(l)).length!==total) return null;
  const checks = body.match(/^- 行为验证：.*$/gm) || [];
  const behavior = checks.length===1 && /^- 行为验证：通过（受控输入）$/m.test(body) && pass===total;
  return { pass, total, tasks, behavior };
}

function reconcilePractice(rows, body, number, source) {
  const check = practiceEvidence(body,number);
  if (!check) return rows;
  const unit = String(number).padStart(2,'0');
  return rows.map(row=>{
    if (!row.includes(source) || !/\|\s*待巩固\s*\|\s*$/.test(row)) return row;
    const matches = check.tasks.filter(t=>row.startsWith('| [L'+unit+'-任务'+t[2]+']'));
    if(!matches.length || matches.some(t=>t[1]!=='✅')) return row;
    return row.replace(/待巩固(?=\s*\|\s*$)/, '复验通过（交付）');
  });
}

function learningEvidenceView(progress, files, dir) {
  const lines = [];

  const tasks = new Map();
  const statuses = new Map(parseProgressRows(progress).map(r=>[r.link,r.status]));
  for (const {path,content} of files) {
    const name = dir ? path.slice(dir.length+1) : path;
    const report = name.match(/^实操\/(\d+)-验收结果\.md$/);
    if (report) {
      const result=practiceEvidence(content,report[1]);
      if (result) {
        tasks.set(report[1],result);
        if (result.behavior) lines.push('- 第 '+report[1]+' 课 · 受控输入行为通过，独立迁移另计。');
      }
      continue;
    }
    const fm = parseFrontmatter(content);
    const ref = '[['+path.slice(0,-3)+'|'+name.split('/').pop().slice(0,-3)+']]';
    if (/^轮次\//.test(name) && fm.status==='已完成' && /^\|.*\|\s*未作答\s*\|/m.test(content)) {
      lines.push('- '+ref+' · 材料已完成，表内仍有未作答项。');
    }
    if (fm.type!=='测验' || !/^测验\/[^/]+\.md$/.test(name)) continue;
    if (['进行中','待结算'].includes(fm.status)) {
      const chapter=String(fm.chapter||'').replace(/^\[\[|\]\]$/g,'').split('|')[0];
      const status=statuses.get(chapter);
      lines.push('- '+ref+' · '+fm.status+(status?'（进度表阶段：'+status+'）':'')+'，原进度待结算。');
      continue;
    }
    if (!['已完成','已结束（含教学疑点）'].includes(fm.status)) continue;
    const { results: grades } = reviewEvidence(fm, content);
    const score = scoreOf(grades);
    if (score.total && fm.score && score.text!==fm.score) lines.push('- '+ref+' · 历史 '+fm.score+'，正文判定 '+score.text+'，差异待核对。');
    if (fm.kind==='复习') {
      const size=(content.split('\n---')[0].match(/^\s*- .*\|D\+/gm)||[]).length;
      if (size>grades.length && !fm.review_questions) lines.push('- '+ref+' · 原计划 '+size+' 项，正文仅 '+grades.length+' 道有判定，历史日期保留。');
    }
  }
  const passed = [...tasks].filter(([,t])=>t.pass===t.total).map(([no])=>no);
  const resolved = progress.split('\n').filter(l=>passed.some(no=>l.startsWith('| [L'+no+'-任务') && l.includes('/实操/'+no+'-验收结果]]')) && /待巩固/.test(l));
  if (resolved.length) lines.push('- 历史实操待巩固 '+resolved.length+' 条对应最新交付已通过，知识状态单独验证。');
  if (tasks.size) lines.unshift('- 有验收结果的课程中 '+passed.length+'/'+tasks.size+' 课交付通过。文件和语法检查只作为交付证据。');
  if (!lines.length) return '';
  const history = lines.filter(line=>line.includes('差异待核对') || line.includes('历史日期保留'));
  const current = lines.filter(line=>!history.includes(line));
  if (history.length) current.push('\n> [!note]- 历史测验差异（'+history.length+' 份，原分数和排期保留）\n'+history.map(line=>'> '+line).join('\n'));
  return '\n## 学习记录核对\n\n'+current.join('\n')+'\n';
}

function scoreOf(results) {
  const total = results.length;
  const got = results.reduce((a, r) => a + (JUDGE_SCORE[r.judge] || 0), 0);
  return { got, total, text: `${fmtScore(got)}/${total}` };
}

function parseEndSections(body) {
  const text = String(body || '').replace(/\r/g, '');
  const sec = (name) => {
    const m = text.match(new RegExp(`^###\\s*${name}[^\\n]*\\n([\\s\\S]*?)(?=^#{1,3}\\s|^STATUS|$(?![\\s\\S]))`, 'm'));
    return m ? m[1].split('\n').map((l) => l.replace(/^\s*[-*]\s+/, '').trim()).filter((l) => l && !/^[（(]?(无|没有)[）)]?$/.test(l) && !/^[（(]/.test(l)) : [];
  };
  const head = text.search(/^## 测验总结/m);
  return {
    feedback: (head === -1 ? text : text.slice(0, head)).trim(),
    weak: sec('暴露的薄弱点'),
    solid: sec('已巩固'),
    cards: sec('卡片草稿').filter((l) => l.includes('::')).map((l) => l.replace(/<br>/g, ' ')),
  };
}

const cellsOf = (line) => {
  const cells=[''];let wiki=0;
  for(let i=0;i<line.length;i++){
    if(line.slice(i,i+2)==='[['){wiki++;cells[cells.length-1]+='[[';i++;continue;}
    if(wiki&&line.slice(i,i+2)===']]'){wiki--;cells[cells.length-1]+=']]';i++;continue;}
    if(line[i]==='|'&&!wiki){cells.push('');continue;}
    cells[cells.length-1]+=line[i];
  }
  return cells;
};

// 进度表结算：支持读后测验（兼容自定义复习周期）、复习打卡、以及读书模式「已略读 / 已跳过」
function parseReviewDays(spec) {
  const nums = String(spec || '').split(/[,，\s/]+/).map((x) => Number(x.trim())).filter((n) => Number.isFinite(n) && n > 0 && n <= 365);
  return nums.length ? [...new Set(nums)].sort((a, b) => a - b).slice(0, 4) : null;
}

// 根据复习周期生成 4 列准确标签（不删除旧的第 1 列，保证历史日期逐字保留）
function reviewColLabels(reviewDays) {
  const days = Array.isArray(reviewDays) && reviewDays.length ? reviewDays : [1, 3, 7, 14];
  const labels = ['D+1', 'D+3', 'D+7', 'D+14'];
  const offset = Math.max(0, 4 - days.length);
  for (let i = 0; i < offset; i++) labels[i] = `D+${[1, 3, 7, 14][i]}(旧)`;
  days.slice(0, 4).forEach((d, idx) => { labels[offset + idx] = `D+${d}`; });
  return labels;
}

function buildReviewColMap(reviewDays) {
  const labels = reviewColLabels(reviewDays);
  const col = { 'D+1': 4, 'D+3': 5, 'D+7': 6, 'D+14': 7 };
  labels.forEach((lbl, idx) => { col[lbl] = 4 + idx; });
  const days = Array.isArray(reviewDays) && reviewDays.length ? reviewDays : [1, 3, 7, 14];
  const offset = Math.max(0, 4 - days.length);
  const gap = { 4: 0, 5: 2, 6: 4, 7: 7 };
  for (let idx = 1; idx < days.length; idx++) {
    gap[4 + offset + idx] = Math.max(1, days[idx] - days[idx - 1]);
  }
  return { labels, col, gap };
}

// 只更新进度表表头中的 4 个复习列名，表格数据行（含所有历史日期）一字不动
function syncProgressReviewHeaders(progress, reviewDays) {
  const labels = reviewColLabels(reviewDays);
  const lines = String(progress || '').split('\n');
  let changed = false;
  for (let i = 0; i < lines.length; i++) {
    if (/^\|\s*课程\s*\|\s*状态\s*\|\s*学习日期\s*\|/.test(lines[i])) {
      const next = `| 课程 | 状态 | 学习日期 | 复习 ${labels[0]} | 复习 ${labels[1]} | 复习 ${labels[2]} | 复习 ${labels[3]} | 测验得分 |`;
      if (lines[i] !== next) { lines[i] = next; changed = true; }
      break;
    }
  }
  return { text: lines.join('\n'), changed, labels };
}

function settleProgressText(progress, o) {
  const lines = String(progress || '').split('\n');
  const norm = (s) => String(s || '').replace(/\\+$/,'').replace(/\.md$/, '').trim();
  const rowIdx = (link) => lines.findIndex((l) => /^\|\s*\[\[/.test(l) && norm((l.match(/\[\[([^\]|]+)/) || [])[1]) === norm(link));
  const changed = [];
  const completedReviews = [];
  const c10 = (c) => { if (c.length === 9) c.splice(7, 0, '  '); while (c.length < 10) c.splice(c.length - 1, 0, ' '); return c; };
  if (o.kind === '已略读' || o.kind === '已跳过') {
    const i = rowIdx(o.chapter);
    if (i !== -1) {
      const c = c10(cellsOf(lines[i]));
      c[2] = ` ${o.kind} `;
      c[3] = o.today ? ` ${o.today} ` : '  ';
      c[4] = ' — '; c[5] = ' — '; c[6] = ' — '; c[7] = ' — ';
      c[8] = o.kind === '已略读' ? ' 略读 ' : ' 跳过 ';
      lines[i] = c.join('|'); changed.push(o.chapter);
    }
  } else if (o.kind === '读后') {
    const i = rowIdx(o.chapter);
    if (i !== -1) {
      const c = c10(cellsOf(lines[i]));
      const days = Array.isArray(o.reviewDays) && o.reviewDays.length ? o.reviewDays : [1, 3, 7, 14];
      const slots = ['—', '—', '—', '—'];
      const offset = Math.max(0, 4 - days.length);
      days.slice(0, 4).forEach((d, idx) => { slots[offset + idx] = addDays(o.today, d); });
      c[2] = ' 已测验 '; c[3] = ` ${o.today} `;
      c[4] = ` ${slots[0]} `; c[5] = ` ${slots[1]} `; c[6] = ` ${slots[2]} `; c[7] = ` ${slots[3]} `;
      c[8] = ` ${o.score} `;
      lines[i] = c.join('|'); changed.push(o.chapter);
    }
  } else {
    const { col, gap } = buildReviewColMap(o.reviewDays);
    for (const r of o.review || []) {
      if (o.requireQuestion && (!Number.isInteger(r.question) || r.question<1 || !r.date || !r.itemScore)) continue;
      const i = rowIdx(r.link);
      if (i === -1) continue;
      const c = c10(cellsOf(lines[i]));
      const k = reviewSlot(c, col[r.which], r);
      if (!k || (o.requireQuestion && (c[k].trim().slice(0,10)>o.today ||
          (r.mode!=='skipped' && col[r.which]!==k)))) continue;
      const dateOnly = c[k].trim().slice(0, 10);
      c[k] = ` ${dateOnly} ✅ `;
      if (dateOnly < o.today) {
        let base = o.today;
        for (let j = k + 1; j <= 7; j++) {
          if (/^\s*—\s*$/.test(c[j] || '')) continue;
          if (/^\s*\d{4}-\d{2}-\d{2}\s*$/.test(c[j] || '')) { base = addDays(base, gap[j]); c[j] = ` ${base} `; }
        }
      }
      const done = [4, 5, 6, 7].every((j) => /✅|—/.test(c[j] || ''));
      // 只有该课在薄弱点表中也没有待巩固项时，才允许标为「已掌握」
      const chUnit = (norm(r.link).split('/').pop().match(/^(\d+)/) || [])[1];
      const hasOpenWeak = chUnit && lines.some((l) => /^\|/.test(l) && /待巩固/.test(l) && new RegExp(`/${chUnit}-`).test(l));
      c[2] = done && (o.requireQuestion ? r.independentPass === true : o.evidenceVerified === true) && !(o.weak || []).length && !hasOpenWeak ? ' 已掌握 ' : ' 复习中 ';
      lines[i] = c.join('|'); changed.push(r.link);
      completedReviews.push({ ...r, date: dateOnly });
    }
  }
  let text = lines.join('\n');
  const wk = text.match(/## 薄弱点\n(?:[^|\n#][^\n]*\n|\n)*(\|[^\n]*\n\|[-| ]+\|(?:\n(?:\|[^\n]*\n?)*)?)/);
  if (wk) {
    let table = wk[1].replace(/\n?$/, '\n');
    // 解决标准：只有通过独立变式题（复习 / 第二轮 / verifiedByVariant）才允许将薄弱点标为「已巩固」
    const canResolve = o.verifiedByVariant === true || (o.evidenceVerified === true && (o.kind === '复习' || o.kind === '第二轮'));
    if (canResolve) {
      for (const s of o.solid || []) {
        table = table.split('\n').map((l) => (/^\|/.test(l) && l.includes(s.slice(0, 20)) ? l.replace(/\|\s*待巩固\s*\|\s*$/, '| 已巩固 |') : l)).join('\n');
      }
    }
    for (const w of o.weak || []) {
      const t = w.replace(/\|/g, '/');
      if (table.includes(t.slice(0, 20))) continue;
      table += `| ${t} | [[${norm(o.quiz)}]] | ${o.today} | 待巩固 |\n`;
    }
    text = text.replace(wk[1], () => table);
  }
  return { text: markSkippedReviewsCompleted(text, completedReviews), changed, completedReviews };
}

function reviewSlot(cells, preferred, review) {
  const matches = (k) => {
    const cell = (cells[k] || '').trim();
    return /^\d{4}-\d{2}-\d{2}(?:\s*⏭)?$/.test(cell)
      && (!review.date || cell.startsWith(review.date))
      && (review.mode === 'skipped' ? cell.endsWith('⏭') : review.mode !== 'calendar' || !cell.endsWith('⏭'));
  };
  if (preferred && matches(preferred)) return preferred;
  // 历史待补记录的 D+ 标签可能早于当前表头，按唯一的原定日期查找。
  if (review.mode !== 'skipped' || !review.date) return null;
  const candidates = [4, 5, 6, 7].filter(matches);
  return candidates.length === 1 ? candidates[0] : null;
}

function markSkippedReviewsCompleted(text, completed) {
  if (!completed.length) return text;
  return text.replace(/(^## 跳过的复习（有空补回）\r?\n)([\s\S]*?)(?=\n## |(?![\s\S]))/m, (_, heading, body) => {
    for (const item of completed) {
      const link = String(item.link || '').replace(/\.md$/, '');
      const signature = `| [[${link}]] | ${item.which} | ${item.date} |`;
      body = body.split('\n').map((line) => line.startsWith(signature)
        ? line.replace(/\|\s*待补\s*\|(?=\r?$)/, '| 已补回 |') : line).join('\n');
    }
    return heading + body;
  });
}

// 跳过本次到期复习：在进度表对应格标 ⏭（不再骚扰开新课），并登记到「## 跳过的复习（有空补回）」
function skipDueReviews(progress, items, today, reviewDays) {
  const lines = String(progress || '').split('\n');
  const norm = (s) => String(s || '').replace(/\.md$/, '').trim();
  const { col } = buildReviewColMap(reviewDays);
  const skipped = [];
  for (const r of items || []) {
    const k = col[r.which];
    const i = lines.findIndex((l) => /^\|\s*\[\[/.test(l) && norm((l.match(/\[\[([^\]|]+)/) || [])[1]) === norm(r.link));
    if (i === -1 || !k) continue;
    const c = cellsOf(lines[i]);
    if (c.length < 10) continue;
    const cur = (c[k] || '').trim();
    if (!/^\d{4}-\d{2}-\d{2}$/.test(cur) || cur > today || (r.date && cur !== r.date)) continue;
    c[k] = ` ${cur} ⏭ `;
    lines[i] = c.join('|');
    skipped.push({ link: norm(r.link), which: r.which, origDate: cur, skippedDate: today });
  }
  let text = lines.join('\n');
  if (!skipped.length) return { text, skipped };
  const secHead = '## 跳过的复习（有空补回）';
  if (!text.includes(secHead)) {
    const block = `\n${secHead}\n| 课程 | 复习节点 | 原定日期 | 跳过日期 | 状态 |\n|---|---|---|---|---|\n`;
    const logIdx = text.indexOf('\n## 学习日志');
    text = logIdx !== -1 ? text.slice(0, logIdx) + block + text.slice(logIdx) : text.trimEnd() + '\n' + block;
  }
  const m = text.match(/## 跳过的复习（有空补回）\n(?:[^|\n#][^\n]*\n|\n)*(\|[^\n]*\n\|[-| ]+\|(?:\n(?:\|[^\n]*\n?)*)?)/);
  if (m) {
    let table = m[1].replace(/\n?$/, '\n');
    for (const s of skipped) {
      const sig = `| [[${s.link}]] | ${s.which} | ${s.origDate} |`;
      if (table.includes(sig)) continue;
      table += `${sig} ${s.skippedDate} | 待补 |\n`;
    }
    text = text.replace(m[1], () => table);
  }
  return { text, skipped };
}

function parseSkippedReviews(progress) {
  const m = String(progress || '').replace(/\r/g, '').match(/## 跳过的复习（有空补回）\n([\s\S]*?)(?=\n## |$)/);
  if (!m) return [];
  const out = [];
  for (const line of m[1].split('\n')) {
    if (!/^\|\s*\[\[/.test(line)) continue;
    const c = line.split('|').map((x) => x.trim());
    if (c.length < 6 || c[5] !== '待补') continue;
    const link = (c[1].match(/\[\[([^\]|]+)/) || [])[1];
    if (link) out.push({ link, which: c[2], date: c[3], skippedDate: c[4] });
  }
  return out.sort((a, b) => a.date.localeCompare(b.date));
}

// 卡片背面拆分为「上方精炼核心答案 + 下方详细讲解」，100% 兼容旧卡
function splitCardAnswer(rawAnswer) {
  const raw = String(rawAnswer || '').replace(/\r/g, '').trim();
  if (!raw) return { answer: '', explain: '' };
  const explicit = raw.split(/\s*\|\|\|\s*|\s*<br>\s*---+\s*<br>\s*|\s*【讲解】[：:]?\s*/);
  if (explicit.length >= 2) {
    return { answer: explicit[0].trim(), explain: explicit.slice(1).join('\n').trim() };
  }
  if (raw.length <= 28) return { answer: raw, explain: '' };
  const m = raw.match(/^([^。；\n]{4,48}?)(?:([：:])\s*(.+)|[（(]([^）)]{6,})[）)]\s*(.*)|([。；])\s*(.+))$/);
  if (m) {
    if (m[2] && m[3]) return { answer: m[1].trim(), explain: m[3].trim() };
    if (m[4]) return { answer: m[1].trim(), explain: (m[4] + (m[5] ? ' ' + m[5] : '')).trim() };
    if (m[6] && m[7]) return { answer: (m[1] + m[6]).trim(), explain: m[7].trim() };
  }
  return { answer: raw, explain: '' };
}

// 从实操验收结果中提取 ❌ 失败项，生成按「课号+任务号」强去重的薄弱点与双段卡片草稿
function extractCheckMistakes(checkMd, lessonNo) {
  const nn = String(lessonNo || '').padStart(2, '0');
  const lines = String(checkMd || '').replace(/\r/g, '').split('\n');
  const out = [];
  for (let i = 0; i < lines.length; i++) {
    const m = lines[i].match(/^-\s*❌\s*(任务\s*\d+)[：:]\s*(.+)$/);
    if (!m) continue;
    const taskId = m[1].replace(/\s+/g, '');
    const taskDesc = m[2].trim();
    let hint = '';
    if (i + 1 < lines.length) {
      const hm = lines[i + 1].match(/^\s*-\s*提示[：:]\s*(.+)$/);
      if (hm) hint = hm[1].trim();
    }
    const key = `[L${nn}-${taskId}]`;
    const weakPoint = `${key} 第 ${nn} 课实操${taskId}未通过（${taskDesc}）：${hint || '需核对实操步骤与验收标准'}`;
    const cardQ = `第 ${nn} 课实操${taskId}（${taskDesc.slice(0, 36)}）易错点是什么？`;
    const cardA = `${hint ? hint.slice(0, 48) : '核对实操输出与权限/格式'} ||| ${key} 实操验收要求：${taskDesc}。上次报错提示：${hint || '见对应验收结果文件'}`;
    out.push({ key, taskId, taskDesc, hint, weakPoint, cardDraft: `${cardQ}::${cardA}` });
  }
  return out;
}

// 聚合某一课在历史轮次中暴露的四源薄弱信号（薄弱点表 + 实操失败 + 划线提问 + 低 ease 难卡）
function collectLessonWeakness(lessonNo, opts = {}) {
  const nn = String(lessonNo || '').padStart(2, '0');
  const num = Number(lessonNo);
  const titleKw = String(opts.lessonTitle || '').replace(/^\d+-/, '').trim();
  const matchLesson = (s) => {
    const txt = String(s || '');
    if (new RegExp(`(?:^|[/\\s\\[L])${nn}[-课]`).test(txt)) return true;
    if (titleKw && titleKw.length >= 3 && txt.includes(titleKw.slice(0, 4))) return true;
    return false;
  };
  const weakPoints = [];
  const wkSec = (String(opts.progress || '').replace(/\r/g, '').match(/## 薄弱点\n([\s\S]*?)(?=\n## |$)/) || [])[1] || '';
  for (const line of wkSec.split('\n')) {
    if (!/^\|/.test(line) || /^\|\s*[-:]/.test(line) || /^\|\s*知识点/.test(line)) continue;
    const c = line.split('|').map((x) => x.trim());
    if (c.length < 5 || c[4] !== '待巩固') continue;
    if (matchLesson(c[1]) || matchLesson(c[2])) {
      weakPoints.push({ text: c[1], source: c[2], highConf: /高把握错误/.test(c[1]) });
    }
  }
  weakPoints.sort((a, b) => Number(b.highConf) - Number(a.highConf));
  const failedChecks = extractCheckMistakes(opts.checkMd || '', num);
  const qaTopics = (opts.qaEntries || []).filter((q) => matchLesson(q.source) || matchLesson(q.title)).slice(0, 8);
  const hardCards = (opts.deckCards || []).filter((c) => (c.fsrs?.state ? c.difficulty >= 7 || c.lapses > 0 || c.ivl <= 3 : c.ease <= 230 || c.ivl <= 3) && (matchLesson(c.q) || matchLesson(c.a))).slice(0, 8);
  return {
    lessonNo: nn,
    weakPoints,
    failedChecks,
    qaTopics,
    hardCards,
    totalSignals: weakPoints.length + failedChecks.length + qaTopics.length + hardCards.length,
  };
}

function mainProgressTable(progress) {
  return String(progress || '').replace(/\r/g, '').split(/\n##\s+(?:薄弱点|跳过的复习|把握校准|学习日志)/)[0];
}

function parseProgressRows(text) {
  const rows = [];
  const re = /^\|\s*\[\[([^\]]+)\]\]\s*\|\s*([^|]*?)\s*\|/gm; let m;
  while ((m = re.exec(mainProgressTable(text)))) {
    const link=m[1].split('|')[0].replace(/\\+$/,'').trim();
    const base = link.split('/').pop();
    const no = (base.match(/^(\d+)/) || [])[1];
    rows.push({ link, status: m[2].trim(), no: no ? Number(no) : null, base });
  }
  return rows;
}

// 解析阅读蓝图.md 表格：| 章 | 字数 | 小节 | 建议 | 理由 |
function parseBlueprintRows(text) {
  const map = {};
  for (const line of String(text || '').replace(/\r/g, '').split('\n')) {
    if (!line.trim().startsWith('|') || /^\|\s*[-:]+\s*\|/.test(line)) continue;
    const c = line.split('|').map((x) => x.trim());
    if (c.length < 6) continue;
    const chap = c[1].replace(/^\[\[|\]\]$/g, '').split('/').pop();
    const noMatch = chap.match(/^(\d+)/);
    const rec = c[4];
    if (!noMatch || !/^(精读|略读|跳过)$/.test(rec)) continue;
    map[Number(noMatch[1])] = { no: Number(noMatch[1]), raw: chap, plan: rec, reason: c[5] || '' };
  }
  return map;
}

function targetUnitNo(projectDir, filePath, rows) {
  const rel = (p) => (projectDir ? `${projectDir}/${p}` : p);
  const inBook = filePath && filePath.startsWith(rel('资料/')) && !filePath.startsWith(rel('资料/参考/'));
  if (filePath && (filePath.startsWith(rel('章节/')) || inBook)) {
    const n = (filePath.split('/').pop().match(/^(\d+)/) || [])[1];
    if (n) return Number(n);
  }
  const r = rows.find((x) => x.status === '未开始' && x.no !== null);
  return r ? r.no : (rows.length ? null : 1);
}

function dueReviews(progress, today, reviewDays) {
  const due = [];
  const names = reviewColLabels(reviewDays);
  for (const line of mainProgressTable(progress).split('\n').filter((l) => /^\|\s*\[\[/.test(l))) {
    const cells = cellsOf(line);
    if (cells.length < 9) continue;
    const status = (cells[2] || '').trim();
    if (status === '已略读' || status === '已跳过') continue;
    const link = (line.match(/\[\[([^\]]+)\]\]/)?.[1]||'').split('|')[0].replace(/\\+$/,'').trim();
    for (let k = 0; k < 4; k++) {
      const c = (cells[4 + k] || '').trim();
      if (/^\d{4}-\d{2}-\d{2}$/.test(c) && c <= today) { due.push({ link, date: c, which: names[k] }); break; }
    }
  }
  return due.sort((a, b) => (a.date < b.date ? -1 : a.date > b.date ? 1 : 0));
}

function summaryWritten(text) {
  const m = String(text || '').replace(/\r/g, '').match(/## 我的总结\n([\s\S]*?)(?=\n## |$)/);
  return !!(m && m[1].replace(/%%[\s\S]*?%%/g, '').trim());
}

function parseMilestonesFromTaskDoc(taskMd) {
  const out = [];
  const seen = new Set();
  for (const line of String(taskMd || '').replace(/\r/g, '').split('\n')) {
    if (!/^\|/.test(line)) continue;
    const c = line.split('|').slice(1, -1).map((x) => x.trim());
    if (c.length < 4) continue;
    const mm = c[0].match(/^(M\d+)/i);
    const range = c[3].match(/(\d{1,2})\s*[–—\-～~]\s*(\d{1,2})/);
    if (!mm || !range) continue;
    const id = mm[1].toUpperCase();
    if (seen.has(id)) continue;
    seen.add(id);
    const a = Number(range[1]);
    const b = Number(range[2]);
    const units = [];
    for (let u = a; u <= b; u++) units.push(u);
    out.push({ id, title: c[0], units });
  }
  return out;
}

function detectPendingMilestoneRound2(rows, milestones, completedRound2Set, nextNo) {
  if (!Array.isArray(milestones) || !milestones.length) return null;
  const doneSet = completedRound2Set instanceof Set ? completedRound2Set : new Set(completedRound2Set || []);
  const rowMap = new Map((rows || []).map((r) => [Number(r.no), r]));
  for (const m of milestones) {
    if (doneSet.has(m.id)) continue;
    const allFinished = m.units.length > 0 && m.units.every((u) => {
      const r = rowMap.get(u);
      return r && /已测验|复习中|已掌握|已略读|已跳过/.test(r.status);
    });
    if (!allFinished) continue;
    const maxUnit = Math.max(...m.units);
    if (nextNo === null || Number(nextNo) > maxUnit) {
      return { milestone: m.id, title: m.title, units: m.units, targetPath: `轮次/${m.id}-第2轮.md` };
    }
  }
  return null;
}

function decideNext(info) {
  const {
    prep, skill, rows, due, gapDays, resumeDays, todayHead, today, quizzes,
    hasRoadmap, hasBlueprint, books, current, nextNo, nextPlan, cards,
  } = info;
  const U = skill ? '课' : '章';
  const f = prep.fm || {};
  if (!prep.exists) return { kind: 'prepCreate', label: '建好 准备.md' };
  if (isEmpty(f.练习环境)) return { kind: 'prepEnv', label: '告诉我你在哪台机器上练习（一句话）' };
  const env = !isNone(f.练习环境);
  if (env && isEmpty(f.访问方式)) return { kind: 'prepAccess', label: '告诉我你怎么进入练习机器的终端' };
  if (env && !notShellEnv(f.终端shell) && (isEmpty(f.终端shell) || isEmpty(f.环境探测日期))) return { kind: 'probe', label: '做一次环境探测（1 分钟）' };
  const unitNo = current ? current.no : nextNo;
  const pend = prep.items.filter((i) => !i.done && !i.optional && (unitNo === null ? i.due === 0 : i.due <= unitNo));
  if (pend.length) return { kind: 'prepItem', label: `准备：${pend[0].text.replace(/\s*·.*$/, '')}`, item: pend[0] };
  if (skill && !hasRoadmap) return { kind: 'roadmap', label: '生成路线图（AI 来做）' };
  if (!skill && !rows.length) return books.length ? { kind: 'import', label: `导入书籍《${books[0]}》` } : { kind: 'addBook', label: '把书放进 资料/原书' };
  if (!skill && rows.length && !hasBlueprint && !current && rows.every((r) => r.status === '未开始')) {
    return { kind: 'blueprint', label: '生成阅读蓝图（区分精读 / 略读 / 跳过）' };
  }
  if (gapDays >= resumeDays && !String(todayHead || '').includes(`接上次的进度 ${today}`)) return { kind: 'resume', label: `接上次的进度（${gapDays} 天没学了）` };
  if (quizzes.length) return { kind: 'quiz', label: `接着做测验「${quizzes[0].basename}」`, file: quizzes[0] };
  if (current) {
    const nn = String(current.no).padStart(2, '0');
    if (!current.note) return { kind: 'next', label: `准备第 ${nn} ${U}` };
    if (skill && current.check.hasScript && !(current.check.ran && current.check.pass === current.check.total)) {
      const c = current.check;
      const detail = c.ran && c.pass !== null ? `验收 ${c.pass}/${c.total} 未通过` : '还没跑验收';
      return { kind: 'practice', label: `第 ${nn} 课：${detail}，先补没过的任务`, file: current.note, check: c };
    }
    if (!skill && current.plan === '略读') {
      if (!current.summary) return { kind: 'summary', label: `第 ${nn} 章（略读）：写 3 句收获`, file: current.note };
      return { kind: 'skimReview', label: `第 ${nn} 章（略读）：快速核对 → 结算（不测验）`, file: current.note };
    }
    if (!current.summary) return { kind: 'summary', label: `第 ${nn} ${U}：学完后写「我的总结」`, file: current.note };
    return { kind: 'review', label: `第 ${nn} ${U}：检查总结 → 测验`, file: current.note };
  }
  if (cards && cards.drafts && !cards.seen.audit) return { kind: 'cardAudit', label: `审 ${cards.drafts} 张新卡片（AI 根据错题写的草稿）` };
  if (cards && cards.due && !cards.seen.review) return { kind: 'cards', label: `刷 ${cards.due} 张到期卡片（约 ${Math.max(1, Math.round(cards.due * 0.5))} 分钟）` };
  if (due.length) return { kind: 'recall', label: `复习到期的 ${Math.min(due.length, info.reviewCap)} 项${due.length > info.reviewCap ? `（另有 ${due.length - info.reviewCap} 项顺延）` : ''}` };
  if (typeof info.feynmanDoneStage === 'number') {
    const step = skill ? 6 : 3;
    const doneIntensive = (rows || []).filter((r) => /已测验|复习中|已掌握/.test(r.status)).length;
    const stage = Math.floor(doneIntensive / step);
    if (stage > 0 && info.feynmanDoneStage < stage) {
      return { kind: 'feynmanMilestone', stage, label: `🧠 阶段费曼复述（第 ${stage} 阶段 · 约 10 分钟，可跳过）` };
    }
  }
  if (nextNo !== null) {
    const nn = String(nextNo).padStart(2, '0');
    if (skill && info.pendingMilestoneRound2) {
      const pm = info.pendingMilestoneRound2;
      return {
        kind: 'milestoneRound2',
        milestone: pm.milestone,
        units: pm.units,
        targetPath: pm.targetPath,
        label: `🔄 进入 ${pm.milestone} 第二轮靶向巩固（独立文件 ${pm.targetPath}，完成后再开下一里程碑）`,
      };
    }
    if (skill && info.preLessonAlert && info.preLessonAlert.triggered) {
      const al = info.preLessonAlert;
      return {
        kind: 'preLessonWarn',
        nextNo,
        reasons: al.reasons || [],
        label: `⚠️ 开课前置提醒（${(al.reasons || []).join('；')}）—— 建议先复习，或跳过并记录原因`,
      };
    }
    if (!skill && nextPlan === '跳过') return { kind: 'skip', label: `跳过第 ${nn} 章（按阅读蓝图）`, no: nextNo };
    return { kind: 'next', label: `开始第 ${nn} ${U}${!skill && nextPlan === '略读' ? '（略读）' : ''}` };
  }
  return { kind: 'done', label: `全部${U}都学过了` + (skill ? '，按 项目/任务书.md 做一次项目复盘、补齐交付物' : '') };
}

// 答题意图分类：精准区分「求提示（stuck）」「提前结束（end）」与「正常回答（normal）」。
// 规则：
//   - 显式求助短语（卡住了 / 没思路 / 看答案）允许后接思路，判 stuck；
//   - 否定词（不会 / 不知道 / 不懂 / 忘了 / 不清楚 / ?）仅在整行或整个小问**只写了这些词**时判 stuck，
//     防止把「不会导致 nginx 自动重启，因为…」这类正常否定回答误判成「不会做」！
const EXPLICIT_STUCK_RE = /^(卡住了?|没思路|看答案)(?:[，,。！!：:\s]|$)/;
const BARE_STUCK_RE = /^(?:[?？]+|不会做?|真不会|不知道|不懂|忘了|不清楚|记不清了?)[。.！!？?~～\s]*$/;
const END_ANSWER_RE = /^结束[。.！!？?\s]*$/;

function isStuckText(text) {
  const t = String(text || '').trim();
  if (!t) return false;
  return EXPLICIT_STUCK_RE.test(t) || BARE_STUCK_RE.test(t);
}

function classifyAnswer(answer, kind = '') {
  const raw = String(answer || '').replace(/\r/g, '').trim();
  if (!raw) return { answerKind: 'empty', stuckParts: [] };
  if (END_ANSWER_RE.test(raw)) return { answerKind: 'end', stuckParts: [] };
  if (kind === '费曼') return { answerKind: 'normal', stuckParts: [] };
  // 去掉围栏代码块，避免代码里的注释或数字列表触发误判
  const prose = raw.replace(/```[\s\S]*?```/g, '').trim();
  const lines = prose.split('\n').map((l) => l.trim()).filter(Boolean);
  const stuckParts = [];
  for (const line of lines) {
    const m = line.match(/^(\d+)[.、)）]\s*(.*)$/);
    if (m && isStuckText(m[2])) stuckParts.push(Number(m[1]));
  }
  const wholeNoPrefix = prose.replace(/^\d+[.、)）]\s*/, '').trim();
  const firstLine = (lines[0] || '').replace(/^\d+[.、)）]\s*/, '').trim();
  const wholeStuck = EXPLICIT_STUCK_RE.test(firstLine) || BARE_STUCK_RE.test(wholeNoPrefix);
  const answerKind = (wholeStuck || stuckParts.length) ? 'stuck' : 'normal';
  return { answerKind, stuckParts };
}

function lib_core() { return lib_core; }
Object.assign(lib_core, {
  JUDGE,
  JUDGE_SCORE,
  isNone,
  isEmpty,
  notShellEnv,
  addDays,
  daysBetween,
  fmtScore,
  parseFrontmatter,
  getMode,
  isSkillMode,
  getBookMeta,
  extractRubric,
  judgeOf,
  parseQuizResults, reviewEvidence, redoFeedback, practiceEvidence, reconcilePractice, learningEvidenceView,
  parseRecallBank,
  scoreOf,
  parseEndSections,
  parseReviewDays,
  reviewColLabels,
  buildReviewColMap,
  syncProgressReviewHeaders,
  settleProgressText,
  skipDueReviews,
  parseSkippedReviews,
  splitCardAnswer,
  extractCheckMistakes,
  collectLessonWeakness,
  parseProgressRows,
  parseBlueprintRows,
  targetUnitNo,
  dueReviews,
  summaryWritten,
  parseMilestonesFromTaskDoc,
  detectPendingMilestoneRound2,
  decideNext,
  isStuckText,
  classifyAnswer,
});
module.exports = lib_core;
