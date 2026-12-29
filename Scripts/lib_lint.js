/**
 * 0-Token 编译级质检门禁模块（Scripts/lib_lint.js）—— 纯函数，不依赖 Obsidian API。
 * 核心理念：「自由叙事 + 0-Token 首次引入合约」 & 「最优方案优先，门禁倒逼补讲」。
 * 注意：Templater 会把 Scripts/ 下每个 .js 当成用户函数加载，module.exports 必须是函数。
 */

const SEO_BLOCKLIST = [
  'csdn.net', 'cnblogs.com', 'juejin.cn', 'zhihu.com', 'medium.com',
  'dev.to', 'oneuptime.com', 'geeksforgeeks.org', 'w3schools.com', 'tecmint.com',
];

const BASE_SHELL_CMDS = new Set([
  'cd', 'pwd', 'echo', 'cat', 'head', 'tail', 'mkdir', 'rm', 'cp', 'mv', 'touch',
  'man', 'which', 'type', 'true', 'false', 'test', 'sleep', 'exit', 'export',
  'set', 'unset', 'if', 'then', 'fi', 'for', 'do', 'done', 'while', 'case',
  'esac', 'bash', 'sh', 'sudo', 'env', 'wait', 'source', 'printf', 'read',
]);

const SHALLOW_CARD_PATTERNS = [
  /实操任务\s*\d/,
  /验收要求/,
  /上次报错/,
  /未完成的\s*TODO|删除\s*TODO|残留\s*TODO/,
  /~\/practice\//,
  /\bcheck\.sh\b/,
];

function stripCodeBlocks(md) {
  return String(md || '').replace(/\r/g, '').replace(/```[\s\S]*?```/g, '').replace(/`[^`\n]+`/g, '');
}

function getSection(md, headingRe) {
  const text = String(md || '').replace(/\r/g, '');
  const m = text.match(new RegExp(`^##\\s+${headingRe}[^\\n]*\\n([\\s\\S]*?)(?=^##\\s|$(?![\\s\\S]))`, 'm'));
  return m ? m[1] : null;
}

function extractWikiLinks(md) {
  const clean = stripCodeBlocks(md);
  const out = [];
  const re = /(!?)\[\[([^\]\n]+)\]\]/g;
  let m;
  while ((m = re.exec(clean))) {
    if (m[1] === '!') continue; // 跳过图片/块嵌入
    const raw = m[2].split('|')[0].replace(/\\+$/,'').split('#')[0].replace(/\.md$/i, '').trim();
    if (!raw || /[<>]/.test(raw)) continue;
    out.push(raw);
  }
  return out;
}

function findBrokenLinks(md, vaultPaths) {
  if (!vaultPaths || typeof vaultPaths.has !== 'function') return [];
  const broken = [];
  const seen = new Set();
  for (const link of extractWikiLinks(md)) {
    if (seen.has(link)) continue;
    seen.add(link);
    const base = link.split('/').pop();
    if (!vaultPaths.has(link) && !vaultPaths.has(base)) broken.push(link);
  }
  return broken;
}

function findSeoUrls(md) {
  const text = String(md || '');
  const hits = [];
  for (const domain of SEO_BLOCKLIST) {
    if (new RegExp(`https?:\\/\\/(?:[a-z0-9-]+\\.)?${domain.replace('.', '\\.')}`, 'i').test(text)) {
      hits.push(domain);
    }
  }
  return hits;
}

