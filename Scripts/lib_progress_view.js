/** Read-only projection of course progress. Never edits the progress table or chapter properties. */
const path = require('path');
const { createHash } = require('crypto');
function core() {
  const dir = typeof __dirname !== 'undefined' ? __dirname : path.join(app.vault.adapter.getBasePath(), 'Scripts');
  return require(path.join(dir, 'lib_core.js'));
}
function parseRows(progress) {
  const text = String(progress).replace(/\r/g, '').split(/\n##\s+(?:薄弱点|跳过的复习|把握校准|学习日志)/)[0];
  const lines = text.split('\n');
  const header = lines.find(l => /^\|\s*(课程|章节)\s*\|/.test(l));
  const labels = header ? header.split('|').slice(1,-1).map(s=>s.trim()).slice(3,7).map(s=>s.replace(/^复习\s*/,'')) : ['D+1','D+3','D+7','D+14'];
  const rows = [];
  for (const line of lines.filter(l=>/^\|\s*\[\[/.test(l))) {
    const cells = line.split('|').slice(1,-1).map(s=>s.trim());
    const m = cells[0]?.match(/^\[\[([^|\]]+)\]\]$/);
    if (!m || cells.length !== 8) throw Error('进度表格式不兼容：请保留原始双链与8列；短标题只在视图层展示');
    const base = m[1].split('/').pop(), no = base.match(/^(\d+)/)?.[1];
    if (!no) continue;
    const pending = cells.slice(3,7).map((date,i)=>({date,slot:labels[i]})).filter(x=>/^\d{4}-\d{2}-\d{2}$/.test(x.date));
    rows.push({ link:m[1], no:Number(no), key:String(Number(no)).padStart(2,'0'), base, status:cells[1], learned:cells[2], score:cells[7], next:pending[0]?.date||'', slot:pending[0]?.slot||'' });
  }
  return rows;
}
function shortTitle(row) {
  const title=row.base.replace(/^\d+-/,'').replace(/^综合实战(?:P\d+)?[：:]?/,'');
  return `${row.key} ${title.length>16?title.slice(0,16)+'…':title}`;
}
function build({progress,taskMd='',projectDir,name,today}) {
  const rows=parseRows(progress), modules=core().parseMilestonesFromTaskDoc(taskMd);
  const group=row=>modules.find(m=>m.units.includes(row.no))?.title||'课程';
  const signature=createHash('sha256').update(progress+'\n'+taskMd).digest('hex');
  const fm=['---','type: 学习投影','cssclasses: study-progress-view','projection_schema: 1',`source: ${JSON.stringify(projectDir+'/进度.md')}`,`source_signature: ${JSON.stringify(signature)}`,`as_of: ${JSON.stringify(today)}`];
  for(const row of rows) for(const [key,value]of Object.entries({status:row.status,next:row.next,short:shortTitle(row),module:`${name} · ${group(row)}`,score:row.score,slot:row.slot})) fm.push(`${key}_${row.key}: ${JSON.stringify(value)}`);
  fm.push('---','', '# 课程进度视图','',`> 来源：[[${projectDir}/进度]] · 投影日期：${today}。此页自动生成；原始进度表、章节属性和卡片排期保持不变。`,
    '> 计划日期按进度表原值显示；D+ 是当前周期槽位名称，历史排期不按新周期重算。章节旧属性可能保留早期快照。','');
  const groups=[...new Set(rows.map(group))];
  for(const title of groups){fm.push(`## ${title}`,'','| 课程短标题 | 课程阶段 | 计划日期 | 槽位 | 历史测验得分 |','|---|---|---|---|---|');
    for(const row of rows.filter(r=>group(r)===title)) fm.push(`| [${shortTitle(row)}](<${row.link}.md>) | ${row.status} | ${row.next||'—'} | ${row.slot||'—'} | ${row.score||'—'} |`);
    fm.push('');
  }
  return {text:fm.join('\n'),rows,signature};
}
function planSnapshot(text,today){
  const title=String(text).replace(/\r/g,'').split('\n').find(l=>/^# /.test(l))||'';
  const date=title.match(/\d{4}-\d{2}-\d{2}/)?.[0]||core().parseFrontmatter(text).date||'';
  const tasks=String(text).split('\n').filter(l=>/^\s*-\s*\[ \]/.test(l)).slice(0,6);
  return {date,isCurrent:date===today,tasks,title};
}
async function savePlan(app,ctx,text){
  const rel=p=>ctx.projectDir?`${ctx.projectDir}/${p}`:p;
  const target=rel('今日.md'),old=await app.vault.adapter.read(target).catch(()=>null);
  if(old===text)return app.vault.getAbstractFileByPath(target);
  if(old){
    const folder=rel('计划历史');
    if(!app.vault.getAbstractFileByPath(folder))await app.vault.createFolder(folder);
    const date=planSnapshot(old,ctx.today).date||'未标日期';
    const hash=createHash('sha256').update(old).digest('hex').slice(0,16);
    const archived=`${folder}/${date}-${hash}.md`;
    const saved=await app.vault.adapter.read(archived).catch(()=>null);
    if(saved!==null&&saved!==old)throw Error('计划归档内容冲突，未覆盖原计划');
    if(saved===null)await app.vault.create(archived,old);
  }
  const file=app.vault.getAbstractFileByPath(target);
  if(file)await app.vault.process(file,current=>{
    if(current!==old)throw Error('今日计划在保存期间被修改，已保留原计划，未覆盖');
    return text;
  });
  else await app.vault.create(target,text);
  return app.vault.getAbstractFileByPath(target);
}
function lib_progress_view(){return '课程进度只读投影模块';}
Object.assign(lib_progress_view,{parseRows,shortTitle,build,planSnapshot,savePlan});
module.exports=lib_progress_view;
