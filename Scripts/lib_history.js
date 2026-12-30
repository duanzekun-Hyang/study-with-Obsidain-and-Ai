/**
 * 变更记录仅附加。记录用户要求、结果摘要、路径和内容指纹，不收集模型上下文、作答正文或命令输出。
 * Node CLI 与 Obsidian 共用；无需网络或 npm 依赖。
 */
function lib_history() { return lib_history; }
const files = require('fs');
const paths = require('path');
const cryptoLog = require('crypto');
const digest = value => cryptoLog.createHash('sha256').update(value).digest('hex');
const folderName = '项目变更记录';
function safeText(value) {
  return String(value||'')
    .replace(/-----BEGIN [^\n]*PRIVATE KEY-----[\s\S]*?(?:-----END [^\n]*PRIVATE KEY-----|$)/gi,'[私钥已遮盖]')
    .replace(/(?:^|\n)\s*(?:authorization|cookie|set-cookie|proxy-authorization)\s*[:：][^\n]*/gi,'\n[认证信息已遮盖]')
    .replace(/((?:api[_-]?key|secret|token|pass(?:word|wd)?|credential|密码|口令|令牌|密钥|密匙)["'\s]*(?::|=|：|是|\s)\s*)[^\r\n]+/gi,'$1[已遮盖]')
    .replace(/(?:Bearer\s+\S+|sk-[A-Za-z0-9_-]{8,}|gh[pousr]_\w+|github_pat_\w+|AKIA[A-Z0-9]{14,}|eyJ[\w-]+\.[\w-]+\.[\w-]+|[a-z]+:\/\/[^/\s]+@)[^\s]*/gi,'[凭据已遮盖]')
    .replace(/([a-z]+:\/\/[^\s?#]+)[?#][^\s]*/gi,'$1…')
    .replace(/[\u0000-\u0009\u000b-\u001f\u202a-\u202e\u2066-\u2069]/g,' ')
    .replace(/[<>{}\[\]\x60]/g,ch=>'＜＞｛｝［］｀'['<>{}[]\x60'.indexOf(ch)])
    .replace(/\s+/g,' ').trim();
}
function inventory(roots) {
  const snapshot=Object.create(null);
  const ignore=new Set(['.git','.obsidian','.codex','.claude','node_modules','__pycache__','.venv',folderName,'.env','学习设置.md']);
  function visit(file,label) {
    if(!files.existsSync(file))return;
    const stat=files.lstatSync(file);
    if(stat.isSymbolicLink()||ignore.has(paths.basename(file))) return;
    if(stat.isDirectory()) {
      for(const n of files.readdirSync(file)) if(!n.startsWith('.')) visit(paths.join(file,n),label+'/'+n);
    } else if(stat.isFile() && !/(?:\.env\b|secret|credential|password|cookie|token|\.pem$|\.key$)/i.test(paths.basename(file))) {
      const hash=cryptoLog.createHash('sha256');
      const fd=files.openSync(file,'r');
      try {
        const buf=Buffer.allocUnsafe(65536);
        let len;
        while((len=files.readSync(fd,buf,0,buf.length,null))>0)hash.update(buf.subarray(0,len));
        snapshot[label]=hash.digest('hex');
      } finally {files.closeSync(fd);}
    }
  }
  for(const [tag,dir] of Object.entries(roots))visit(dir,tag);
  return snapshot;
}
function diff(before,after) {
  if (!before||!after) return null;
  return [...new Set([...Object.keys(before),...Object.keys(after)])].sort().filter(p=>before[p]!==after[p])
    .map(p=>({path:p,op:!before[p]?'新增':!after[p]?'移除':'修改',before:before[p],after:after[p]}));
}
function stamp(d) {
  const local=new Date(d.getTime()-d.getTimezoneOffset()*60000);
  return local.toISOString().slice(0,19).replace('T',' ');
}
function append(dir,record){
  files.mkdirSync(dir,{recursive:true});
  if(files.lstatSync(dir).isSymbolicLink())throw Error('日志目录不能是链接');
  const now=stamp(new Date());
  const file=paths.join(dir,now.slice(0,7)+'.md');
  if(files.existsSync(file)&&files.lstatSync(file).isSymbolicLink())throw Error('日志文件不能是链接');
  const title=[record.project,record.channel,record.state].map(safeText).join(' · ');
  const body=['','### '+now+' · '+title,'','- 编号 '+safeText(record.id)];
  if(record.request)body.push('- 要求 '+safeText(record.request));
  if(record.result)body.push('- 结果 '+safeText(record.result));
  if(record.changes===null)body.push('- 文件变化未能核实，不能据此判断没有变化。');
  if(Array.isArray(record.changes)){
    body.push('- 本轮目录差异 '+record.changes.length+' 个文件（同期手动编辑也可能包含在内）');
    for(const c of record.changes)body.push('  - '+c.op+' '+safeText(c.path)+'    '+(c.before||'—')+' → '+(c.after||'—'));
  }
  files.appendFileSync(file,body.join('\n')+'\n',{encoding:'utf8',mode:0o600});
  return file;
}
function snapshot(roots){
  try{return inventory(roots);}catch(_){return null;}
}
function begin(dir,roots,{project,channel,request,id=cryptoLog.randomUUID()}){
  const event={project,channel,id};
  append(dir,{...event,state:'已收到',request});
  const before=snapshot(roots);
  let closed=false;
  return (state,result)=>{
    if(closed)return;
    const changes=diff(before,snapshot(roots));
    append(dir,{...event,state,result,changes});
    closed=true;
  };
}
// 对话回调只处理受信任工作目录下的回合；不读取全局对话、终端历史或工具输入。
function hook(config,input){
  const {cwd,hook_event_name:event,turn_id:turn,session_id:session}=input;
  if(!cwd || !turn || !session || input.agent_id || !['UserPromptSubmit','Stop','Interrupt'].includes(event))return;
  const current=paths.resolve(cwd),root=paths.resolve(config.scope);
  if(current!==root && !current.startsWith(root+paths.sep))return;
  const id=digest([root,session,turn].join('\n')).slice(0,24);
  const home=paths.join(config.dir,'.turns');
  files.mkdirSync(home,{recursive:true});
  if(files.lstatSync(home).isSymbolicLink())throw Error('日志缓存目录不能是链接');
  const state=paths.join(home,id+'.json');
  const props={project:config.project,channel:'Codex 对话',id};
  if(event==='UserPromptSubmit'){
    if(!input.prompt?.trim() || /【共享教学契约|【学习助手：/.test(input.prompt))return;
    if(files.existsSync(state))return;
    files.writeFileSync(state,JSON.stringify({pending:true}),{flag:'wx',mode:0o600});
    append(config.dir,{...props,request:input.prompt,state:'已收到'});
    files.writeFileSync(state,JSON.stringify({before:snapshot(config.roots)}));
    return;
  }
  if(!files.existsSync(state)||files.lstatSync(state).isSymbolicLink())return;
  const data=JSON.parse(files.readFileSync(state,'utf8'));
  if(data.done)return;
  const finished=event==='Stop';
  append(config.dir,{...props,state:finished?'回合结束':'已中断',changes:diff(data.before,snapshot(config.roots)),
    result:finished?String(input.last_assistant_message||'').split(/\r?\n/).find(x=>x.trim())?.slice(0,300):'保留可核对的变化，未自动判定完成'});
  files.writeFileSync(state,JSON.stringify({done:true}));
}
Object.assign(lib_history,{folderName,safeText,begin,diff,inventory,hook,append});
module.exports=lib_history;