// ---------- 0-Token 命令与参数提取引擎 ----------
function parseCommandSnippet(snippet) {
  const results = [];
  const segs = String(snippet || '')
    .replace(/\\\n/g, ' ')
    .split(/\s*(?:\|\||&&|\||;)\s*/);
  for (let seg of segs) {
    seg = seg.trim().replace(/^\$\s+/, '');
    if (!seg || seg.startsWith('#')) continue;
    const tokens = seg.split(/\s+/).filter(Boolean);
    let i = 0;
    let hadSudo = false;
    while (i < tokens.length) {
      if (/^[A-Za-z_][A-Za-z0-9_]*=/.test(tokens[i])) { i++; continue; }
      if (tokens[i] === 'sudo') { hadSudo = true; i++; continue; }
      break;
    }
    if (i >= tokens.length) continue;
    const cmd = tokens[i];
    if (!/^[a-z][a-z0-9._-]{1,18}$/.test(cmd)) continue;
    const rest = tokens.slice(i + 1);
    // 必须带有真实参数/选项或在 sudo 之后，避免把普通英文单词（如 `available`、`zombie`）误判为命令
    const looksLikeCmd = hadSudo || (rest.length > 0 && (
      /^--?[A-Za-z0-9]/.test(rest[0]) ||
      /^[0-9/.~]/.test(rest[0]) ||
      (cmd === 'ps' && /^[a-z]{2,4}$/.test(rest[0]))
    ));
    if (!looksLikeCmd) continue;
    const flags = [];
    for (const tok of rest) {
      if (/^--[a-z][a-z0-9-]*/i.test(tok)) {
        flags.push(tok.split('=')[0]);
      } else if (/^-[a-zA-Z]+$/.test(tok)) {
        if (tok.length <= 2) flags.push(tok);
        else {
          flags.push(tok); // 同时保留组合形态（如 -eo, -xz, -bn）与单字母拆解能力
        }
      } else if (/^-[a-zA-Z]+[0-9]+$/.test(tok)) {
        flags.push(tok.replace(/[0-9]+$/, ''));
      } else if (cmd === 'ps' && /^[a-z]{2,4}$/.test(tok)) {
        flags.push(tok);
      }
    }
    results.push({ cmd, flags: [...new Set(flags)], raw: seg });
  }
  return results;
}

function extractCommands(text) {
  const s = String(text || '').replace(/\r/g, '');
  const found = [];
  // 1. 统一匹配全部围栏代码块（避免 ```text 的结束符被无语言正则误当成开头吞掉正文）
  const noBlocks = s.replace(/```([a-zA-Z0-9_-]*)\n([\s\S]*?)```/g, (_, lang, body) => {
    if (/^(bash|sh|shell|)$/i.test(lang || '')) {
      for (const line of body.split('\n')) {
        if (/^\s*#/.test(line)) continue;
        found.push(...parseCommandSnippet(line));
      }
    }
    return ' ';
  });
  // 2. 行内反引号（必须允许长度为 1，否则 `b`/`D` 会导致整行反引号奇偶错位）
  for (const m of noBlocks.matchAll(/`([^`\n]{1,120})`/g)) {
    found.push(...parseCommandSnippet(m[1]));
  }
  return found;
}

// 从历史已学章节正文构建「已学命令台账」（0 Token）
function collectKnownCommands(prevMarkdowns) {
  const known = new Set(BASE_SHELL_CMDS);
  const list = Array.isArray(prevMarkdowns) ? prevMarkdowns : [];
  for (const md of list) {
    const lec = getSection(md, '讲义') || String(md || '');
    for (const item of extractCommands(lec)) known.add(item.cmd);
  }
  return known;
}

function hasWord(text, word) {
  const esc = String(word).replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
  return new RegExp(`(?<![A-Za-z0-9_-])${esc}(?![A-Za-z0-9_-])`, 'i').test(String(text || ''));
}

// 合约 1：「先教后考」—— 停一下自测里出现的新命令必须先在上方正文或历史章节教过
function checkTeachBeforeTest(lecture, knownCommands) {
  const known = knownCommands instanceof Set ? knownCommands : new Set(BASE_SHELL_CMDS);
  const lines = String(lecture || '').replace(/\r/g, '').split('\n');
  const errors = [];
  let boxNo = 0;
  for (let i = 0; i < lines.length; i++) {
    if (!/^>\s*\[!question\]-/i.test(lines[i])) continue;
    boxNo++;
    const start = i;
    while (i + 1 < lines.length && /^>/.test(lines[i + 1])) i++;
    const boxText = lines.slice(start, i + 1).join('\n');
    const aboveText = lines.slice(0, start).join('\n');
    const missing = [];
    for (const item of extractCommands(boxText)) {
      if (BASE_SHELL_CMDS.has(item.cmd) || known.has(item.cmd)) continue;
      if (!hasWord(aboveText, item.cmd) && !missing.includes(item.cmd)) {
        missing.push(item.cmd);
      }
    }
    if (missing.length) {
      errors.push(`「停一下自测 #${boxNo}」出现了前文未教学的新命令：${missing.join('、')}（最优方案优先：不要降级答案，请先在该自测框上方正文中补讲这些新命令与参数）`);
    }
  }
  return errors;
}

