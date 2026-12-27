/**
 * 标准覆盖检查、本课回执与补录引擎（Scripts/lib_coverage.js）—— 100% 纯函数，零 Obsidian 依赖。
 * 作用：
 *   1. 解析「标准/知识点清单.md」，检查详讲/讲清分配与单课 4 要素覆盖（原理/用法/常见错误/实际操作）；
 *   2. 校验测验题只考本课及之前已讲知识点，且严禁对「点到」知识点出闭卷题；
 *   3. 按附录 E 生成「本课回执」，解析用户勾选的「没讲清」并写入「标准/漏讲登记.md」；
 *   4. 校验前置回顾/下一步衔接小节与链接，支持标准外知识点补录留痕。
 * 注意：Templater 会把 Scripts/ 下每个 .js 当成用户函数加载，module.exports 必须是函数且不得有顶层相对 require。
 */

const norm = (s) => String(s || '').replace(/\r/g, '');
const pad2 = (n) => String(n).padStart(2, '0');
const escRe = (s) => String(s || '').replace(/[.*+?^${}()|[\]\\]/g, '\\$&');

// ---------- 1. 标准清单解析 ----------
function parseStandardChecklist(md) {
  const rows = [];
  const seen = new Set();
  for (const line of norm(md).split('\n')) {
    if (!/^\|/.test(line) || /^\|\s*[-:]+\s*\|/.test(line)) continue;
    const c = line.split('|').slice(1, -1).map((x) => x.trim());
    if (c.length < 9 || c[0] === '编号' || !/^[A-Z][A-Z0-9]{1,5}-/.test(c[0])) continue;
    // 保留重复项供核验入口显式报错。
    seen.add(c[0]);
    const unitM = String(c[6] || '').match(/\d+/);
    rows.push({
      id: c[0],
      name: c[1],
      source: c[2],
      weight: Number(c[3]) || 1,
      level: c[4],
      basis: c[5],
      unit: unitM ? pad2(unitM[0]) : '',
      distro: c[7],
      status: c[8],
    });
  }
  return rows;
}

function kpsForUnit(kps, unitNo) {
  const u = pad2(unitNo);
  return (kps || []).filter((k) => k.unit === u && k.level !== '不讲' && k.status !== '用户决定不讲');
}

function checkUnassignedRequired(kps) {
  return (kps || []).filter(
    (k) => (k.level === '详讲' || k.level === '讲清') && !k.unit && k.status !== '用户决定不讲'
  );
}

// ---------- 2. 讲义覆盖检查（含详讲 4 要素） ----------
function getSectionBody(md, headingRe) {
  const m = norm(md).match(new RegExp(`^##\\s+${headingRe}[^\\n]*\\n([\\s\\S]*?)(?=^##\\s|$(?![\\s\\S]))`, 'm'));
  return m ? m[1] : '';
}

