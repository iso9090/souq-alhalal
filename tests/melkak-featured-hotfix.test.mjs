import test from 'node:test';
import assert from 'node:assert/strict';
import {phase1Views} from '../melkak/phase1-views.js';
import * as model from '../melkak/production-model.js';
const request={id:'qa-request',type:'featured',listingId:'marketplace-outside-page',ownerUid:'qa-seller',status:'pending',featuredDurationDays:7,createdAt:Date.now()};
function views(){return phase1Views({s:{lang:'en'},store:{state:{services:[request],users:[],capabilities:{}}},countries:{},t:(ar,en)=>en,esc:String,icon:()=>'',actor:()=>({role:'super_admin'}),button:(label,action,attrs)=>`<button data-action="${action}" ${attrs}>${label}</button>`,date:x=>new Date(x).toISOString(),noData:String,asset:()=>'',link:(text)=>text});}
test('pending request remains visible when parent is outside bounded listings page',()=>{assert.match(views().featuredManagement([]),/qa-request/);assert.match(views().metrics([]),/Pending \(1\)/);});
test('durable decision notifications belong only to advertiser and change identity with status',()=>{assert.equal(typeof model.serviceNotifications,'function');const rows=[{...request,status:'approved'}];const own=model.serviceNotifications(rows,{uid:'qa-seller'});assert.equal(own.length,1);assert.equal(own[0].route,'manage/marketplace-outside-page');assert.equal(model.serviceNotifications(rows,{uid:'other'}).length,0);assert.notEqual(own[0].id,model.serviceNotifications([request],{uid:'boss',role:'super_admin'})[0].id);});

test('all and rejected tab counters count requests rather than only activated listings',()=>{assert.match(views().metrics([]),/All \(1\)/);});
