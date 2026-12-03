import fs from 'node:fs';import path from 'node:path';import {addAccountDeletionRules} from './build-account-deletion-rules.mjs';
const out=process.argv[2];if(!out||!path.isAbsolute(out))throw Error('Absolute external output directory required');
const mode=process.argv[3]||'--mode=active';if(!['--mode=active','--mode=maintenance'].includes(mode)||process.argv.length>4)throw Error('Expected --mode=active or --mode=maintenance');
const root=process.cwd();if(path.resolve(out)===root||path.resolve(out).startsWith(root+path.sep))throw Error('Keep candidate Rules outside public site');
fs.mkdirSync(out,{recursive:true});let rules=addAccountDeletionRules(fs.readFileSync('melkak/firestore.transition.rules','utf8'),fs.readFileSync('melkak/firestore.proposed.rules','utf8'));
const gate='function mkSponsoredRequestsOpen(){return true;}';if(rules.split(gate).length!==2||!rules.includes("(d.type!='featured'||mkSponsoredRequestsOpen())"))throw Error('Sponsored gate missing or ambiguous');
if(mode==='--mode=maintenance')rules=rules.replace(gate,'function mkSponsoredRequestsOpen(){return false;}');
if(!rules.includes('match /marketplaceAccountDeletionRequests/')||!rules.includes('pendingFeaturedRequestId'))throw Error('Required protection missing');
fs.writeFileSync(path.join(out,'firestore.rules'),rules);fs.copyFileSync('melkak/firestore.indexes.json',path.join(out,'firestore.indexes.json'));fs.writeFileSync(path.join(out,'firebase.json'),JSON.stringify({firestore:{rules:'firestore.rules',indexes:'firestore.indexes.json'}},null,2));console.log('Prepared composed candidate only; no deployment: '+out);