function extractKpSection(md, kpId) {
  const text = norm(md);
  const markerRe = new RegExp(`(?:<!--\\s*KP:\\s*${escRe(kpId)}\\s*-->|\\b${escRe(kpId)}\\b)`);
  const m = text.match(markerRe);
  if (!m) return null;
  const rest = text.slice(m.index + m[0].length);
  const nextKp = rest.search(/<!--\s*KP:|^##\s/m);
  const end = nextKp >= 0 ? m.index + m[0].length + nextKp : text.length;
  return text.slice(m.index + m[0].length, end);

}

const ELEMENT_PATTERNS = {
  原理: /原理|机制|为什么|本质|底层|工作流程|核心概念|如何工作/,
  用法: /用法|命令|语法|示例|```(?:bash|sh|shell|yaml|nginx|conf)/i,
  常见错误: /常见错误|踩坑|误区|坑|陷阱|注意|严禁|红线|避坑|易错/,
  实际操作: /实际操作|实操任务|实操|动手|练习|验证|自动验收/,
};

function checkLessonCoverage(md, unitNo, kps, opts = {}) {
  const u = pad2(unitNo);
  const assigned = kpsForUnit(kps, u);
  const required = assigned.filter((k) => k.level === '详讲' || k.level === '讲清');
  const mentionOnly = assigned.filter((k) => k.level === '点到');
  const text = norm(md);
  const lecBody = getSectionBody(text, '讲义');
  const practiceBody = getSectionBody(text, '实操任务') || '';
  const errors = [];
  const warnings = [];
  const details = [];
  let coveredCount = 0;
  if (!kps?.length) errors.push('标准清单为空，无法核验教学覆盖');
  if (!required.length) warnings.push('本单元没有分配必讲标准项，请按学习目标核验');

  for (const kp of required) {
    const markerRe = new RegExp(`(?:<!--\\s*KP:\\s*${escRe(kp.id)}\\s*-->|\\b${escRe(kp.id)}\\b)`);
    const hasMarker = markerRe.test(lecBody);
    if (!hasMarker) {
      errors.push(`漏讲 ${kp.id}（${kp.level} · ${kp.name}）：讲义中未找到知识点标记 <!-- KP: ${kp.id} -->`);
      details.push({ id: kp.id, level: kp.level, covered: false, missingElements: ['标记'] });
      continue;
    }
    const slice = extractKpSection(lecBody, kp.id) || '';
    const missing = [];
    if (slice.replace(/<!--[\s\S]*?-->/g, '').trim().length < 20) missing.push('正文解释');
    if (kp.level === '详讲') {
      for (const [el, re] of Object.entries(ELEMENT_PATTERNS)) {
        const scope = el === '实际操作' ? `${slice}\n${extractKpSection(practiceBody, kp.id) || ''}` : slice;
        if (!re.test(scope)) missing.push(el);
      }
      if (missing.length) {
        errors.push(`${kp.id}（详讲 · ${kp.name}）缺少必需要素：${missing.join('、')}`);
      }
    }
    if (!missing.length) coveredCount++;
    details.push({ id: kp.id, level: kp.level, covered: !missing.length, missingElements: missing });
  }

  for (const kp of mentionOnly) {
    const markerRe = new RegExp(`(?:<!--\\s*KP:\\s*${escRe(kp.id)}\\s*-->|\\b${escRe(kp.id)}\\b)`);
    if (!markerRe.test(text)) {
      warnings.push(`点到项 ${kp.id}（${kp.name}）未在讲义中标注 <!-- KP: ${kp.id} -->（建议用 1–2 句话点到用途）`);
    }
  }

  if (opts.requireLinks) {
    if (!/^##\s+前置回顾/m.test(text)) warnings.push('缺少「## 前置回顾」小节');
    if (!/^##\s+下一步衔接/m.test(text)) warnings.push('缺少「## 下一步衔接」小节');
  }

  const totalRequired = required.length;
  const coveragePct = totalRequired ? Math.round((coveredCount / totalRequired) * 100) : null;
  return {
    ok: errors.length === 0,
    unit: u,
    totalRequired,
    coveredCount,
    coveragePct,
    errors,
    warnings,
    details,
  };
}

// ---------- 3. 测验题覆盖与边界检查 ----------
function checkQuizCoverage(quizMd, unitNo, kps, opts = {}) {
  const u = Number(unitNo);
  const kpMap = new Map((kps || []).map((k) => [k.id, k]));
  const text = norm(quizMd);
  const errors = [];
  const warnings = [];
  const heads = [...text.matchAll(/^##\s*第\s*(\d+)\s*题.*$/gm)];

  for (let i = 0; i < heads.length; i++) {
    const qno = heads[i][1];
    const start = heads[i].index;
    const end = i + 1 < heads.length ? heads[i + 1].index : text.length;
    const block = text.slice(start, end).split(/^##\s*测验总结/m)[0];
    const ids = [...new Set([...block.matchAll(/\b([A-Z][A-Z0-9]{1,5}-(?:\d{3}\.\d|RHCSA|PRJ|[A-Z0-9]+)-\d{2})\b/g)].map((m) => m[1]))];
    if (!ids.length) {
      (opts.requireIds ? errors : warnings).push(`第 ${qno} 题未标明知识点编号（建议注明如 LX-103.3-02）`);
      continue;
    }
    for (const id of ids) {
      const kp = kpMap.get(id);
      if (!kp) { errors.push(`第 ${qno} 题包含未知知识点 ${id}`); continue; }
      if (kp.level === '点到') {
        errors.push(`第 ${qno} 题考察了「点到」知识点 ${id}（${kp.name}）：点到的知识点不能出闭卷题`);
      }
      if (kp.level === '不讲' || kp.status === '用户决定不讲') {
        errors.push(`第 ${qno} 题考察了「不讲」知识点 ${id}（${kp.name}）`);
      }
      if (opts.allowedIds && !opts.allowedIds.includes(id)) errors.push(`第 ${qno} 题包含尚未核验教学覆盖的知识点 ${id}`);
      if (!kp.unit) errors.push(`第 ${qno} 题考察了尚未分配教学单元的知识点 ${id}`);
      if (kp.unit && Number(kp.unit) > u) {
        errors.push(`第 ${qno} 题超纲考察了后续第 ${kp.unit} 课知识点 ${id}（当前为第 ${pad2(u)} 课）`);
      }
    }
  }
  return { ok: errors.length === 0, errors, warnings };
}

// ---------- 4. 本课回执（附录 E）与漏讲登记 ----------
function buildLessonReceipt(unitNo, kps) {
  const list = kpsForUnit(kps, unitNo);
  if (!list.length) return '';
  const lines = [
    '## 本课回执（学完后勾选）',
    '> 下面是本课按标准必须讲到的知识点。讲清楚了就勾选，没讲清楚就在后面写“没讲清：……”。',
    ...list.map((k) => `- [ ] ${k.id} ${k.name}（${k.level}）`),
  ];
  return lines.join('\n');
}

function parseReceiptUnclear(md, unitNo, lessonFile = '') {
  const sec = getSectionBody(md, '本课回执');
  if (!sec) return [];
  const out = [];
  for (const line of sec.split('\n')) {
    const m = line.match(/^\s*-\s*\[[ xX]\]\s*([A-Z][A-Z0-9]{1,5}-[\w.-]+)\s+([^（(\n]+?)(?:[（(](详讲|讲清|点到)[）)])?.*?没讲清[：:]\s*(.+)$/);
    if (!m) continue;
    out.push({
      kpId: m[1].trim(),
      name: m[2].trim(),
      level: m[3] || '详讲',
      unit: pad2(unitNo),
      lessonFile,
      reason: m[4].trim(),
    });
  }
  return out;
}

function appendUnclearToMissingLog(existingLog, entries, today = '') {
  const base = norm(existingLog).trim();
  const header = [
    '# 漏讲与没讲清登记',
    '',
    '> 由课程末尾「本课回执」自动收集；进入下一轮或补讲队列处理，解决后将状态改为 `已补讲`。',
    '',
    '| 日期 | 知识点编号 | 知识点 | 等级 | 来源课程 | 学习者反馈（没讲清） | 状态 |',
    '|---|---|---|---|---|---|---|',
  ].join('\n');
  let out = base || header;
  let added = 0;
  for (const e of entries || []) {
    const sig = `| ${e.kpId} |`;
    const reasonKey = e.reason.slice(0, 30);
    if (out.includes(sig) && out.includes(reasonKey)) continue;
    const link = e.lessonFile ? `[[${e.lessonFile.replace(/\.md$/i, '')}]]` : `第 ${e.unit} 课`;
    const row = `| ${today || '—'} | ${e.kpId} | ${e.name} | ${e.level} | ${link} | ${e.reason.replace(/\|/g, '｜')} | 待补讲 |`;
    out = `${out.trimEnd()}\n${row}\n`;
    added++;
  }
  return { text: out.endsWith('\n') ? out : `${out}\n`, added };
}

// ---------- 5. 标准外知识点补录留痕 ----------
function appendSupplementToChecklist(checklistMd, kp, reason, today, confirmed = false) {
  let text = norm(checklistMd);
  const newRow = `| ${kp.id} | ${kp.name} | ${kp.source} | ${kp.weight || 3} | ${kp.level} | ${kp.basis} | ${kp.unit || '—'} | ${kp.distro || '无'} | ${kp.unit ? '已分配' : '未分配'} |`;
  if (text.includes(`| ${kp.id} |`)) return { text, added: false };
  const logHeading = text.indexOf('## 变更记录');
  if (logHeading >= 0) {
    text = `${text.slice(0, logHeading).trimEnd()}\n${newRow}\n\n${text.slice(logHeading)}`;
  } else {
    text = `${text.trimEnd()}\n${newRow}\n\n## 变更记录\n\n| 日期 | 改动内容 | 原因 | 是否已由用户确认 |\n|---|---|---|---|`;
  }
  const logRow = `| ${today || '—'} | 补录 ${kp.id} ${kp.name}（${kp.level}） | ${reason || '用户发现标准外必需项'} | ${confirmed ? '已确认' : '待用户确认'} |`;
  text = `${text.trimEnd()}\n${logRow}\n`;
  return { text, added: true };
}

