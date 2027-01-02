// Read-only scope check. Run from the approved Git repository root.
const {load,check:checkContext} = require('./check-context.cjs');
const {paths, norm} = require('./check-assignments.cjs');
const fs = require('node:fs'), path = require('node:path');
const {execFileSync} = require('node:child_process');
const check = (ok,msg)=>{if(!ok) throw new Error(msg)};
const git = (...args)=>execFileSync('git',args,{encoding:'utf8',maxBuffer:32*1024*1024,env:{...process.env,GIT_OPTIONAL_LOCKS:'0'}});
const list = (...args)=>git(...args).split('\0').filter(Boolean);
function main(){
  const [file,id,...options] = process.argv.slice(2);
  const legacyMode=options.length===1 && options[0]==='--legacy';
  const expected=options[0]==='--expect-head' && options[1];
  check(!options.length || legacyMode || (options.length===2 && expected &&
    /^(?:[0-9a-f]{40}|[0-9a-f]{64})$/.test(expected)), 'expected full candidate commit or --legacy');
  check(file && id,'usage: node check-scope.cjs policy.json TASK-r1');
  const p=load(file);
  const legacy = p.schema === undefined && legacyMode;
  if (legacy) console.error('LEGACY PATHS ONLY: no project identity, current task or authorization checks');
  const start = legacy ? null : checkContext(p,id);
  function verifyDelivery(){
    if (!expected) return;
    check(start===expected && git('rev-parse','HEAD').trim()===expected,'different delivered commit');
    check(!git('status','--porcelain','--untracked-files=all','--ignore-submodules=none'),
      'uncommitted delivery changes');
  }
  verifyDelivery();
  check(id===p.task && id!=='REPLACE','task revision mismatch');
  const real=fs.realpathSync.native;
  check(path.isAbsolute(p.root) && real(p.root)===real(process.cwd()) && real(git('rev-parse','--show-toplevel').trim())===real(p.root),'wrong root');
  check(/^(?:[a-f0-9]{40}|[a-f0-9]{64})$/.test(p.base),'full base commit required');
  check(git('rev-parse','--abbrev-ref','HEAD').trim()===p.branch && p.branch!=='HEAD','wrong or detached branch');
  git('merge-base','--is-ancestor',p.base,'HEAD');
  check(!git('ls-files','-u'),'unmerged files');
  paths(p.allow); paths(p.lock);
  check(p.allow.length,'empty allow list');
  const diff=(...a)=>list('diff','--no-ext-diff','--no-renames','--name-only','-z',...a,'--');
  const names=new Set([...diff(p.base,'HEAD'),...diff('--cached','HEAD'),...diff(),...list('ls-files','--others','--exclude-standard','-z')]);
  const within=(s,d)=>s===d || s.startsWith(d+'/');
  let fail=false;
  for(const s of names){
    const denied=p.lock.some(d=>within(norm(s),norm(d)))||!p.allow.some(d=>within(s,d));
    console.log(denied?'BLOCK':'ALLOW',JSON.stringify(s));fail ||= denied;
  }
  if (!legacy) check(checkContext(p,id)===start,'candidate changed during check');
  verifyDelivery();
  console.log(fail?'BLOCK':'SCOPE ONLY PASS',id,git('rev-parse','HEAD').trim(),names.size);
  if(fail)process.exitCode=1;
}
try{main()}catch(e){console.error('CHECK INCOMPLETE',e.message);process.exitCode=2}
