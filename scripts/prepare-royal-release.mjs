import fs from 'node:fs';import path from 'node:path';import {addAccountDeletionRules} from './build-account-deletion-rules.mjs';
const out=process.argv[2];if(!out||!path.isAbsolute(out))throw Error('Absolute external output directory required');
const root=process.cwd();if(path.resolve(out).startsWith(root+path.sep))throw Error('Keep candidate Rules outside public site');
fs.mkdirSync(out,{recursive:true});const rules=addAccountDeletionRules(fs.readFileSync('melkak/firestore.transition.rules','utf8'),fs.readFileSync('melkak/firestore.proposed.rules','utf8'));
if(!rules.includes('match /marketplaceAccountDeletionRequests/')||!rules.includes('pendingFeaturedRequestId'))throw Error('Required protection missing');
fs.writeFileSync(path.join(out,'firestore.rules'),rules);fs.copyFileSync('melkak/firestore.indexes.json',path.join(out,'firestore.indexes.json'));fs.writeFileSync(path.join(out,'firebase.json'),JSON.stringify({firestore:{rules:'firestore.rules',indexes:'firestore.indexes.json'}},null,2));console.log('Prepared composed candidate only; no deployment: '+out);
