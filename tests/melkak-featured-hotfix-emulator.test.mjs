import {addAccountDeletionRules} from '../scripts/build-account-deletion-rules.mjs';
import fs from 'node:fs';
import test from 'node:test';
import assert from 'node:assert/strict';
import {initializeTestEnvironment,assertFails} from '@firebase/rules-unit-testing';
import * as sdk from 'firebase/firestore';
import {attachProductionServices} from '../melkak/production-services.js';
import {createProductionDatasource} from '../melkak/production-datasource.js';
if(process.env.FIRESTORE_EMULATOR_HOST!=='127.0.0.1:8080')throw Error('Emulator only');
sdk.setLogLevel('silent');
const env=await initializeTestEnvironment({projectId:'demo-melkak-featured-hotfix',firestore:{rules:addAccountDeletionRules(fs.readFileSync('melkak/firestore.transition.rules','utf8'),fs.readFileSync('melkak/firestore.proposed.rules','utf8'))}});
const countries={AE:{currency:'AED',dial:'971',regions:{Sharjah:['Dhaid']}}};
const actor=uid=>({uid,status:'active',ready:true,role:uid==='boss'?'super_admin':null,permissions:[]});
const auth=uid=>({state:{actor:actor(uid)},subscribe(fn){fn(this.state);return()=>{};}});
const db=uid=>env.authenticatedContext(uid,uid==='boss'?{admin:true}:{}).firestore();
const sellerDb=db('seller'),bossDb=db('boss');
const service=(database,uid)=>attachProductionServices({state:{listings:[],categories:[]},refresh:async()=>{}},{sdk,db:database,auth:auth(uid),config:{writesEnabled:true,modernCommercial:true},countries});
const seller=service(sellerDb,'seller'),boss=service(bossDb,'boss');
const draft={category:'cars',country:'AE',region:'Sharjah',city:'Dhaid',title:'QA vehicle',description:'Isolated emulator vehicle',price:100,images:['data:image/jpeg;base64,/9j/AA=='],attributes:{},contact:{phone:'+971500000000',call:true,whatsapp:false,showNumber:false,consent:true}};
const ref=(database,col,id)=>sdk.doc(database,col,id);
await env.withSecurityRulesDisabled(async c=>{await sdk.setDoc(ref(c.firestore(),'marketplaceCategories','cars'),{enabled:true});for(const uid of ['seller','boss','outsider'])await sdk.setDoc(ref(c.firestore(),'users',uid),{status:'active',name:'QA '+uid});await sdk.setDoc(ref(c.firestore(),'adminSecurity','config'),{enabled:true,superAdminUids:['boss']});});
const wait=async fn=>{for(let i=0;i<80;i++){if(fn())return;await new Promise(r=>setTimeout(r,100));}assert.ok(fn(),'live request did not arrive');};
test('isolated request lifecycle persists, prevents duplicates and enforces owner decisions',async()=>{
 const a=await seller.create(draft),r=await seller.requestService(a.id,'featured',null,{days:15});
 assert.equal((await sdk.getDoc(ref(sellerDb,'marketplaceRequests',r.id))).data().status,'pending');
 await assert.rejects(()=>seller.requestService(a.id,'featured'),{code:'DUPLICATE_PENDING'});
 await assert.rejects(()=>seller.approveService(r.id,'Unauthorized'),{code:'PERMISSION'});
 await assertFails(sdk.updateDoc(ref(sellerDb,'marketplaceRequests',r.id),{status:'approved',updatedAt:sdk.serverTimestamp()}));
 await boss.approveService(r.id,'QA approval');
 const listing=(await sdk.getDoc(ref(sellerDb,'marketplaceListings',a.sourceId))).data();assert.equal(listing.featured,true);assert.equal(listing.featuredDurationDays,15);
 const next=await seller.requestService(a.id,'featured');await boss.rejectService(next.id,'QA rejection');assert.equal((await sdk.getDoc(ref(sellerDb,'marketplaceRequests',next.id))).data().status,'rejected');
 assert.equal((await sdk.getDoc(ref(sellerDb,'marketplaceListings',a.sourceId))).data().title,'QA vehicle');
});
test('owner receives new pending requests without reload and advertiser receives decisions',async()=>{
 const owner=await createProductionDatasource({sdk,db:bossDb,auth:auth('boss'),countries,config:{modernCommercial:true,includeLegacy:false,readLimit:1}});
 const own=await createProductionDatasource({sdk,db:sellerDb,auth:auth('seller'),countries,config:{modernCommercial:true,includeLegacy:false}});
 try{await owner.loadAdmin();await own.loadOwn();const a=await seller.create(draft),r=await seller.requestService(a.id,'featured');await wait(()=>owner.state.services.some(x=>x.id===r.id)&&owner.state.listings.some(x=>x.id===a.id));await boss.rejectService(r.id,'QA rejected');await wait(()=>own.state.services.some(x=>x.id===r.id&&x.status==='rejected'));}finally{owner.dispose();own.dispose();}
});
test.after(async()=>{await env.cleanup();});


