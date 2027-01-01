'use strict';
const fs = require('node:fs'), path = require('node:path');
const {limits,settings,project} = require('./lifecycle.cjs');
const real = fs.realpathSync.native, MiB = 1024 ** 2;
function rootOf(root) {
  const base = real(root);
  if (base.toLowerCase().split(path.sep).join('/').includes('/.ai-work/candidates/'))
    throw Error('nested workspace root');
  return base;
}
function inspect(file, device) {
  const stat = fs.lstatSync(file);
  if (stat.isSymbolicLink() || stat.dev !== device || path.relative(file,real(file)) ||
      !(stat.isFile() || stat.isDirectory())) throw Error('unsafe workspace path: '+file);
  return stat;
}
// Each selection is a single direct child. Never create a path during inspection.
function verify(root, group, file) {
  const base = rootOf(root), device = fs.statSync(base).dev;
  const area = path.join(base,'.ai-work'), dir = path.join(area,group);
  if (!path.isAbsolute(file) || path.relative(dir,path.dirname(file)) || !path.basename(file))
    throw Error('outside '+group);
  inspect(area,device); inspect(dir,device);
  const stat = inspect(file,device);
  if (group === 'control' ? !stat.isFile() || stat.nlink !== 1 : !stat.isDirectory())
    throw Error('invalid '+group+' entry');
}
function tempRoot(root) {
  const base = rootOf(root), device = fs.statSync(base).dev;
  let dir = base;
  for (const part of ['.ai-work','temp']) {
    dir = path.join(dir,part);
    try { fs.mkdirSync(dir); } catch (e) { if (e.code !== 'EEXIST') throw e; }
    if (!inspect(dir,device).isDirectory()) throw Error('invalid temp directory');
  }
  return dir;
}
function measure(root) {
  const base = rootOf(root), device = fs.statSync(base).dev, disk = fs.statfsSync(base);
  const area = path.join(base,'.ai-work'), result = {work:0,backups:0,free:disk.bavail*disk.bsize};
  function visit(file,depth,key) {
    const stat = inspect(file,device);
    if (stat.isFile()) {
      if (!depth) throw Error('invalid workspace');
      result[key] += stat.size;
    } else for (const name of fs.readdirSync(file)) {
      visit(path.join(file,name),depth+1,!depth && name === 'backups' ? 'backups' : key);
    }
  }
  if (fs.lstatSync(area,{throwIfNoEntry:false})) visit(area,0,'work');
  return result;
}
function budget({work,free}, extra=0, backup=0, cfg=limits()) {
  if (![extra,backup].every(v=>Number.isSafeInteger(v) && Number.isSafeInteger(v*MiB) && v>=0)) throw Error('expected nonnegative MiB');
  const peak = work + extra*MiB;
  const diskShort = Math.max(0,(extra+backup)*MiB-free);
  const over = Math.max(0,peak-cfg.workLimitMiB*MiB);
  return {peak,diskShort,over,warn:peak>=cfg.workWarnMiB*MiB,stop:diskShort>0 || over>0};
}
function report(root, args=[]) {
  const base=rootOf(root), cfg=settings(base,inspect);
  let full=false, last;
  const values=[];
  for (let i=0;i<args.length;i++) {
    const arg=args[i];
    if (arg==='--project' && !full) full=true;
    else if (arg==='--last-review' && last===undefined && i+1<args.length) last=args[++i];
    else if (/^\d+$/.test(arg) && values.length<2) values.push(Number(arg));
    else throw Error('usage: workspace.cjs [workMiB [backupMiB]] [--project [--last-review YYYY-MM-DD]]');
  }
  if (!full && last!==undefined) throw Error('review requires --project');
  const usage=measure(base), plan=budget(usage,values[0],values[1],cfg);
  const result={unit:'bytes',...usage,...plan};
  if (full) result.project=project(base,usage,cfg,inspect,last);
  return result;
}
module.exports = {verify,tempRoot,measure,budget,report};
if (require.main === module) {
  try {
    const result=report(process.cwd(),process.argv.slice(2));
    console.log(JSON.stringify(result));
    if (result.stop) process.exitCode=1;
  } catch (e) { console.error(e.message); process.exitCode=2; }
}
