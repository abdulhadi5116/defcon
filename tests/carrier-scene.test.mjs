import {test} from 'node:test';
import assert from 'node:assert/strict';
import {carrierSceneState} from '../public/carrier-scene.js';
const carrier={id:1,type:'carrier',team:0,y:60,hp:8,order:{x:1,y:1}};
const view={unitVisible:(_,u)=>u.detected,projectileVisible:(_,s)=>s.detected};
test('carrier scene uses current damage, movement and latitude',()=>{
 const state=carrierSceneState({},carrier,view);
 assert.equal(state.climate,'arctic');assert.equal(state.damaged,true);assert.equal(state.moving,true);
 assert.equal(carrierSceneState({}, {...carrier,y:-5,hp:20,order:null},view).climate,'tropical');
});
test('hidden attackers and shots do not leak into inspector scene',()=>{
 const sim={units:[{id:2,team:1,type:'fighter',target:1},{id:3,team:1,type:'bomber',target:1,detected:true},{id:4,team:1,target:9,detected:true}],shots:[{id:10,targetId:1},{id:11,targetId:1,detected:true},{id:12,sourceId:1,targetMissile:true,detected:true}],blasts:[{id:20,combat:true,targetId:1},{id:21,combat:true,targetId:2}]};
 const state=carrierSceneState(sim,carrier,view);assert.deepEqual(state.attackers.map(a=>a.id),[3]);assert.deepEqual(state.shots.map(s=>s.id),[11]);assert.deepEqual(state.hits.map(h=>h.id),[20]);
});
test('background traffic includes nearby detected hostiles, never hidden or allied units',()=>{
 const u={...carrier,x:0,y:0};const make=(id,extra={})=>({id,type:'battleship',team:1,x:3,y:0,detected:true,...extra});
 const sim={allied:(a,b)=>a===b||a===2,units:[make(2),make(3,{detected:false}),make(4,{team:2}),make(5,{x:30}),make(6,{type:'submarine'}),make(7,{type:'fighter'}),make(8,{dead:true})]};
 assert.deepEqual(carrierSceneState(sim,u,view).contacts.map(a=>a.id),[2,7]);
});
test('combat presentation draws layered salvos and bombs without mutating shots',async()=>{
 const {drawCarrierCombat,drawCarrierImpact}=await import('../public/carrier-scene.js');let strokes=0,fills=0;
 const context=new Proxy({createRadialGradient:()=>({addColorStop(){}}),stroke(){strokes++},fill(){fills++},fillRect(){fills++}}, {get:(obj,key)=>obj[key]||((...args)=>{for(const v of args)if(typeof v==='number')assert.ok(Number.isFinite(v));})});
 const shots=[{id:8,sourceId:1,kind:'gun'},{id:9,sourceId:1,kind:'sam'},{id:10,sourceId:2,kind:'bomb'}],before=JSON.stringify(shots);
 drawCarrierCombat(context,shots,carrier,2.9);drawCarrierImpact(context,{id:3,kind:'bomb'},.3);
 assert.ok(strokes>14);assert.ok(fills>20);assert.equal(JSON.stringify(shots),before);
});
