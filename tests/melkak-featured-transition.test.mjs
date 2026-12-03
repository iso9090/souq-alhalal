import fs from 'node:fs';
import test from 'node:test';
import assert from 'node:assert/strict';
import {execFileSync} from 'node:child_process';
import {initializeTestEnvironment, assertFails, assertSucceeds} from '@firebase/rules-unit-testing';
import * as sdk from 'firebase/firestore';
import {addAccountDeletionRules} from '../scripts/build-account-deletion-rules.mjs';

if (process.env.FIRESTORE_EMULATOR_HOST !== '127.0.0.1:8080') throw Error('Local emulator required');
sdk.setLogLevel('silent');
const rules = addAccountDeletionRules(fs.readFileSync('melkak/firestore.transition.rules','utf8'), fs.readFileSync('melkak/firestore.proposed.rules','utf8'));
const env = await initializeTestEnvironment({projectId:'demo-melkak-transition-proof',firestore:{rules}});
await env.clearFirestore();
const db = env.authenticatedContext('transition-seller').firestore();
const ref = (collection,id) => sdk.doc(db,collection,id);
await env.withSecurityRulesDisabled(async context => {
  const database=context.firestore();
  await sdk.setDoc(sdk.doc(database,'users','transition-seller'),{status:'active'});
  await sdk.setDoc(sdk.doc(database,'marketplaceCategories','cars'),{enabled:true});
  for(const id of ['legacy','modern']) await sdk.setDoc(sdk.doc(database,'marketplaceListings',id),{
    schemaVersion:1,ownerUid:'transition-seller',category:'cars',country:'AE',region:'Sharjah',city:'Dhaid',currency:'AED',
    title:'Transition test vehicle',description:'Isolated compatibility test',price:100,images:['data:image/jpeg;base64,/9j/AA=='],attributes:{},
    contact:{phone:'+971500000000',call:true,whatsapp:false,showNumber:false,consent:true},status:'active',hasHistory:false,
    createdAt:sdk.serverTimestamp(),updatedAt:sdk.serverTimestamp()
  });
});
// Reproduce the old linkedRequest transaction's exact write shape, with an optional new lock.
function request(listingId,id,type='featured',lock=false) {
  const batch=sdk.writeBatch(db),now=Date.now();
  batch.set(ref('marketplaceRequests',id),{type,ownerUid:'transition-seller',listingId,status:'pending',reason:'',createdAt:sdk.serverTimestamp(),
    ...(type==='featured'?{featuredDurationDays:7,featuredStartAt:now,featuredEndAt:now+7*86400000}:{})});
  batch.update(ref('marketplaceListings',listingId),{hasHistory:true,historyRequestId:id,updatedAt:sdk.serverTimestamp(),...(lock?{pendingFeaturedRequestId:id}:{})});
  return batch.commit();
}
test('old request shape is rejected atomically by candidate rules, with no orphan request',async()=>{
  await assertFails(request('legacy','old-featured'));
  await env.withSecurityRulesDisabled(async context=>{
    assert.equal((await sdk.getDoc(sdk.doc(context.firestore(),'marketplaceRequests','old-featured'))).exists(),false);
    assert.equal((await sdk.getDoc(sdk.doc(context.firestore(),'marketplaceListings','legacy'))).data().hasHistory,false);
  });
});
test('new request persists pending; legacy bump overwrites history but cannot bypass persistent lock',async()=>{
  await assertSucceeds(request('modern','new-featured','featured',true));
  await assertSucceeds(request('modern','legacy-bump','bump'));
  const listing=(await sdk.getDoc(ref('marketplaceListings','modern'))).data();
  assert.equal(listing.historyRequestId,'legacy-bump');
  assert.equal(listing.pendingFeaturedRequestId,'new-featured');
  assert.equal((await sdk.getDoc(ref('marketplaceRequests','new-featured'))).data().status,'pending');
  await assertFails(request('modern','duplicate','featured',true));
  assert.notEqual(listing.featured,true);
});
test('published baseline rejects new lock writes but permits duplicate legacy pending requests',async()=>{
  const baseline=execFileSync('git',['show','cb15cbc:melkak/firestore.transition.rules'],{encoding:'utf8'});
  const oldEnv=await initializeTestEnvironment({projectId:'demo-melkak-old-transition-proof',firestore:{rules:baseline}});
  try {
    await oldEnv.clearFirestore();
    const oldDb=oldEnv.authenticatedContext('transition-seller').firestore();
    await oldEnv.withSecurityRulesDisabled(async context=>{
      await sdk.setDoc(sdk.doc(context.firestore(),'users','transition-seller'),{status:'active'});
      await sdk.setDoc(sdk.doc(context.firestore(),'marketplaceCategories','cars'),{enabled:true});
      const original=(await sdk.getDoc(ref('marketplaceListings','legacy'))).data();
      await sdk.setDoc(sdk.doc(context.firestore(),'marketplaceListings','baseline'),original);
    });
    const send=async(id,withLock)=>{
      const batch=sdk.writeBatch(oldDb),now=Date.now();
      batch.set(sdk.doc(oldDb,'marketplaceRequests',id),{type:'featured',ownerUid:'transition-seller',listingId:'baseline',status:'pending',reason:'',featuredDurationDays:7,featuredStartAt:now,featuredEndAt:now+7*86400000,createdAt:sdk.serverTimestamp()});
      batch.update(sdk.doc(oldDb,'marketplaceListings','baseline'),{hasHistory:true,historyRequestId:id,updatedAt:sdk.serverTimestamp(),...(withLock?{pendingFeaturedRequestId:id}:{})});
      return batch.commit();
    };
    await assertFails(send('modern-on-old',true));
    await assertSucceeds(send('legacy-first',false));
    await assertSucceeds(send('legacy-second',false));
    for(const id of ['legacy-first','legacy-second'])assert.equal((await sdk.getDoc(sdk.doc(oldDb,'marketplaceRequests',id))).data().status,'pending');
  } finally {await oldEnv.cleanup();}
});
test.after(async()=>{await env.cleanup();});
