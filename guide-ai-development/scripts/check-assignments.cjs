'use strict';
// Deliberately conservative across case-sensitive and insensitive clients.
const fs = require('node:fs');
const assert = (ok, message) => { if (!ok) throw Error(message); };
const norm = s => s.normalize('NFC').toLowerCase();
const inside = (a,b) => a === b || a.startsWith(b + '/');
function paths(list) {
  assert(Array.isArray(list), 'expected paths');
  for (const s of list) {
    assert(typeof s === 'string' && s && !/[\\:*?"<>|\x00-\x1f]/.test(s) &&
      s.split('/').every(x => x && !/[. ]$/.test(x) && norm(x) !== '.git'), 'unsafe path ' + s);
  }
  return list;
}
function assignments(list, lock = []) {
  assert(Array.isArray(list) && list.length, 'missing assignments');
  const owners = new Set(), claims = [];
  const blocked = paths(lock).map(norm);
  for (const {owner, write} of list) {
    assert(typeof owner === 'string' && owner.trim() === owner && owner && !owners.has(norm(owner)), 'invalid or duplicate owner');
    owners.add(norm(owner));
    for (const raw of paths(write)) {
      const name = norm(raw);
      assert(!blocked.some(b => inside(name,b)), 'locked path ' + raw);
      for (const [file, person] of claims) {
        if (person !== owner && (inside(name,file) || inside(file,name)))
          throw Error('write conflict: ' + person + ' / ' + owner + ' at ' + raw);
      }
      claims.push([name, owner]);
    }
  }
}
module.exports = {assignments, paths, inside, norm, assert};
if (require.main === module) {
  try {
    const p = JSON.parse(fs.readFileSync(process.argv[2], 'utf8').replace(/^\uFEFF/,''));
    assignments(p.assignments,p.lock);
    console.log('ASSIGNMENTS ONLY PASS');
  } catch (e) { console.error('CHECK INCOMPLETE',e.message); process.exitCode = 2; }
}
