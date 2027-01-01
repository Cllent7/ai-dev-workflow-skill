'use strict';
const fs = require('node:fs'), path = require('node:path');
const {execFileSync} = require('node:child_process');
const {assert,paths,assignments,inside,norm} = require('./check-assignments.cjs');
const real = fs.realpathSync.native;
const oid = s => typeof s === 'string' && /^(?:[a-f0-9]{40}|[a-f0-9]{64})$/.test(s);
function git(root,...args) {
  return execFileSync('git',['-C',root,...args],{encoding:'utf8',maxBuffer:32*1024*1024,
    env:{...process.env,GIT_OPTIONAL_LOCKS:'0',GIT_LITERAL_PATHSPECS:args[0]==='check-ignore'?'0':'1'}}).trimEnd();
}
function repo(root, branch) {
  assert(path.isAbsolute(root) && real(root) === real(git(root,'rev-parse','--show-toplevel')), 'wrong root');
  assert(branch && branch !== 'HEAD' && git(root,'symbolic-ref','--short','HEAD') === branch, 'wrong branch');
}
function readState(md) {
  const matches = [...md.replace(/\r\n/g,'\n').matchAll(/^~~~workflow\n([\s\S]*?)\n~~~[ \t]*$/gm)];
  assert(matches.length === 1,'need one workflow block (legacy or ambiguous status)');
  const state = JSON.parse(matches[0][1]);
  assert(state.schema === 1 && /^[0-9a-f]{8}-(?:[0-9a-f]{4}-){3}[0-9a-f]{12}$/.test(state.projectId) &&
    state.projectId !== '00000000-0000-0000-0000-000000000000', 'invalid project identity or schema');
  return state;
}
function load(file) {
  assert(file && path.isAbsolute(file), 'use an absolute external policy path');
  const p = JSON.parse(fs.readFileSync(file,'utf8').replace(/^\uFEFF/,''));
  const rel = path.relative(real(p.root),real(file));
  assert(path.isAbsolute(rel) || rel.startsWith('..'+path.sep), 'policy inside candidate');
  if (p.schema !== undefined) {
    const {verify} = require('./workspace.cjs');
    verify(p.controlRoot,'control',file);
    verify(p.controlRoot,'candidates',p.root);
  }
  return p;
}
function check(p,id) {
  assert(p.schema === 1 && id === p.task && /^[A-Za-z0-9._-]+-r[1-9]\d*$/.test(id), 'task revision mismatch');
  assert(real(process.cwd()) === real(p.root),'wrong execution directory');
  repo(p.root,p.branch);
  repo(p.controlRoot,p.controlBranch);
  assert(real(p.root) !== real(p.controlRoot), 'use a separate authoritative checkout');
  assert(oid(p.controlHead) && oid(p.base),'full commits required');
  const official = (...args) => git(p.controlRoot,...args);
  assert(!official('ls-files','--','.ai-work'),'tracked workspace files');
  assert(official('check-ignore','--','.ai-work') === '.ai-work','workspace must be ignored');
  const candidate = (...args) => git(p.root,...args);
  const current = () => {
    assert(official('rev-parse','HEAD') === p.controlHead,'official revision moved');
    assert(!official('status','--porcelain','--untracked-files=no'),'uncommitted official changes');
  };
  current();
  const file = paths([p.status])[0];
  const active = readState(official('show',p.controlHead+':'+file));
  assert(active.projectId === p.projectId,'wrong official project');
  assert(active.task === id && ['authorized','running'].includes(active.state),'obsolete or inactive task');
  assert(typeof active.baseline === 'string' && active.baseline.trim() && active.baseline === p.baseline,'baseline mismatch');
  official('merge-base','--is-ancestor',p.base,p.controlHead);
  const head = candidate('rev-parse','HEAD');
  candidate('merge-base','--is-ancestor',p.base,head);
  assert(readState(candidate('show',p.base+':'+file)).projectId === p.projectId,'wrong candidate project');
  assert(!candidate('status','--porcelain','--',file) && !candidate('diff','--name-only',p.base,head,'--',file),
    'candidate changed status');
  paths(p.allow); paths(p.lock);
  assert(p.allow.length && p.lock.some(d => inside(norm(file),norm(d))), 'lock status path');
  if (p.assignments !== undefined || p.owner !== undefined) {
    assignments(p.assignments,p.lock);
    const person = p.assignments.find(x => x.owner === p.owner);
    assert(person && p.allow.every(s => person.write.some(d => inside(s,d))),'allow outside owner assignment');
  }
  current();
  return head;
}
module.exports = {load,check,readState};
if (require.main === module) {
  try {
    const p = load(process.argv[2]);
    console.log('LOCAL CONTEXT ONLY PASS',p.projectId,p.task,check(p,process.argv[3]));
  } catch (e) { console.error('CHECK INCOMPLETE',e.message); process.exitCode=2; }
}
