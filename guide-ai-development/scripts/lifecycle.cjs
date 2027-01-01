'use strict';
const fs = require('node:fs'), path = require('node:path');
const defaults = require('../assets/lifecycle.example.json');
const MiB = 1024 ** 2;
function requireValid(ok, label) {
  if (!ok) throw Error('invalid '+label);
}
function limits(input={}) {
  requireValid(input && typeof input==='object' && !Array.isArray(input) &&
    Object.keys(input).every(k=>Object.hasOwn(defaults,k)), 'lifecycle settings');
  const cfg={...defaults,...input};
  const count=n=>Number.isSafeInteger(n) && n>=0;
  for (const key of ['projectTargetMiB','projectReviewMiB','workWarnMiB','workLimitMiB'])
    requireValid(count(cfg[key]) && cfg[key]>0 && Number.isSafeInteger(cfg[key]*MiB),key);
  requireValid(cfg.projectTargetMiB<=cfg.projectReviewMiB && cfg.workWarnMiB<=cfg.workLimitMiB,'budget order');
  requireValid(count(cfg.reviewDays),'reviewDays');
  const range=cfg.videoRange;
  requireValid(Array.isArray(range) && range.length===2 && range.every(count) && range[0]<=range[1],'videoRange');
  return cfg;
}
function settings(base,inspect) {
  const file=path.join(base,'.ai-lifecycle.json'), device=fs.statSync(base).dev;
  let input={};
  if (fs.lstatSync(file,{throwIfNoEntry:false})) {
    const s=inspect(file,device);
    requireValid(s.isFile() && s.nlink===1 && s.size<=65536,'settings file');
    input=JSON.parse(fs.readFileSync(file,'utf8').replace(/^\uFEFF/,''));
  }
  const cfg=limits(input);
  if (cfg.archiveDir!==null) {
    requireValid(typeof cfg.archiveDir==='string','archiveDir');
    let dir=base;
    for (const part of cfg.archiveDir.split('/')) {
      requireValid(part && !/[\\:*?"<>|\x00-\x1f]|[. ]$/.test(part) &&
        !/^(\.ai-work|\.git|\.ai-lifecycle\.json)$/i.test(part) &&
        !/^(con|prn|aux|nul|com[1-9]|lpt[1-9])(\.|$)/i.test(part),'archiveDir');
      dir=path.join(dir,part);
      if (fs.lstatSync(dir,{throwIfNoEntry:false}))
        requireValid(inspect(dir,device).isDirectory(),'archive directory');
    }
  }
  return cfg;
}
function review(last,days,today=new Date()) {
  if (last===undefined) return days===0 ? 'disabled' : 'unrecorded';
  requireValid(typeof last==='string' && /^\d{4}-\d{2}-\d{2}$/.test(last),'review date');
  const stamp=Date.parse(last);
  const now=Date.UTC(today.getFullYear(),today.getMonth(),today.getDate());
  requireValid(stamp<=now && new Date(stamp).toISOString().slice(0,10)===last,'review date');
  return !days ? 'disabled' : now-stamp>=days*86400000 ? 'due' : 'current';
}
function project(base,usage,cfg,inspect,last) {
  const device=fs.statSync(base).dev;
  function size(file) {
    const stat=inspect(file,device);
    if (stat.isFile()) return stat.size;
    let bytes=0;
    for (const name of fs.readdirSync(file)) bytes+=size(path.join(file,name));
    return bytes;
  }
  const entries=[];
  let git=0, formal=0;
  for (const name of fs.readdirSync(base)) {
    if (name==='.ai-work') continue;
    requireValid(name.toLowerCase()!=='.ai-work','workspace casing');
    const bytes=size(path.join(base,name));
    if (name==='.git') git=bytes;
    else { formal+=bytes; entries.push({name,bytes}); }
  }
  return {formal,git,total:formal+git+usage.work+usage.backups,
    largest:entries.sort((a,b)=>b.bytes-a.bytes).slice(0,5),
    aboveTarget:formal>cfg.projectTargetMiB*MiB,reviewSpace:formal>cfg.projectReviewMiB*MiB,
    documents:review(last,cfg.reviewDays),settings:cfg};
}
module.exports={limits,settings,review,project};
