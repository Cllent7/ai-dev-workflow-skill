'use strict';
const test=require('node:test'), assert=require('node:assert/strict');
const fs=require('node:fs'), path=require('node:path'), {spawnSync}=require('node:child_process');
const {join}=path, skill=join(__dirname,'../guide-ai-development');
const cli=join(skill,'scripts/workspace.cjs');
const {tempRoot,report}=require(cli);
const {review}=require(join(skill,'scripts/lifecycle.cjs'));
const MiB=1024**2;
function fixture(t) {
  const root=fs.mkdtempSync(join(tempRoot(join(__dirname,'..')),'lifecycle-'));
  t.after(()=>fs.rmSync(root,{recursive:true,maxRetries:3}));
  function put(name,data) {
    const f=join(root,name);
    fs.mkdirSync(path.dirname(f),{recursive:true});
    fs.writeFileSync(f,data);
  }
  const config=cfg=>put('.ai-lifecycle.json',JSON.stringify(cfg));
  const run=(...args)=>spawnSync(process.execPath,[cli,...args],{cwd:root,encoding:'utf8'});
  return {root,put,config,run};
}
test('legacy CLI stays light and full inspection leaves all paths intact',t=>{
  const {root,put,run}=fixture(t);
  put('src/app','123');put('archive/v1/final','1234');put('.git/HEAD','12');
  put('.ai-work/backups/only','12345');put('.ai-work/temp/session','123456');
  const snapshot=()=>fs.readdirSync(root,{recursive:true}).map(n=>[n,fs.statSync(join(root,n)).mtimeMs]);
  const before=snapshot();
  assert.equal(JSON.parse(run().stdout).project,undefined);
  const r=run('--project');assert.equal(r.status,0,r.stderr);
  const {project:p,work,backups}=JSON.parse(r.stdout);
  assert.deepEqual([p.formal,p.git,work,backups,p.total],[7,2,6,5,20]);
  assert.equal(p.largest[0].name,'archive');
  assert.equal(p.documents,'unrecorded');assert.equal(p.settings.archiveDir,null);
  assert.deepEqual(before,snapshot());
});
test('formal 3 and 5 GiB boundaries are advisory, no giant files needed',t=>{
  const {project,limits}=require(join(skill,'scripts/lifecycle.cjs'));
  const {root:base,put}=fixture(t);put('sample','x');
  const check=bytes=>project(base,{work:0,backups:0},limits(),()=>({isFile:()=>true,size:bytes}));
  assert.equal(check(3072*MiB).aboveTarget,false);
  assert.equal(check(3072*MiB+1).aboveTarget,true);
  assert.equal(check(5120*MiB).reviewSpace,false);
  assert.equal(check(5120*MiB+1).reviewSpace,true);
});
test('custom project review never blocks, temporary overage does',t=>{
  const {root,config,put,run}=fixture(t);
  config({archiveDir:'deliveries/archive',projectTargetMiB:1,projectReviewMiB:2,
    workWarnMiB:2,workLimitMiB:3,videoRange:[1,2],reviewDays:0});
  put('asset',Buffer.alloc(2*MiB));
  const r=run('3','1','--project');assert.equal(r.status,0,r.stderr);
  const data=JSON.parse(r.stdout);
  assert.equal(data.project.reviewSpace,true);assert.equal(data.project.documents,'disabled');
  assert.equal(data.warn,true);assert.equal(data.stop,false);
  assert.equal(run('4').status,1);
  assert.equal(fs.existsSync(join(root,'deliveries')),false);
});
test('review period, leap day, invalid dates and future dates',()=>{
  const now=new Date(2028,2,14);
  assert.equal(review('2028-02-29',14,now),'due');
  assert.equal(review('2028-03-01',14,now),'current');
  assert.equal(review('2028-02-29',0,now),'disabled');
  for(const d of ['2027-02-29','2028-03-15','invalid'])assert.throws(()=>review(d,14,now));
});
test('reject escaping archive, invalid budgets and invented cleanup permissions',t=>{
  const {root,config,run}=fixture(t);
  for(const archiveDir of ['../outside','/abs','C:/test','a\\b','..\\escape','.GIT/data','.ai-work','out/../other','dir//x','NUL','a.','']) {
    config({archiveDir});assert.throws(()=>report(root),/archiveDir/);
  }
  for(const cfg of [{projectTargetMiB:6000},{reviewDays:-1},{videoRange:[6,2]},{workLimitMiB:1},{autoDelete:true}]) {
    config(cfg);assert.throws(()=>report(root),/invalid/);
  }
  config({});assert.equal(run('--project','--last-review','invalid').status,2);
});
test('archive and full scan refuse junctions without touching the destination',t=>{
  const {root,config,put}=fixture(t);
  put('safe/keep','do not delete');
  fs.symlinkSync(join(root,'safe'),join(root,'linked'),process.platform==='win32'?'junction':'dir');
  config({archiveDir:'linked/versions'});assert.throws(()=>report(root),/unsafe/);
  config({});assert.throws(()=>report(root,['--project']),/unsafe/);
  assert.deepEqual(fs.readdirSync(join(root,'safe')),['keep']);
});
const {daily,version,newer}=require(join(skill,'scripts/check-update.cjs'));
const heading=v=>'# AI 协作开发 · V'+v;
test('update check compares three numeric components, ignores beta and unrelated text',()=>{
  assert.equal(newer('2.10.0','2.9.9'),true);
  assert.equal(newer('2.0','2.0.0'),false);
  assert.equal(newer('2.0.2','2.0.10'),false);
  assert.throws(()=>version(heading('2.1.0-beta.1')));
  assert.throws(()=>version('other V9.9.9'));
  assert.equal(version(heading('2.0.1')),'2.0.1');
});
test('parallel windows share a local day and notify once per newer version',async t=>{
  const {root}=fixture(t), cache=join(root,'cache','guide-ai-development');
  let calls=0;
  const check=(day,v)=>daily(cache,'2.0',async()=>{calls++;return heading(v);},new Date(2027,0,day));
  const messages=await Promise.all([check(1,'2.0.1'),check(1,'2.0.1')]);
  assert.equal(calls,1);assert.equal(messages.filter(Boolean).length,1);
  assert.equal(await check(1,'2.0.2'),undefined);
  assert.equal(await check(2,'2.0.1'),undefined);
  assert.match(await check(3,'2.0.2'),/2\.0\.2/);
  assert.equal(calls,3);
  assert.deepEqual(fs.readdirSync(cache),['version.json']);
});
test('offline results stay unknown, skip same-day retries and recover the next day',async t=>{
  const {root}=fixture(t), cache=join(root,'cache');
  let calls=0;
  const check=day=>daily(cache,'2.0.1',async()=>{if(++calls===1)throw Error('offline');return heading('2.1.0');},new Date(2027,0,day));
  await check(1);await check(1);
  assert.equal(JSON.parse(fs.readFileSync(join(cache,'version.json'))).remote,null);
  assert.equal(calls,1);assert.match(await check(2),/2\.1\.0/);
});
test('disabled CLI creates no cache and cache junction does not write outside',async t=>{
  const {root}=fixture(t);
  const r=spawnSync(process.execPath,[join(skill,'scripts/check-update.cjs')],{cwd:root,env:{...process.env,CODEX_HOME:root,GUIDE_AI_UPDATE_CHECK:'0'}});
  assert.equal(r.status,0);assert.deepEqual(fs.readdirSync(root),[]);
  fs.mkdirSync(join(root,'outside'));
  fs.symlinkSync(join(root,'outside'),join(root,'cache'),process.platform==='win32'?'junction':'dir');
  await assert.rejects(daily(join(root,'cache','guide-ai-development'),'2.0',async()=>heading('3.0')),/redirected/);
  assert.deepEqual(fs.readdirSync(join(root,'outside')),[]);
});
