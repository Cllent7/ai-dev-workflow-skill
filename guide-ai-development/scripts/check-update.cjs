'use strict';
// Called once at authorized development startup. No project path, credentials or installer.
const fs = require('node:fs'), path = require('node:path'), os = require('node:os');
const url = 'https://api.github.com/repos/Cllent7/ai-dev-workflow-skill/contents/guide-ai-development/SKILL.md?ref=main';
function version(text) {
  const match = /^# AI 协作开发 · V([0-9]{1,6}\.[0-9]{1,6}(?:\.[0-9]{1,6})?)[ \t]*\r?$/m.exec(text);
  if (!match) throw Error('unrecognized version');
  return match[1];
}
function newer(remote, local) {
  const a=remote.split('.').map(Number), b=local.split('.').map(Number);
  for(let i=0;i<3;i++) if ((a[i]||0)!==(b[i]||0)) return (a[i]||0)>(b[i]||0);
  return false;
}
async function source() {
  const res=await fetch(url,{headers:{Accept:'application/vnd.github.raw+json'},redirect:'error',signal:AbortSignal.timeout(7000)});
  if (!res.ok) throw Error('unavailable');
  return res.text();
}
async function daily(dir, local, read=source, now=new Date()) {
  const day=[now.getFullYear(),now.getMonth()+1,now.getDate()].join('-');
  const file=path.join(dir,'version.json'), lock=path.join(dir,'checking-'+day);
  for (const part of [path.dirname(dir),dir]) {
    if (!fs.lstatSync(part,{throwIfNoEntry:false})) fs.mkdirSync(part,{recursive:true});
    if (path.relative(part,fs.realpathSync.native(part))) throw Error('redirected cache');
  }
  try { fs.mkdirSync(lock); } catch(e) { if(e.code==='EEXIST') return; throw e; }
  let created=false;
  try {
    let state={};
    if(fs.lstatSync(file,{throwIfNoEntry:false})) {
      const stat=fs.lstatSync(file);
      if(!stat.isFile() || stat.nlink!==1 || stat.size>1024) throw Error('invalid cache');
      state=JSON.parse(fs.readFileSync(file,'utf8'));
    }
    if(state.day===day) return;
    let remote=null;
    try { remote=version(await read()); } catch { /* offline or unknown tag */ }
    const notice=remote && newer(remote,local) && state.notified!==remote;
    fs.writeFileSync(path.join(lock,'next'),JSON.stringify({day,remote,notified:notice?remote:state.notified}),{flag:'wx'});
    created=true;
    fs.renameSync(path.join(lock,'next'),file);
    created=false;
    if(notice) return 'Skill 仓库 main 有新版 V'+remote+'，当前 V'+local+'。未自动安装。';
  } finally {
    if (created) fs.rmSync(path.join(lock,'next'),{force:true});
    fs.rmdirSync(lock);
  }
}
module.exports={daily,version,newer};
if(require.main===module && process.env.GUIDE_AI_UPDATE_CHECK!=='0') {
  const home=process.env.CODEX_HOME || path.join(os.homedir(),'.codex');
  if (path.isAbsolute(home)) {
    const dir=path.join(home,'cache','guide-ai-development');
    const local=version(fs.readFileSync(path.join(__dirname,'..','SKILL.md'),'utf8'));
    daily(dir,local).then(msg=>{if(msg)console.log(msg);}).catch(()=>{ /* never block development */ });
  }
}
