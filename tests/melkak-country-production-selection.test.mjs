import test from 'node:test';
import assert from 'node:assert/strict';
import {phase1Views} from '../melkak/phase1-views.js';

async function harness(preview, run) {
 const previous=globalThis.document, handlers=new Map();
 globalThis.document={addEventListener:(name,fn)=>{const list=handlers.get(name)||[];list.push(fn);handlers.set(name,list);},querySelector:()=>null};
 const s={country:'AE',city:'Old city',hero:2,page:3,lang:'en'},calls=[],renders=[];
 const rows=['AE','SA','EG','OM','JO','MA'].map(country=>({id:country+'-listing',country}));
 const store={state:{ads:[],listings:[rows[0]]},async refreshPublic(filters){calls.push(filters);store.state.listings=rows.filter(row=>row.country===filters.country);}};
 const context={s,store,countries:{},preview,render:()=>renders.push(store.state.listings.filter(row=>row.country===s.country).map(row=>row.id)),actor:()=>({}),can:()=>false};
 try{
  phase1Views(context).bind();
  const select=async id=>{const el={dataset:{action:'world-country',id}};const target={closest:selector=>selector==='[data-action]'?el:null};for(const handler of handlers.get('click')||[])await handler({target,preventDefault(){}});};
  await run({s,store,calls,renders,select});
 }finally{if(previous===undefined)delete globalThis.document;else globalThis.document=previous;}
}

test('production country selector loads the selected country instead of retaining a bounded previous-country result',async()=>{
 await harness(false,async({s,calls,renders,select})=>{await select('SA');assert.deepEqual(calls,[{country:'SA',category:''}]);assert.deepEqual(renders.at(-1),['SA-listing']);assert.equal(s.city,'');assert.equal(s.hero,0);assert.equal(s.page,1);});
});
test('each of the six homepage country choices requests its own data window',async()=>{
 await harness(false,async({calls,renders,select})=>{for(const country of ['AE','SA','EG','OM','JO','MA']){await select(country);assert.deepEqual(calls.at(-1),{country,category:''});assert.deepEqual(renders.at(-1),[country+'-listing']);}});
});
test('local preview country selection stays local and never invokes the production reader',async()=>{
 await harness(true,async({s,calls,select})=>{await select('SA');assert.equal(s.country,'SA');assert.deepEqual(calls,[]);});
});