// ---------- 6. 最小化领域配置解析（阶段 6：解耦 LX 硬编码） ----------
function parseDomainConfig(yamlText) {
  const text = norm(yamlText);
  const idM = text.match(/^id_prefix\s*:\s*([A-Z0-9]+)/m);
  const verM = text.match(/primary\s*:\s*(.+)$/m);
  const safety = [];
  const safetyBlock = text.match(/^safety_rules\s*:\n([\s\S]*?)(?=^[a-z_]+\s*:|$(?![\s\S]))/m);
  if (safetyBlock) {
    for (const l of safetyBlock[1].split('\n')) {
      const m = l.match(/^\s*-\s+(.+)$/);
      if (m) safety.push(m[1].trim());
    }
  }
  return {
    idPrefix: idM ? idM[1].trim() : 'KP',
    verificationPrimary: verM ? verM[1].trim() : '',
    safetyRules: safety,
  };
}

function templaterEntry() { return ''; }
module.exports = Object.assign(templaterEntry, {
  parseStandardChecklist,
  kpsForUnit,
  checkUnassignedRequired,
  checkLessonCoverage,
  checkQuizCoverage,
  buildLessonReceipt,
  parseReceiptUnclear,
  appendUnclearToMissingLog,
  appendSupplementToChecklist,
  parseDomainConfig,
});
