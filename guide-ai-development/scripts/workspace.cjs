'use strict';
const fs = require('node:fs'), path = require('node:path');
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
function budget({work,free}, extra=0, backup=0) {
  if (![extra,backup].every(v=>Number.isSafeInteger(v) && v>=0)) throw Error('expected nonnegative MiB');
  const peak = work + extra*MiB;
  const diskShort = Math.max(0,(extra+backup)*MiB-free);
  const over = Math.max(0,peak-1024*MiB);
  return {peak,diskShort,over,warn:peak>=500*MiB,stop:diskShort>0 || over>0};
}
module.exports = {verify,tempRoot,measure,budget};
if (require.main === module) {
  try {
    const args = process.argv.slice(2);
    if (args.length>2 || args.some(s=>!/^\d+$/.test(s))) throw Error('usage: workspace.cjs [workMiB [backupMiB]]');
    const usage = measure(process.cwd()), plan = budget(usage,...args.map(Number));
    console.log(JSON.stringify({unit:'bytes',...usage,...plan}));
    if (plan.stop) process.exitCode=1;
  } catch (e) { console.error(e.message); process.exitCode=2; }
}
