const fs=require('fs'),p=require('path'),{spawnSync:run}=require('child_process');
const area=require('./workspace.cjs').tempRoot(process.cwd());
const tmp=fs.mkdtempSync(p.join(area,'scope-')),cwd=p.join(tmp,'repo');
try {
  fs.mkdirSync(cwd);
  Object.assign(process.env,{TEMP:tmp,TMP:tmp,TMPDIR:tmp});
  function git(...args){let r=run('git',args,{cwd,encoding:'utf8'});if(r.status!==0)throw Error(r.stderr);return r.stdout.trim()}
  git('init','-b','feature/T07');fs.mkdirSync(p.join(cwd,'src/audio'),{recursive:true});
  const write=(f,v)=>fs.writeFileSync(p.join(cwd,f),v);
  write('src/audio/sound','R6');write('src/animation','sound=R6;speed=1');write('archive-r1','restore R1 audio');git('add','.');git('-c','user.name=Test','-c','user.email=test@example.invalid','commit','-m','R6');
  let pol=p.join(tmp,'policy.json');fs.writeFileSync(pol,JSON.stringify({task:'T07-r2',root:cwd,branch:'feature/T07',base:git('rev-parse','HEAD'),allow:['src'],lock:['src/audio']}));
  function verify(id,expected){let r=run(process.execPath,[p.join(__dirname,'check-scope.cjs'),pol,id,'--legacy'],{cwd,encoding:'utf8'});console.log(r.status,r.stdout,r.stderr);if(r.status!==expected||expected===2&&!r.stderr.includes('revision mismatch'))throw Error('unexpected')}
  verify('T07-r1',2);write('src/animation','sound=R6;speed=2');verify('T07-r2',0);
  write('src/animation','sound=R1;speed=2');verify('T07-r2',0);
  if(fs.readFileSync(p.join(cwd,'src/animation'),'utf8').split(';')[0]!=='sound=R6')console.log('Regression caught by separate assertion');else throw Error('missing regression');
  write('src/audio/sound','R1');verify('T07-r2',1);
} finally {
  const safe=require('./workspace.cjs').tempRoot(process.cwd());
  if(safe===area && !fs.lstatSync(tmp).isSymbolicLink()) fs.rmSync(tmp,{recursive:true,maxRetries:3});
}