test('concurrent requests and direct duplicate batch cannot bypass pending lock',async()=>{
 const a=await seller.create(draft);const results=await Promise.allSettled([seller.requestService(a.id,'featured'),seller.requestService(a.id,'featured')]);assert.equal(results.filter(r=>r.status==='fulfilled').length,1);
 const batch=sdk.writeBatch(sellerDb),now=Date.now();batch.set(ref(sellerDb,'marketplaceRequests','forged-duplicate'),{type:'featured',ownerUid:'seller',listingId:a.sourceId,status:'pending',reason:'',featuredDurationDays:7,featuredStartAt:now,featuredEndAt:now+7*86400000,createdAt:sdk.serverTimestamp()});batch.update(ref(sellerDb,'marketplaceListings',a.sourceId),{hasHistory:true,historyRequestId:'forged-duplicate',pendingFeaturedRequestId:'forged-duplicate',updatedAt:sdk.serverTimestamp()});await assertFails(batch.commit());
});
test('unpaid record cannot activate and seller cannot invent payment confirmation',async()=>{
 const a=await seller.create(draft),r=await seller.requestService(a.id,'featured');await env.withSecurityRulesDisabled(async c=>sdk.updateDoc(ref(c.firestore(),'marketplaceRequests',r.id),{price:50,paymentRequired:true,paymentStatus:'unpaid'}));
 await assert.rejects(()=>boss.approveService(r.id,'QA unpaid'),{code:'PAYMENT_REQUIRED'});await assertFails(sdk.updateDoc(ref(sellerDb,'marketplaceRequests',r.id),{paymentStatus:'paid',updatedAt:sdk.serverTimestamp()}));assert.notEqual((await sdk.getDoc(ref(sellerDb,'marketplaceListings',a.sourceId))).data().featured,true);
});
test('request persists across datasource restart and other advertiser cannot read it',async()=>{
 const a=await seller.create(draft),r=await seller.requestService(a.id,'featured');await assertFails(sdk.getDoc(ref(db('outsider'),'marketplaceRequests',r.id)));
 const options={sdk,db:sellerDb,auth:auth('seller'),countries,config:{modernCommercial:true,includeLegacy:false}};
 for(let i=0;i<2;i++){const store=await createProductionDatasource(options);try{await store.loadOwn();assert.ok(store.state.services.some(x=>x.id===r.id));}finally{store.dispose();}}
});
test('Rules deny unpaid activation even when an owner bypasses the service handler',async()=>{
 const a=await seller.create(draft),r=await seller.requestService(a.id,'featured');await env.withSecurityRulesDisabled(async c=>sdk.updateDoc(ref(c.firestore(),'marketplaceRequests',r.id),{price:50,paymentRequired:true,paymentStatus:'unpaid'}));
 const batch=sdk.writeBatch(bossDb),now=Date.now();
 batch.update(ref(bossDb,'marketplaceRequests',r.id),{status:'approved',auditId:'unpaid-request-audit',updatedAt:sdk.serverTimestamp()});
 batch.update(ref(bossDb,'marketplaceListings',a.sourceId),{featured:true,featuredStatus:'approved',featuredRequestId:r.id,featuredDurationDays:7,featuredStartAt:now,featuredEndAt:now+7*86400000,hasHistory:true,auditId:'unpaid-listing-audit',updatedAt:sdk.serverTimestamp()});
 for(const [id,targetCollection,targetId,action]of [['unpaid-request-audit','marketplaceRequests',r.id,'service-approved'],['unpaid-listing-audit','marketplaceListings',a.sourceId,'featured-approved']])batch.set(ref(bossDb,'marketplaceAuditLogs',id),{actorUid:'boss',targetCollection,targetId,action,result:'approved',reason:'QA bypass attempt',timestamp:sdk.serverTimestamp()});
 await assertFails(batch.commit());assert.equal((await sdk.getDoc(ref(sellerDb,'marketplaceRequests',r.id))).data().status,'pending');
});


test('payment alone remains pending; only registered owner approval activates paid promotion',async()=>{
 const a=await seller.create(draft),r=await seller.requestService(a.id,'featured');
 await env.withSecurityRulesDisabled(async c=>sdk.updateDoc(ref(c.firestore(),'marketplaceRequests',r.id),{price:50,paymentRequired:true,paymentStatus:'paid'}));
 assert.equal((await sdk.getDoc(ref(sellerDb,'marketplaceRequests',r.id))).data().status,'pending');
 assert.notEqual((await sdk.getDoc(ref(sellerDb,'marketplaceListings',a.sourceId))).data().featured,true);
 const impostor=env.authenticatedContext('outsider',{admin:true}).firestore();
 await assertFails(sdk.updateDoc(ref(impostor,'marketplaceRequests',r.id),{status:'approved',updatedAt:sdk.serverTimestamp()}));
 await assertFails(sdk.updateDoc(ref(sellerDb,'marketplaceListings',a.sourceId),{featured:true,featuredStatus:'approved',updatedAt:sdk.serverTimestamp()}));
 await assertFails(sdk.updateDoc(ref(bossDb,'marketplaceListings',a.sourceId),{featured:true,featuredStatus:'approved',updatedAt:sdk.serverTimestamp()}));
 await boss.approveService(r.id,'QA paid owner approval');
 assert.equal((await sdk.getDoc(ref(sellerDb,'marketplaceRequests',r.id))).data().status,'approved');
 assert.equal((await sdk.getDoc(ref(sellerDb,'marketplaceListings',a.sourceId))).data().featured,true);
});

test('rejected first promotion stays non-sponsored and cannot later be approved',async()=>{
 const a=await seller.create(draft),r=await seller.requestService(a.id,'featured');
 await boss.rejectService(r.id,'QA reject first promotion');
 assert.equal((await sdk.getDoc(ref(sellerDb,'marketplaceRequests',r.id))).data().status,'rejected');
 assert.notEqual((await sdk.getDoc(ref(sellerDb,'marketplaceListings',a.sourceId))).data().featured,true);
 await assert.rejects(()=>boss.approveService(r.id,'QA rejected replay'),{code:'STATE'});
});
