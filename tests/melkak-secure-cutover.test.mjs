import {addAccountDeletionRules} from '../scripts/build-account-deletion-rules.mjs';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import {execFileSync} from 'node:child_process';
import test from 'node:test';
import assert from 'node:assert/strict';
import {initializeTestEnvironment,assertFails} from '@firebase/rules-unit-testing';
import * as sdk from 'firebase/firestore';
import {attachProductionServices} from '../melkak/production-services.js';
import {createProductionDatasource} from '../melkak/production-datasource.js';
if(process.env.FIRESTORE_EMULATOR_HOST!=='127.0.0.1:8080')throw Error('Emulator only');
sdk.setLogLevel('silent');
const output=fs.mkdtempSync(path.join(os.tmpdir(),'melkak-cutover-'));
execFileSync(process.execPath,['scripts/prepare-royal-release.mjs',path.join(output,'active'),'--mode=active']);
const activeRules=fs.readFileSync(path.join(output,'active','firestore.rules'),'utf8');
execFileSync(process.execPath,['scripts/prepare-royal-release.mjs',output,'--mode=maintenance']);
const maintenanceRules=fs.readFileSync(path.join(output,'firestore.rules'),'utf8');
const env=await initializeTestEnvironment({projectId:'demo-melkak-secure-cutover',firestore:{rules:addAccountDeletionRules(fs.readFileSync('melkak/firestore.transition.rules','utf8'),fs.readFileSync('melkak/firestore.proposed.rules','utf8'))}});
await env.clearFirestore();
const countries={AE:{currency:'AED',dial:'971',regions:{Sharjah:['Dhaid']}}};
const actor=uid=>({uid,status:'active',ready:true,role:uid==='boss'?'super_admin':null,permissions:[]});
const auth=uid=>({state:{actor:actor(uid)},subscribe(fn){fn(this.state);return()=>{};}});
const db=uid=>env.authenticatedContext(uid,uid==='boss'?{admin:true}:{}).firestore();
const sellerDb=db('seller'),bossDb=db('boss');
const service=(database,uid)=>attachProductionServices({state:{listings:[],categories:[{id:'jobs',enabled:true}]},refresh:async()=>{}},{sdk,db:database,auth:auth(uid),config:{writesEnabled:true,modernCommercial:true},countries});
const seller=service(sellerDb,'seller'),boss=service(bossDb,'boss');
const draft={category:'cars',country:'AE',region:'Sharjah',city:'Dhaid',title:'QA vehicle',description:'Isolated emulator vehicle',price:100,images:['data:image/jpeg;base64,/9j/AA=='],attributes:{},contact:{phone:'+971500000000',call:true,whatsapp:false,showNumber:false,consent:true}};
const ref=(database,col,id)=>sdk.doc(database,col,id);
await env.withSecurityRulesDisabled(async c=>{await sdk.setDoc(ref(c.firestore(),'marketplaceCategories','cars'),{enabled:true});for(const uid of ['seller','boss','outsider'])await sdk.setDoc(ref(c.firestore(),'users',uid),{status:'active',name:'QA '+uid});await sdk.setDoc(ref(c.firestore(),'adminSecurity','config'),{enabled:true,superAdminUids:['boss']});});
const wait=async fn=>{for(let i=0;i<80;i++){if(fn())return;await new Promise(r=>setTimeout(r,100));}assert.ok(fn(),'live request did not arrive');};

