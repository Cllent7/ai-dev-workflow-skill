'use strict';
const test = require('node:test'), assert = require('node:assert/strict');
const fs = require('node:fs'), path = require('node:path');
const {execFileSync,spawnSync}=require('node:child_process');
const scripts=path.resolve(__dirname,'../guide-ai-development/scripts');
const {tempRoot,measure,budget,verify}=require(path.join(scripts,'workspace.cjs'));
const tmpRoot=tempRoot(path.resolve(__dirname,'..'));
Object.assign(process.env,{TEMP:tmpRoot,TMP:tmpRoot,TMPDIR:tmpRoot});
const {readState}=require(path.join(scripts,'check-context.cjs'));
const {target}=require(path.join(scripts,'check-archive.cjs'));
const {assignments}=require(path.join(scripts,'check-assignments.cjs'));
const a='3b7bda30-763b-4ce5-9384-56756bb2b4a2', b='8422c523-1c62-49fb-bf38-8d59394571cc';
const join=path.join, write=(dir,file,s)=>fs.writeFileSync(join(dir,file),s);
function git(dir,...args) {
  return execFileSync('git',['-c','user.name=Demo','-c','user.email=test@example.invalid',
    '-c','commit.gpgsign=false','-c','core.autocrlf=false','-c','core.hooksPath='+join(dir,'disabled-hooks'),
    ...args],{cwd:dir,encoding:'utf8',stdio:['ignore','pipe','pipe']}).trim();
}
function record(id,task='T07-r1',state='authorized') {
  return '# Status\n~~~workflow\n'+JSON.stringify({schema:1,projectId:id,task,state,baseline:'BL-006'})+'\n~~~\nKeep units. Next: table.\n';
}
function setup(t,id=a) {
  const temp=fs.mkdtempSync(join(tmpRoot,'workflow-v15-'));
  t.after(()=>fs.rmSync(temp,{recursive:true,force:true,maxRetries:3}));
  const controlRoot=join(temp,'official'), root=join(controlRoot,'.ai-work/candidates/candidate'), file=join(controlRoot,'.ai-work/control/policy.json');
  fs.mkdirSync(controlRoot);git(controlRoot,'init','-b','main');
  fs.mkdirSync(path.dirname(file),{recursive:true});write(controlRoot,".gitignore","/.ai-work/");
  write(controlRoot,'STATUS.md',record(id));write(controlRoot,'ui','units=kg');write(controlRoot,'locked','v6');
  git(controlRoot,'add','.');git(controlRoot,'commit','-m','base');
  const base=git(controlRoot,'rev-parse','HEAD');
  git(temp,'clone','--no-local',controlRoot,root);git(root,'switch','-c','candidate');
  const p={schema:1,projectId:id,controlRoot,controlBranch:'main',controlHead:base,root,branch:'candidate',
    base,status:'STATUS.md',task:'T07-r1',baseline:'BL-006',allow:['ui'],lock:['locked','STATUS.md']};
  function run(expected=0,rx,task=p.task,cwd=root,...args) {
    fs.writeFileSync(file,JSON.stringify(p));
    const r=spawnSync(process.execPath,[join(scripts,'check-scope.cjs'),file,task,...args],{cwd,encoding:'utf8'});
    assert.equal(r.status,expected,r.stdout+r.stderr);
    if (rx) assert.match(r.stderr+r.stdout,rx);
  }
  function advance(task,state) {
    write(controlRoot,'STATUS.md',record(id,task,state));git(controlRoot,'commit','-am','change');
    return git(controlRoot,'rev-parse','HEAD');
  }
  return {root,controlRoot,temp,p,run,advance,file};
}
test('01 separate records with identical task names',t=>{
  const x=setup(t), y=setup(t,b); x.advance('T07-r2'); y.run(); x.run(2,/official revision moved/);
});
test('02 second checkout gets committed decisions only, no chat',t=>{
  const x=setup(t);const old=git(x.root,'rev-parse','HEAD');
  write(x.controlRoot,'STATUS.md',record(a,'T07-r2'));
  assert.equal(git(x.root,'ls-remote','origin','refs/heads/main').split(/\s/)[0],old);
  git(x.controlRoot,'commit','-am','decision');git(x.root,'fetch','origin','main');
  assert.equal(readState(git(x.root,'show','FETCH_HEAD:STATUS.md')).task,'T07-r2');
  assert.equal(readState(git(x.root,'show','HEAD:STATUS.md')).task,'T07-r1');
});
test('03 A task in B with matching folder and branch is rejected',t=>{
  const x=setup(t,b); x.p.projectId=a;x.run(2,/wrong official project/);
});
test('04 stale policy plus stale id, revised status and revocation',t=>{
  const x=setup(t);x.run(); const head=x.advance('T07-r2');x.run(2,/revision moved/);
  x.p.controlHead=head;x.run(2,/obsolete/); x.p.task='T07-r2'; x.run();
  x.p.controlHead=x.advance('T07-r2','closed');x.run(2,/inactive/);
});
test('05 normalize case and reject parent/child overlap',()=>{
  assert.throws(()=>assignments([{owner:'A',write:['Src/UI']},{owner:'B',write:['src/ui/icons']}]),/conflict/);
  assignments([{owner:'A',write:['src/ui']},{owner:'B',write:['src/ui2']},{owner:'QA',write:[]}]);
});
test('06 file lock plus independent behavior check',t=>{
  const x=setup(t);write(x.root,'ui','units=lb');x.run();
  const regression=()=>assert.match(fs.readFileSync(join(x.root,'ui'),'utf8'),/units=kg/);
  assert.throws(regression);write(x.root,'ui','units=kg');regression();write(x.root,'locked','v1');x.run(1,/BLOCK/);
});
test('07 public examples use no actual target and ignore private working files',t=>{
  const root=path.resolve(__dirname,'..');
  const cfg=JSON.parse(fs.readFileSync(join(root,'guide-ai-development/assets/archive.example.json')));
  assert.equal(cfg.repository,'');assert.equal(cfg.mode,'draft');assert.deepEqual(cfg.allowedProjects,[]);
  const dir=fs.mkdtempSync(join(tmpRoot,'workflow-ignore-'));t.after(()=>fs.rmSync(dir,{recursive:true,force:true}));
  git(dir,'init','-b','main');fs.copyFileSync(join(root,'.gitignore'),join(dir,'.gitignore'));
  for (const f of ['.ai-work/temp/test','archive.json','policy.json','.env','.private/config.json']) assert.equal(git(dir,'check-ignore',f),f);
});
test('08 offline archive mapping cannot redirect another project',()=>{
  const cfg={mode:'github-private',requirePrivate:true,projectsDir:'projects',allowedProjects:[a,b],projectFolders:{[a]:'first',[b]:'second'}};
  assert.equal(target(cfg,a,'stage-3',a),'projects/first/stage-3.md');
  assert.throws(()=>target(cfg,b,'stage-3',a));assert.throws(()=>target(cfg,a,'../second',a));
  cfg.projectFolders[b]='First';assert.throws(()=>target(cfg,a,'stage-3',a));
});
test('09 old documents preserved and old demo still checks paths',t=>{
  assert.throws(()=>readState('# Legacy status'),/legacy/);
  const kept=fs.mkdtempSync(join(tmpRoot,'other-'));t.after(()=>fs.rmSync(kept,{recursive:true,force:true}));
  write(kept,'keep','protected');const before=fs.readdirSync(tmpRoot);
  const r=spawnSync(process.execPath,[join(scripts,'demo.cjs')],{cwd:path.resolve(__dirname,'..'),encoding:'utf8'});
  assert.equal(r.status,0,r.stderr);assert.match(r.stdout,/Regression caught/);
  assert.deepEqual(fs.readdirSync(tmpRoot),before);assert.equal(fs.readFileSync(join(kept,'keep'),'utf8'),'protected');
});
test('10 filesystem-only recovery and malformed status',()=>{
  const doc=record(a);assert.equal(readState(doc).projectId,a);assert.throws(()=>readState(doc+doc));
});
test('11 wrong workspace, baseline and owner expansion',t=>{
  const x=setup(t);x.p.baseline='old';x.run(2,/baseline/);x.p.baseline='BL-006';
  x.p.assignments=[{owner:'QA',write:[]}];x.p.owner='QA';x.run(2,/assignment/);
  x.p.root=x.controlRoot;x.run(2,/policy inside candidate/);
});
test('12 candidate cannot change the authoritative entry',t=>{
  const x=setup(t);write(x.root,'STATUS.md',record(a,'T07-r3'));x.run(2,/candidate changed/);
});
test('13 two devices and a bare remote: publish and resume without history',t=>{
  const x=setup(t);const remote=join(x.temp,'central.git'), device=join(x.temp,'device-b');
  git(x.temp,'init','--bare','-b','main',remote);
  git(x.controlRoot,'remote','add','central',remote);
  git(x.controlRoot,'push','central','main');
  git(x.temp,'clone','--no-local',remote,device);
  write(x.controlRoot,'AGENTS.md','Read STATUS.md.');git(x.controlRoot,'add','AGENTS.md');
  write(x.controlRoot,'STATUS.md',record(a,'T07-r2')+'Decision: keep kg. Reject lb.\n');
  git(x.controlRoot,'commit','-am','sync decision');
  const handoff=git(x.controlRoot,'rev-parse','HEAD');
  const read=()=>fs.readFileSync(join(device,'STATUS.md'),'utf8');
  git(device,'pull','--ff-only','origin','main');assert.equal(readState(read()).task,'T07-r1');
  git(x.controlRoot,'push','central','main');
  assert.equal(readState(read()).task,'T07-r1');
  git(device,'pull','--ff-only','origin','main');
  assert.equal(git(device,'rev-parse','HEAD'),handoff);
  assert.equal(readState(read()).task,'T07-r2');assert.match(read(),/Reject lb/);
  assert.match(fs.readFileSync(join(device,'AGENTS.md'),'utf8'),/STATUS.md/);
  x.p.controlRoot=device;x.run(2,/outside control|nested workspace/);
});
test('14 independent git worktree with active task and external policy',t=>{
  const x=setup(t); const tree=join(x.controlRoot,'.ai-work/candidates/worktree');
  git(x.controlRoot,'worktree','add','-b','review',tree);
  x.p.root=tree;x.p.branch='review'; x.run(2,/execution directory/);
  x.run(0,null,x.p.task,tree);
  write(tree,'locked','edited'); x.run(1,/BLOCK/,x.p.task,tree);
});
function sample(t) {
  const dir=fs.mkdtempSync(join(tmpRoot,'boundary-'));
  t.after(()=>fs.rmSync(dir,{recursive:true,maxRetries:3}));
  return dir;
}
test('15 outside candidate, sibling policy and nested candidate root rejected',t=>{
  const dir=sample(t), base=join(dir,'official'), work=join(base,'.ai-work');
  const tree=join(work,'candidates','one');
  fs.mkdirSync(tree,{recursive:true});fs.mkdirSync(join(work,'control'));
  write(dir,'policy.json','{}');
  assert.throws(()=>verify(base,'control',join(dir,'policy.json')),/outside control/);
  assert.throws(()=>verify(base,'candidates',dir),/outside candidates/);
  verify(base,'candidates',tree);
  assert.throws(()=>tempRoot(tree),/nested workspace/);
});
test('16 directory junction cannot redirect temp, scans or candidates',t=>{
  const dir=sample(t), base=join(dir,'official'), other=join(dir,'outside');
  fs.mkdirSync(base);fs.mkdirSync(other);
  fs.symlinkSync(other,join(base,'.ai-work'),process.platform==='win32'?'junction':'dir');
  assert.throws(()=>tempRoot(base),/unsafe/);
  assert.throws(()=>measure(base),/unsafe/);
  assert.throws(()=>verify(base,'candidates',join(base,'.ai-work/candidates/x')),/unsafe/);
  assert.deepEqual(fs.readdirSync(other),[]);
});
test('17 warning, hard cap and simultaneous recovery space',()=>{
  const m=1024**2, usage={work:499*m,free:2048*m};
  assert.equal(budget(usage).warn,false);
  assert.equal(budget(usage,1).warn,true);
  assert.equal(budget(usage,525).stop,false);
  assert.equal(budget(usage,526).over,m);
  assert.equal(budget(usage,100,1949).diskShort,m);
  assert.equal(budget(usage,100,1949).stop,true);
  assert.throws(()=>budget(usage,-2));
});
test('18 read-only check creates nothing and separates backups',t=>{
  const dir=sample(t);
  assert.equal(measure(dir).work,0);assert.deepEqual(fs.readdirSync(dir),[]);
  write(tempRoot(dir),'task','123');
  const backups=join(dir,'.ai-work/backups');fs.mkdirSync(backups);write(backups,'keep','12345');
  assert.equal(measure(dir).work,3);assert.equal(measure(dir).backups,5);
});
test('19 already tracked workspace data blocks integration',t=>{
  const x=setup(t);
  write(x.controlRoot,'.ai-work/leak','test');
  git(x.controlRoot,'add','-f','.ai-work/leak');
  x.run(2,/tracked workspace files/);
});
test('20 receive the exact candidate once, reject drift and a late delivery',t=>{
  const x=setup(t);
  const receive=(oid,status=0,reason)=>x.run(status,reason,x.p.task,x.root,'--expect-head',oid);
  write(x.root,'ui','units=kg layout=compact');
  git(x.root,'commit','-am','layout');
  const delivered=git(x.root,'rev-parse','HEAD');
  receive(delivered);
  receive(delivered);
  assert.equal(git(x.controlRoot,'rev-parse','HEAD'),x.p.base);
  receive(delivered.slice(0,8),2,/full candidate/);
  write(x.root,'ui','units=lb');
  receive(delivered,2,/uncommitted delivery/);
  git(x.root,'add','ui');
  receive(delivered,2,/uncommitted delivery/);
  git(x.root,'commit','-m','changed after test');
  receive(delivered,2,/different delivered commit/);
  const changed=git(x.root,'rev-parse','HEAD');
  write(x.root,'extra','unreported');
  receive(changed,2,/uncommitted delivery/);
  git(x.root,'add','extra');git(x.root,'commit','-m','outside scope');
  const latest=git(x.root,'rev-parse','HEAD');
  receive(latest,1,/BLOCK/);
  x.p.controlHead=x.advance('T07-r2');
  receive(latest,2,/obsolete/);
});