// 合约 1B：「实操不空降新命令」—— 实操任务中出现的任何命令必须已在上方讲义或历史章节教过
function checkPracticeCommands(practice, lecture, knownCommands) {
  if (!practice) return [];
  const known = knownCommands instanceof Set ? new Set(knownCommands) : new Set(BASE_SHELL_CMDS);
  // 去掉折叠标准答案块，只检查面向学习者的任务说明
  const taskOnly = String(practice).replace(/^>\s*\[!example\]-[\s\S]*?(?=\n(?![>])|\n###\s|$)/gm, '');
  const missing = [];
  for (const item of extractCommands(taskOnly)) {
    if (BASE_SHELL_CMDS.has(item.cmd) || known.has(item.cmd)) continue;
    if (!hasWord(lecture, item.cmd) && !missing.includes(item.cmd)) {
      missing.push(item.cmd);
    }
  }
  if (!missing.length) return [];
  return [`「## 实操任务」空降了讲义与前序课程从未教过的新命令：${missing.join('、')}（初学者无法凭空猜出用法，请先在「## 讲义」中讲清用途、参数与必需参数位，再放进实操）`];
}

// 合约 1C：「示范命令前置自洽」—— 讲义可执行 bash 块引用 ~/practice/<NN>/... 前必须先建立目录
function checkDemoPrereqs(lecture) {
  const errors = [];
  const blocks = [...String(lecture || '').replace(/\r/g, '').matchAll(/```(?:bash|sh)\n([\s\S]*?)```/g)].map((m) => m[1]);
  const createdDirs = new Set();
  for (let bi = 0; bi < blocks.length; bi++) {
    const lines = blocks[bi].split('\n');
    for (const raw of lines) {
      const line = raw.trim();
      if (!line || line.startsWith('#')) continue;
      // 记录本行及此前创建的 ~/practice/<NN> 目录
      const mkMatches = line.matchAll(/mkdir\s+(?:-[A-Za-z]+\s+)*([^;&|]+)/g);
      for (const m of mkMatches) {
        for (const p of m[1].matchAll(/(?:~|\$HOME)\/practice\/(\d+)/g)) {
          createdDirs.add(p[1].replace(/^0+/, '') || '0');
        }
      }
      // 跳过只检查存在与否的命令或纯粹赋值/注释
      if (/^mkdir\b/.test(line)) continue;
      // 检查是否读写了 ~/practice/<NN>/...
      const used = [...line.matchAll(/(?:~|\$HOME)\/practice\/(\d+)(?:\/[^\s"'`;&|)]*)?/g)];
      for (const u of used) {
        const key = u[1].replace(/^0+/, '') || '0';
        if (!createdDirs.has(key)) {
          errors.push(`「## 讲义」示范代码块 #${bi + 1} 直接使用了 ~/practice/${u[1]}（\`${line.slice(0, 60)}\`），但此前尚未出现 \`mkdir -p ~/practice/${u[1]}\` 及样本文件准备命令（直接复制执行会报 No such file or directory）`);
          createdDirs.add(key); // 同一目录只报一次
        }
      }
    }
  }
  return errors;
}

// 合约 2：「首次亮相必拆解」—— 严格区分大小写 + 局部段落绑定 (命令, 参数) 二元组核销
// 彻底杜绝 tar -c 顶替 sha256sum -c，或 -C 顶替 -c！
function checkUnexplainedFlags(lecture, knownCommands) {
  const known = knownCommands instanceof Set ? knownCommands : new Set(BASE_SHELL_CMDS);
  const teachingLines = [];
  const lines = String(lecture || '').replace(/\r/g, '').split('\n');
  for (let i = 0; i < lines.length; i++) {
    if (/^>\s*\[!question\]-/i.test(lines[i])) {
      while (i + 1 < lines.length && /^>/.test(lines[i + 1])) i++;
      continue;
    }
    teachingLines.push(lines[i]);
  }
  const teaching = teachingLines.join('\n');

  // 收集本课首次引入的新命令及其出现的参数
  const cmdFlags = new Map();
  for (const item of extractCommands(teaching)) {
    if (BASE_SHELL_CMDS.has(item.cmd) || known.has(item.cmd)) continue;
    if (!item.flags.length) continue;
    if (!cmdFlags.has(item.cmd)) cmdFlags.set(item.cmd, new Set());
    for (const f of item.flags) cmdFlags.get(item.cmd).add(f);
  }
  if (!cmdFlags.size) return [];

  // 构建“命令局部作用域”：只取包含 cmd 名字的非代码行（及其紧邻 ±1 行且不跨越空行/代码块），严格区分大小写检查
  const escapeFlag = (s) => String(s).replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
  const hasFlagStrict = (text, fl) => {
    // 兼容 -n1 解释 -n 的写法，同时严格区分大小写（-C !== -c）
    const pat = /^-[a-zA-Z]$/.test(fl) ? `${escapeFlag(fl)}\\d*` : escapeFlag(fl);
    return new RegExp(`(?<![A-Za-z0-9_-])${pat}(?![A-Za-z0-9_-])`).test(text);
  };

  const errors = [];
  for (const [cmd, flagSet] of cmdFlags.entries()) {
    const cmdRe = new RegExp(`(?<![A-Za-z0-9_-])${escapeFlag(cmd)}(?![A-Za-z0-9_-])`);
    const winLineIdx = new Set();
    let inFence = false;
    for (let i = 0; i < teachingLines.length; i++) {
      if (/^\s*```/.test(teachingLines[i])) { inFence = !inFence; continue; }
      if (inFence) continue; // 严禁在代码块内部构建“解释作用域”，防止同块里 tar 的说明串到 sha256sum
      if (!cmdRe.test(teachingLines[i])) continue;
      winLineIdx.add(i);
      for (let j = i + 1; j < teachingLines.length && j <= i + 3; j++) {
        if (!teachingLines[j].trim() || /^\s*```/.test(teachingLines[j])) break;
        winLineIdx.add(j);
      }
      if (i > 0 && teachingLines[i - 1].trim() && !/^\s*```/.test(teachingLines[i - 1])) {
        winLineIdx.add(i - 1);
      }
    }
    const localExplain = [...winLineIdx].sort((a, b) => a - b)
      .map((idx) => teachingLines[idx]).join('\n')
      .replace(/```[\s\S]*?```/g, ' ')
      .replace(/`([^`\n]+)`/g, (full, inner) => (parseCommandSnippet(inner).length ? ' ' : full));

    const flags = [...flagSet];
    const missingFlags = [];
    for (const f of flags) {
      if (hasFlagStrict(localExplain, f)) continue;
      if (/^-[a-zA-Z]{2,}$/.test(f)) {
        // 组合短参数（如 -czf / -avz / -fsS）：要求每个字母都在本命令的局部说明窗口中解释过
        const letters = f.slice(1).split('');
        if (letters.every((ch) => hasFlagStrict(localExplain, `-${ch}`))) continue;
      }
      if (/^[a-z]{2,4}$/.test(f)) {
        if (f.split('').every((ch) => new RegExp(`\`${ch}\`|\\b${ch}\\b`).test(localExplain))) continue;
      }
      missingFlags.push(f);
    }
    if (missingFlags.length) {
      errors.push(`本课首次引入的新命令 \`${cmd}\` 带了参数（${missingFlags.join('、')}）但该命令局部说明中未逐项拆解（严格区分大小写，不允许其他命令的参数顶包）`);
    }
  }
  return errors;
}

// 合约 3：「知识本质」反肤浅卡片门禁
function lintCardDrafts(cards) {
  const list = Array.isArray(cards) ? cards : [];
  const kept = [];
  const rejected = [];
  for (const line of list) {
    const t = String(line || '').trim();
    if (!t) continue;
    const hit = SHALLOW_CARD_PATTERNS.find((re) => re.test(t));
    if (hit) rejected.push({ card: t, reason: `命中作业壳子/原始报错词（${hit}）` });
    else kept.push(t);
  }
  return { ok: rejected.length === 0, kept, rejected };
}

/** Structural guard for generated Markdown; respect quoted/nested fences. */
function markdownStructure(markdown) {
  let open=null;const errors=[];
  const lines=String(markdown).replace(/\r/g,'').split('\n');
  for(let i=0;i<lines.length;i++){
    const raw=lines[i],prefix=raw.match(/^ {0,3}(?:> ?)+/)?.[0]||'',depth=(prefix.match(/>/g)||[]).length;
    if(open){
      if(open.depth&&depth<open.depth&&raw.trim()){errors.push(`第 ${open.line} 行引用中的代码围栏未闭合`);open=null;}
      else {
        const body=open.depth?raw.replace(new RegExp('^ {0,3}(?:> ?){'+open.depth+'}'),''):raw;
        if(new RegExp('^ {0,3}'+open.char+'{'+open.length+',}\\s*$').test(body))open=null;
        continue;
      }
    }
    const line=raw.slice(prefix.length);
    const marker=line.match(/^ {0,3}(`{3,}|~{3,})(.*)$/);
    if(!marker)continue;
    if(marker[1][0]!=='`'||!marker[2].includes('`'))open={char:marker[1][0],length:marker[1].length,line:i+1,depth};
  }
  if(open)errors.push(`第 ${open.line} 行代码围栏未闭合，后续讲解可能被吞入代码块`);
  return {ok:!errors.length,errors};
}

/** One visible question per collapsed answer. Ignore literal examples and learner text. */
function selfTestLayout(markdown, { repair=false, required=false }={}) {
  const input=String(markdown);
  const rows=input.split('\n');
  const errors=[];
  let count=0, changed=0, fence=null, personal=false;
  for(let i=0;i<rows.length;i++){
    const line=rows[i].replace(/\r$/,'');
    if(fence){
      if(fence.test(line))fence=null;
      continue;
    }
    const marker=line.match(/^ {0,3}(`{3,}|~{3,})/);
    if(marker){fence=new RegExp('^ {0,3}'+marker[1][0]+'{'+marker[1].length+',}\\s*$');continue;}
    if(/^#{1,2} /.test(line))personal=/^## (?:我的|学习者|问答|留言|测验记录|读前问题|阅读过程记录|实操记录|个人)/.test(line);
    if(/^#{3,6} (?:我的|学习者|个人)/.test(line) || /^\*\*(?:我的|学习者)(?:回答|总结|笔记|理解)/.test(line))personal=true;
    if(personal)continue;
    const head=line.match(/^ {0,3}>\s*\[!(question|quiz|faq|tip|example|note)\]([-+]?)\s*(.*)$/i);
    if(!head || (!/自测/.test(head[3]) && !(head[2] && /^question$/i.test(head[1]))))continue;
    const start=i;
    count++;
    while(i+1<rows.length && /^ {0,3}>/.test(rows[i+1]) && !/^ {0,3}>\s*\[!/.test(rows[i+1]))i++;
    const lines=rows.slice(start+1,i+1).map(l=>l.replace(/^ {0,3}>[ \t]?/,'').trim());
    const label=head[3].match(/^(?:⏸️?\s*)?(?:停一下)?自测(?:[（(][^）)]*[）)])?[\s：:—-]*/)?.[0]||'';
    let stem=head[3].slice(label.length).trim();
    const generic=/^(?:⏸️?\s*)?(?:暂停|先想一想|点击展开|问题|不计分|核对|[\s…。.？?：:]*|<.*?>)$/;
    const ask=t=>t.length>=4 && !generic.test(t) && !/^(?:核对|答案|解析|参考答案|解答)\s*[：:]/.test(t) && !/(?:^|[。？！?\s])(?:核对|答案|解析|参考答案)\s*[：:]/.test(t) && /[?？]|^(?:请|用自己的话|试着|解释|比较|说明|判断|预测|简述|给出|写出|举例|如何|为什么|怎样|能否|若|如果|假设|怎么)/.test(t);
    const issue=reason=>errors.push('第 '+(start+1)+' 行自测：'+reason);
    let first=lines.findIndex(Boolean);
    if(!ask(stem) && (generic.test(stem)||!stem) && first>=0){
      const question=lines[first].replace(/^(?:题干|问题|题目|自测题)[：:]\s*/,'');
      const next=lines.findIndex((v,k)=>k>first&&v);
      if(ask(question) && next>first && (next>first+1||/^(?:核对|答案|参考答案|解析|解答)\s*[：:]/.test(lines[next]))){
        stem=question;first=next;
      }
    }
    if(/(?:答案|核对|解答|解析|结论|参考答案)\s*[：:]/.test(stem) || /[?？]\s*(?:是的|没有|不能|应该|因为|所以|可以)/.test(stem)){
      issue('标题同时出现答案');continue;
    }
    if(!ask(stem)){issue('折叠时必须看见完整问题，答案单独放在引用正文');continue;}
    if(first<0 || !lines.slice(first).join('').replace(/^(?:核对|答案|参考答案|解析|解答)\s*[：:]/,'').trim()){
      issue('缺少可展开的核对依据');continue;
    }
    if(/^([?？]|.+[？?])$/.test(lines[first]) && !/^(?:核对|答案|参考答案|解析|解答)[：:]/.test(lines[first])){
      issue('折叠区仍有疑似题干，需分离题干和依据');continue;
    }
    if(lines.slice(first).some(v=>/^(?:题干|题目|问题)[：:]/.test(v))){issue('折叠正文仍含题干');continue;}
    if(/^>\s*\[!/.test(rows[i+1]||'') && /^(?:>\s*\[!(?:answer|success|check|quote)\])/.test(rows[i+1])){
      issue('核对依据必须在当前折叠内');continue;
    }
    if(head[2]==='-' && head[3].slice(label.length).trim()===stem && head[1].toLowerCase()==='question')continue;
    if(!repair){issue('题干要完整放在默认可见的标题上，只有核对答案默认折叠');continue;}
    const cr=rows[start].endsWith('\r')?'\r':'';
    const title=(label.replace(/[\s：:—-]+$/,'')||'⏸ 停一下自测')+'：'+stem;
    rows.splice(start,1+first,'> [!question]- '+title+cr);
    i-=first;
    changed++;
  }
  if(required&&!count)errors.push('自测缺少可见题干和默认折叠的核对答案');
  return {text:rows.join('\n'),count,changed,errors};
}


function lintSkillLesson(md, opts = {}) {
  const text = String(md || '').replace(/\r/g, '');
  const errors = [...markdownStructure(md).errors,...selfTestLayout(md).errors];
  const warnings = [];

  for (const sec of ['读前问题', '讲义', '实操任务', '排障与扩展附录']) {
    if (getSection(text, sec) === null) errors.push(`缺少必备二级标题「## ${sec}」`);
  }

  const lecture = getSection(text, '讲义');
  if (lecture !== null) {
    if (!/^>\s*\[!question\]-/m.test(lecture)) {
      errors.push('「## 讲义」中缺少默认折叠的停一下自测框（> [!question]- ⏸ ...）');
    }
    const firstPart = lecture.split('\n').slice(0, 30).join('\n');
    const codeBlocks = firstPart.match(/```[\s\S]*?```/g) || [];
    if (codeBlocks.some((b) => b.split('\n').length > 14)) {
      warnings.push('「## 讲义」开头出现超过 12 行的长代码块，请核对是否提前抄了实操步骤');
    }
    // 合约 1 & 2：先教后考 + 示范前置自洽 + 局部二元组新参数拆解 + 实操不空降
    errors.push(...checkTeachBeforeTest(lecture, opts.knownCommands));
    errors.push(...checkDemoPrereqs(lecture));
    errors.push(...checkUnexplainedFlags(lecture, opts.knownCommands));
    errors.push(...checkPracticeCommands(getSection(text, '实操任务'), lecture, opts.knownCommands));
  }

  // 检测 frontmatter 后首行乱码（如 b'm所属：）
  const bodyAfterFm = text.replace(/^---\n[\s\S]*?\n---\n/, '');
  if (/^[a-z0-9'"]+(?=所属：)/i.test(bodyAfterFm)) {
    errors.push(`正文开头疑似残留乱码前缀：${bodyAfterFm.split('\n')[0].slice(0, 20)}`);
  }

  if (/\/mnt\/[a-z]\//i.test(text)) {
    errors.push('检测到本机 WSL 路径（/mnt/x/...），远端 Linux 练习环境无法运行');
  }

  const seo = findSeoUrls(text);
  if (seo.length) errors.push(`引用了黑名单二手聚合站：${seo.join('、')}`);

  const broken = findBrokenLinks(text, opts.vaultPaths);
  if (broken.length) errors.push(`存在 ${broken.length} 处失效双链：${broken.slice(0, 4).join('、')}`);

  const bytes = Buffer.byteLength(text, 'utf8');
  if (bytes > (opts.maxBytes || 20 * 1024)) {
    warnings.push(`单课笔记体积偏大（${(bytes / 1024).toFixed(1)} KB > 20 KB），建议将排障复盘或速查表外溢到附录`);
  }

  return { ok: errors.length === 0, errors, warnings };
}

function lintBookChapter(md, opts = {}) {
  const text = String(md || '').replace(/\r/g, '');
  const errors = [...markdownStructure(md).errors,...selfTestLayout(md).errors];
  const warnings = [];

  if (!/^source:\s*.+/m.test(text) && !/^原文[：:]\s*\[\[/m.test(text)) {
    errors.push('缺少原书来源链接（frontmatter source 或「原文：[[...]]」）');
  }
  for (const sec of ['读前问题', '我的总结']) {
    if (getSection(text, sec) === null) errors.push(`缺少必备二级标题「## ${sec}」`);
  }
  if (getSection(text, '阅读过程记录') === null) {
    warnings.push('缺少「## 阅读过程记录」小节（读中批注将自动补建）');
  }
  if (!opts.isSkim && ((opts.sourceChars || 0) > 5000 || (opts.sourceH2 || 0) >= 4)) {
    if (getSection(text, '阅读块') === null) {
      warnings.push('原章较长（>5,000 字或 ≥4 个 ##），建议附带「## 阅读块」分段微问题');
    }
  }
  const broken = findBrokenLinks(text, opts.vaultPaths);
  if (broken.length) errors.push(`存在 ${broken.length} 处失效双链：${broken.slice(0, 4).join('、')}`);

  return { ok: errors.length === 0, errors, warnings };
}

function countParagraphs(md) {
  const clean = String(md || '').replace(/\r/g, '').replace(/^---[\s\S]*?---\n/, '');
  return clean.split(/\n{2,}/)
    .map((p) => p.trim())
    .filter((p) => p && !/^#{1,6}\s/.test(p) && !/^\[\[[^\]]+目录/.test(p)).length;
}

function extractImages(md) {
  const out = [];
  const text = String(md || '');
  for (const m of text.matchAll(/!\[[^\]]*\]\(([^)]+)\)/g)) out.push(m[1].trim());
  for (const m of text.matchAll(/!\[\[([^\]|]+)/g)) out.push(m[1].trim());
  return out;
}

function lintBilingual(enMd, biMd) {
  const en = String(enMd || '').replace(/\r/g, '');
  const bi = String(biMd || '').replace(/\r/g, '');
  const errors = [];
  const warnings = [];

  const enHeads = (en.match(/^#{1,3}\s+/gm) || []).length;
  const biHeads = (bi.match(/^#{1,3}\s+/gm) || []).length;
  if (enHeads > 0 && biHeads < enHeads) {
    errors.push(`双语版标题数量不足（原文 ${enHeads} 个，双语版仅 ${biHeads} 个，疑似遗漏或截断）`);
  }

  const enImgs = extractImages(en);
  const biImgs = new Set(extractImages(bi));
  const missingImgs = enImgs.filter((img) => !biImgs.has(img));
  if (missingImgs.length) {
    errors.push(`双语版遗漏了原文图片：${missingImgs.join('、')}`);
  }

  const enParas = countParagraphs(en);
  const biParas = countParagraphs(bi);
  if (enParas >= 4 && biParas < Math.floor(enParas * 1.5)) {
    errors.push(`双语段落数偏少（原文 ${enParas} 段，双语版仅 ${biParas} 段，疑似跳段或截断）`);
  }

  if (!/\[\[[^\]]*目录/.test(bi.split('\n').slice(0, 5).join('\n'))) {
    warnings.push('双语文件顶部缺少返回「目录」的双链');
  }

  return { ok: errors.length === 0, errors, warnings };
}

function lintQuizBank(rawQuestions, opts = {}) {
  const list = Array.isArray(rawQuestions) ? rawQuestions : [];
  const errors = [];
  const warnings = [];
  const known = opts.knownCommands instanceof Set ? new Set(opts.knownCommands) : null;
  if (known && opts.lessonMd) {
    for (const item of extractCommands(getSection(opts.lessonMd, '讲义') || opts.lessonMd)) known.add(item.cmd);
  }

  if (!list.length) errors.push('测验题库为空，未解析出任何题目');
  list.forEach((q, idx) => {
    const t = String(q || '').replace(/\r/g, '');
    const no = (t.match(/^## 第\s*(\d+)\s*题/m) || [])[1] || String(idx + 1);
    if (!/【得分点】/.test(t)) errors.push(`第 ${no} 题缺少【得分点】标尺`);
    if (/[★✶]\s*Insight/i.test(t)) errors.push(`第 ${no} 题混入了 Insight 装饰块`);
    const subs = (t.match(/^>\s*\d+[.、)）]\s+/gm) || []).length;
    if (subs > 2) warnings.push(`第 ${no} 题包含 ${subs} 个编号小问（建议每题最多 1～2 小问）`);
    if (known) {
      const untaught = [];
      for (const item of extractCommands(t)) {
        if (!BASE_SHELL_CMDS.has(item.cmd) && !known.has(item.cmd) && !untaught.includes(item.cmd)) {
          untaught.push(item.cmd);
        }
      }
      if (untaught.length) {
        warnings.push(`第 ${no} 题出现了未在已学讲义中教过的命令：${untaught.join('、')}`);
      }
    }
  });

  return { ok: errors.length === 0, errors, warnings };
}

function formatLintReport(res) {
  const lines = [];
  if (res.errors.length) lines.push('硬性违规（必须修复）：', ...res.errors.map((e, i) => `${i + 1}. ${e}`));
  if (res.warnings.length) lines.push('优化提醒（可选）：', ...res.warnings.map((w, i) => `${i + 1}. ${w}`));
  return lines.join('\n');
}

function lib_lint() { return lib_lint; }
Object.assign(lib_lint, {
  markdownStructure,
  selfTestLayout,
  SEO_BLOCKLIST,
  BASE_SHELL_CMDS,
  SHALLOW_CARD_PATTERNS,
  extractWikiLinks,
  findBrokenLinks,
  findSeoUrls,
  parseCommandSnippet,
  extractCommands,
  collectKnownCommands,
  checkTeachBeforeTest,
  checkDemoPrereqs,
  checkPracticeCommands,
  checkUnexplainedFlags,
  lintCardDrafts,
  lintSkillLesson,
  lintBookChapter,
  lintBilingual,
  lintQuizBank,
  formatLintReport,
});
module.exports = lib_lint;
