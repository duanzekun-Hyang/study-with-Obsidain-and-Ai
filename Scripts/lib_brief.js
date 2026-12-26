/**
 * 阶段 5：每周一页 0-Token 简报、偏差提醒与交付物追踪（Scripts/lib_brief.js）
 * 100% 纯函数，零 Obsidian 依赖，Templater 兼容。
 */

const norm = (s) => String(s || '').replace(/\r/g, '');

function parseContract(md) {
  const text = norm(md);
  const fmM = text.match(/^---\n([\s\S]*?)\n---/);
  const fm = {};
  if (fmM) {
    for (const line of fmM[1].split('\n')) {
      const m = line.match(/^([A-Za-z0-9_\u4e00-\u9fa5-]+)\s*:\s*(.*)$/);
      if (m) fm[m[1].trim()] = m[2].trim().replace(/^["']|["']$/g, '');
    }
  }
  return {
    project: fm.project || '',
    status: fm.status || '未建契约',
    targetDate: fm.target_date || '',
    weeklyHours: Number(fm.weekly_hours) || 21,
    plannedUnitsPerWeek: Number(fm.planned_units_per_week) || 5,
  };
}

function parseDeliverables(taskMd, existingRelPaths = new Set()) {
  const out = [];
  const sec = norm(taskMd).match(/##\s*二、最终交付物[\s\S]*?(?=\n##\s|$)/);
  if (!sec) return out;
  for (const line of sec[0].split('\n')) {
    if (!/^\|/.test(line) || /^\|\s*(交付物|[-:]+)\s*\|/.test(line)) continue;
    const c = line.split('|').slice(1, -1).map((x) => x.trim());
    if (c.length < 3) continue;
    const relPath = c[1].replace(/`/g, '').trim();
    const exists = existingRelPaths.has(relPath) || [...existingRelPaths].some((p) => p.startsWith(relPath));
    out.push({
      name: c[0],
      path: relPath,
      criteria: c[2],
      status: exists ? '已有产物（待核验）' : '未产出',
    });
  }
  return out;
}

function countWeeklyActivity(progressMd, skipMd, today) {
  const text = norm(progressMd);
  // 简易近 7 天窗口：字符串 YYYY-MM-DD 比较
  const dt = today ? new Date(`${today}T00:00:00Z`) : new Date();
  const weekAgo = new Date(dt.getTime() - 7 * 86400000).toISOString().slice(0, 10);
  let newUnits = 0;
  let reviewsDone = 0;
  let reviewsSkipped = 0;
  for (const line of text.split('\n')) {
    if (!/^\|/.test(line) || /^\|\s*(课程|章节|[-:]+)\s*\|/.test(line)) continue;
    const c = line.split('|').slice(1, -1).map((x) => x.trim());
    if (c.length < 7) continue;
    const learnDate = (c[2].match(/\d{4}-\d{2}-\d{2}/) || [])[0];
    if (learnDate && learnDate >= weekAgo && learnDate <= (today || '9999-99-99')) newUnits++;
    for (let i = 3; i <= 6 && i < c.length; i++) {
      const d = (c[i].match(/\d{4}-\d{2}-\d{2}/) || [])[0];
      if (!d || d < weekAgo || d > (today || '9999-99-99')) continue;
      if (c[i].includes('✅')) reviewsDone++;
      if (c[i].includes('⏭')) reviewsSkipped++;
    }
  }
  const preSkips = (norm(skipMd).match(/^\|\s*\d{4}-\d{2}-\d{2}\s*\|/gm) || []).filter((l) => {
    const d = (l.match(/\d{4}-\d{2}-\d{2}/) || [])[0];
    return d && d >= weekAgo && d <= (today || '9999-99-99');
  }).length;
  return { weekAgo, newUnits, reviewsDone, reviewsSkipped: reviewsSkipped + preSkips };
}

function buildWeeklyBrief({
  projectName = '',
  today = '',
  contractMd = '',
  standardMd = '',
  ledgerStats = null,
  progressMd = '',
  skipMd = '',
  taskMd = '',
  existingRelPaths = new Set(),
  externalVerifyMd = '',
}) {
  const contract = parseContract(contractMd);
  const deliverables = parseDeliverables(taskMd, existingRelPaths);
  const act = countWeeklyActivity(progressMd, skipMd, today);

  // 统计标准覆盖率（排除 用户决定不讲）
  let stdActive = 0;
  let stdTaught = 0;
  let stdTested = 0;
  const unassignedRequired = [];
  for (const line of norm(standardMd).split('\n')) {
    if (!/^\|/.test(line) || /^\|\s*[-:]+\s*\|/.test(line)) continue;
    const c = line.split('|').slice(1, -1).map((x) => x.trim());
    if (c.length < 9 || !/^[A-Z][A-Z0-9]{1,5}-/.test(c[0])) continue;
    if (c[4] === '不讲' || c[8] === '用户决定不讲') continue;
    stdActive++;
    if (/已讲|已考|稳定/.test(c[8])) stdTaught++;
    if (/已考|稳定/.test(c[8])) stdTested++;
    if ((c[4] === '详讲' || c[4] === '讲清') && !/\d+/.test(c[6] || '')) {
      unassignedRequired.push(`${c[0]} ${c[1]}（${c[4]}）`);
    }
  }
  const stableCount = (ledgerStats && ledgerStats.counts && ledgerStats.counts.稳定) || 0;
  const unstableCount = (ledgerStats && ledgerStats.counts && ledgerStats.counts.不稳) || 0;
  const knowledgeErrors = (ledgerStats && ledgerStats.typeCounts && ledgerStats.typeCounts.知识错误) || 0;

  // 偏差判定（>30% 提醒重新规划，绝不自动修改计划）
  const planned = contract.plannedUnitsPerWeek || 5;
  const deviationPct = planned > 0 ? Math.round(((act.newUnits - planned) / planned) * 100) : 0;
  const needsReplan = Math.abs(deviationPct) > 30;

  const hasExternal = /\|\s*\d{4}-\d{2}-\d{2}\s*\|/.test(norm(externalVerifyMd));
  const doneDeliv = deliverables.filter((d) => d.status !== '未产出').length;

  const briefMd = [
    '---',
    'type: 每周简报',
    'generated: true',
    `project: ${projectName}`,
    `date: ${today}`,
    '---',
    `# 每周一页简报 · ${projectName}（${today}）`,
    '',
    '> 0-Token 脚本确定性生成，全部数字均可直接回溯原始文件。',
    '',
    needsReplan
      ? `> [!warning] 进度偏差提醒（${deviationPct > 0 ? '+' : ''}${deviationPct}%，超过 30% 阈值）\n> 近 7 天推进新课 **${act.newUnits} 课**，契约计划 **${planned} 课/周**。**系统不会自动改写你的计划**——请根据实际状态决定是否调整 [[学习契约]] 的目标日期或学习范围。`
      : `> [!tip] 节奏在计划区间内（近 7 天新课 ${act.newUnits} 课 / 契约计划 ${planned} 课/周，偏差 ${deviationPct}%）。`,
    '',
    '## 1. 待解决知识错误与掌握状态',
    `- **掌握账本不稳知识点**：**${unstableCount}** 个 | **已稳定**：**${stableCount}** 个`,
    `- **历史待解决知识错误（仅计知识错误）**：**${knowledgeErrors}** 条（详见 [[掌握账本]]）`,
    '',
    '## 2. 标准覆盖率（基于 `标准/知识点清单.md`）',
    `- 有效标准知识点总数（不含「不讲」）：**${stdActive}** 条`,
    `- **已讲**：${stdTaught}/${stdActive}（${stdActive ? Math.round((stdTaught / stdActive) * 100) : 0}%） | **已考**：${stdTested}/${stdActive}（${stdActive ? Math.round((stdTested / stdActive) * 100) : 0}%） | **已稳定**：${stableCount}/${stdActive}（${stdActive ? Math.round((stableCount / stdActive) * 100) : 0}%）`,
    unassignedRequired.length
      ? `- **尚未分配到课程的标准项（${unassignedRequired.length} 项，防漏台账）**：${unassignedRequired.join('；')}`
      : '- **尚未分配到课程的标准项**：0 项（全部 `详讲`/`讲清` 均已分配课程）',
    '',
    `## 3. 本周行动统计（${act.weekAgo} ～ ${today}）`,
    `- 新学课程：**${act.newUnits}** 课 | 完成复习：**${act.reviewsDone}** 次 | 跳过次数（含前置跳过）：**${act.reviewsSkipped}** 次`,
    '',
    '## 4. 里程碑交付物完成情况',
    `- 已产出 **${doneDeliv} / ${deliverables.length}** 项（完整台账见 [[交付物清单]]）：`,
    ...deliverables.map((d) => `  - ${d.status !== '未产出' ? '🟡' : '⬜'} **${d.name}**（\`${d.path}\`）— ${d.status}`),
    '',
    '## 5. 离学习契约外部标准还差什么',
    `- **目标日期**：${contract.targetDate || '未设置'}（每周约 ${contract.weeklyHours} 小时）`,
    `- **外部题源检验**：${hasExternal ? '已有外部检验记录（见 [[标准/外部检验记录]]）' : '**暂无外部检验记录**（本系统严禁用自出题冒充外部检验；建议在 M2 结束时引入 LPI 官方样题或自备题库按 `LX-*` 归类检验）'}`,
    `- **当前最高优先缺口**：优先完成当前里程碑第二轮巩固把 **${unstableCount}** 个不稳知识点转化为稳定，再推进下一里程碑与项目交付物。`,
    '',
  ].join('\n');

  const delivMd = [
    '---',
    'type: 交付物清单',
    'generated: true',
    `project: ${projectName}`,
    `updated: ${today}`,
    '---',
    `# 项目交付物追踪清单 · ${projectName}`,
    '',
    '> 自动汇总自 [[项目/任务书]]，并核对本地目录真实存在状态。',
    '',
    '| 交付物 | 目标路径 | 合格标准 | 当前状态 |',
    '|---|---|---|---|',
    ...deliverables.map((d) => `| ${d.name} | \`${d.path}\` | ${d.criteria} | ${d.status} |`),
    '',
  ].join('\n');

  return { briefMd, delivMd, summary: { stdActive, stdTaught, stdTested, stableCount, unstableCount, deviationPct, needsReplan, doneDeliv, totalDeliv: deliverables.length, hasExternal } };
}

function lib_brief() { return lib_brief; }
Object.assign(lib_brief, {
  parseContract,
  parseDeliverables,
  countWeeklyActivity,
  buildWeeklyBrief,
});
module.exports = lib_brief;