const environments=[];
async function switchRules(rules){environments.push(await initializeTestEnvironment({projectId:'demo-melkak-secure-cutover',firestore:{rules}}));}
test('maintenance, activation and secure rollback rehearsal',async t=>{
 await t.test('generator rejects unknown modes and alters only the sponsored creation gate',()=>{
   assert.throws(()=>execFileSync(process.execPath,['scripts/prepare-royal-release.mjs',path.join(output,'invalid'),'--mode=unsafe'],{stdio:'pipe'}));
   assert.equal(maintenanceRules.replace('function mkSponsoredRequestsOpen(){return false;}','function mkSponsoredRequestsOpen(){return true;}'),activeRules);
   assert.match(maintenanceRules,/match \/marketplaceAccountDeletionRequests\//);
 });
 const original=await seller.create(draft),pending=await seller.requestService(original.id,'featured');
 const unpaidListing=await seller.create(draft),unpaid=await seller.requestService(unpaidListing.id,'featured');
 await env.withSecurityRulesDisabled(async c=>sdk.updateDoc(ref(c.firestore(),'marketplaceRequests',unpaid.id),{price:50,paymentRequired:true,paymentStatus:'unpaid'}));
 await switchRules(maintenanceRules);
 await t.test('new client and direct modern creation denied during maintenance',async()=>{
   const a=await seller.create(draft);
   await assert.rejects(()=>seller.requestService(a.id,'featured'),{code:'permission-denied'});
 });
 await t.test('legacy client shape cannot bypass maintenance',async()=>{
   const a=await seller.create(draft),batch=sdk.writeBatch(sellerDb),now=Date.now();
   batch.set(ref(sellerDb,'marketplaceRequests','legacy-maintenance'),{type:'featured',ownerUid:'seller',listingId:a.sourceId,status:'pending',reason:'',featuredDurationDays:7,featuredStartAt:now,featuredEndAt:now+604800000,createdAt:sdk.serverTimestamp()});
   batch.update(ref(sellerDb,'marketplaceListings',a.sourceId),{hasHistory:true,historyRequestId:'legacy-maintenance',updatedAt:sdk.serverTimestamp()});await assertFails(batch.commit());
 });
 await t.test('owner decisions remain available and unpaid approval stays blocked',async()=>{
   const batch=sdk.writeBatch(bossDb),now=Date.now();
   batch.update(ref(bossDb,'marketplaceRequests',unpaid.id),{status:'approved',auditId:'unpaid-request-audit',updatedAt:sdk.serverTimestamp()});
   batch.update(ref(bossDb,'marketplaceListings',unpaidListing.sourceId),{featured:true,featuredStatus:'approved',featuredRequestId:unpaid.id,featuredDurationDays:7,featuredStartAt:now,featuredEndAt:now+604800000,hasHistory:true,auditId:'unpaid-listing-audit',updatedAt:sdk.serverTimestamp()});
   for(const [id,targetCollection,targetId,action]of [['unpaid-request-audit','marketplaceRequests',unpaid.id,'service-approved'],['unpaid-listing-audit','marketplaceListings',unpaidListing.sourceId,'featured-approved']])batch.set(ref(bossDb,'marketplaceAuditLogs',id),{actorUid:'boss',targetCollection,targetId,action,result:'approved',reason:'QA bypass attempt',timestamp:sdk.serverTimestamp()});
   await assertFails(batch.commit());
   await assertFails(sdk.updateDoc(ref(sellerDb,'marketplaceRequests',pending.id),{status:'approved',updatedAt:sdk.serverTimestamp()}));
   await boss.approveService(pending.id,'QA maintenance approval');
   await assert.rejects(()=>boss.approveService(unpaid.id,'QA unpaid approval'),{code:'PAYMENT_REQUIRED'});
   await boss.rejectService(unpaid.id,'QA maintenance rejection');
   assert.equal((await sdk.getDoc(ref(sellerDb,'marketplaceRequests',pending.id))).data().status,'approved');
   assert.equal((await sdk.getDoc(ref(sellerDb,'marketplaceRequests',unpaid.id))).data().status,'rejected');
 });
 await t.test('free ads, bump and free Jobs remain available',async()=>{
   const a=await seller.create(draft);await seller.requestService(a.id,'bump');
   await boss.configureCategory('jobs',{enabled:true,order:10,featured:false,icon:'computer'});
   const job=await seller.create({...draft,category:'jobs',price:0,images:[],attributes:{jobType:'vacancy',profession:'technology'}});
   assert.equal((await sdk.getDoc(ref(sellerDb,'marketplaceListings',job.sourceId))).data().price,0);
   await assert.rejects(()=>seller.requestService(job.id,'featured'),{code:'CATEGORY'});
 });
 await switchRules(activeRules);
 const a=await seller.create(draft);let created;
 await t.test('active rules allow one of two concurrent requests only',async()=>{
   const results=await Promise.allSettled([seller.requestService(a.id,'featured'),seller.requestService(a.id,'featured')]);
   assert.equal(results.filter(r=>r.status==='fulfilled').length,1);created=results.find(r=>r.status==='fulfilled').value;
 });
 await switchRules(maintenanceRules);
 await t.test('rollback blocks creation and preserves existing request and lock',async()=>{
   const b=await seller.create(draft);await assert.rejects(()=>seller.requestService(b.id,'featured'),{code:'permission-denied'});
   assert.equal((await sdk.getDoc(ref(sellerDb,'marketplaceListings',a.sourceId))).data().pendingFeaturedRequestId,created.id);
   assert.equal((await sdk.getDoc(ref(sellerDb,'marketplaceRequests',created.id))).data().status,'pending');
   await boss.rejectService(created.id,'QA rollback rejection');
 });
});
test.after(async()=>{for(const e of environments)await e.cleanup();await env.cleanup();});
