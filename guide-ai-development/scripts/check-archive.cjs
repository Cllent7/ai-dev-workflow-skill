'use strict';
// No network, configuration discovery or repository access. Validate a supplied mapping.
const {paths,assert,norm} = require('./check-assignments.cjs');
function target(config,sourceId,stage,expectedId) {
  assert(typeof sourceId==='string' && /^[0-9a-f]{8}-(?:[0-9a-f]{4}-){3}[0-9a-f]{12}$/.test(sourceId) &&
    sourceId !== '00000000-0000-0000-0000-000000000000' && sourceId===expectedId,'project mismatch');
  assert(config.mode==='github-private' && config.requirePrivate===true && config.allowedProjects?.includes(sourceId)
    && Array.isArray(config.allowedProjects),'not allowed');
  const folder = config.projectFolders?.[sourceId];
  paths([folder,stage,config.projectsDir]);
  assert(!folder.includes('/') && !stage.includes('/'),'expected single folder and stage');
  for (const [id,name] of Object.entries(config.projectFolders)) {
    assert(id === sourceId || norm(name)!==norm(folder),'ambiguous folder');
  }
  return config.projectsDir + '/' + folder + '/' + stage + '.md';
}
module.exports = {target};
