import {test} from 'node:test';
import assert from 'node:assert/strict';
import {carrierSceneState,navalRelativePose,navalProjectileProgress} from '../public/carrier-scene.js';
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
test('background traffic includes visible allies and enemies, excluding hidden contacts',()=>{
 const u={...carrier,x:0,y:0};const make=(id,extra={})=>({id,type:'battleship',team:1,x:3,y:0,detected:true,...extra});
 const sim={allied:(a,b)=>a===b||a===2,units:[make(2),make(3,{detected:false}),make(4,{team:2}),make(5,{x:40}),make(6,{type:'submarine'}),make(7,{type:'fighter'}),make(8,{dead:true})]};
 assert.deepEqual(carrierSceneState(sim,u,view).contacts.map(a=>a.id),[2,4,7]);
});

test('scene bearing follows observer course, including dateline wrap',()=>{
 const east=navalRelativePose({x:10,y:0,heading:0},{x:0,y:0,heading:0});assert.equal(east.x,0);assert.ok(east.z< -100);
 const right=navalRelativePose({x:1,y:0,heading:0},{x:0,y:0,heading:Math.PI/2});assert.ok(Math.abs(right.x-32)<1e-9);assert.ok(Math.abs(right.z)<1e-9);
 const wrap=navalRelativePose({x:-179,y:0},{x:179,y:0,heading:0});assert.equal(wrap.z,-64);
});
test('selected left fleet member sees members to its right and ahead-right',()=>{
 const own={id:1,type:'carrier',team:0,x:-1,y:0,heading:Math.PI/2,fleetId:5};
 const right={id:2,type:'battleship',team:0,x:0,y:0,heading:Math.PI/2,fleetId:5,detected:true};
 const ahead={...right,id:3,y:1};const sim={units:[own,right,ahead],shots:[],blasts:[]};const state=carrierSceneState(sim,own,view);
 assert.deepEqual(state.contacts.map(a=>a.id),[2,3]);assert.equal(navalRelativePose(right,own).x,32);const p=navalRelativePose(ahead,own);assert.ok(p.x>0&&p.z<0);
});
test('visible local combat includes allies attacking enemies without revealing unknown targets',()=>{
 const own={...carrier,x:0,y:0};const units=[{id:2,type:'fighter',team:0,x:1,y:0,detected:true},{id:3,type:'bomber',team:1,x:2,y:0,detected:true}];
 const shots=[{id:10,sourceId:2,targetId:3,detected:true},{id:11,sourceId:2,targetId:9,detected:true}];assert.deepEqual(carrierSceneState({units,shots},own,view).shots.map(s=>s.id),[10]);
});

test('compressed map positions retain distinct fleet formation slots',()=>{
 const own={x:0,y:0,heading:0,fleetId:3,formationSlot:0},member={x:0,y:.02,fleetId:3,formationSlot:1};
 const p=navalRelativePose(member,own);assert.ok(Math.hypot(p.x,p.z)>30);
});

test('damage condition uses selected ship type HP',()=>{
 assert.equal(carrierSceneState({}, {...carrier,type:'submarine',hp:10},view).damaged,false);
 assert.equal(carrierSceneState({}, {...carrier,type:'submarine',hp:4},view).damaged,true);
});

test('missile progress follows simulation distance instead of replaying launches',()=>{
 const shot={travelled:2,x:2,y:0,tx:10,ty:0};assert.equal(navalProjectileProgress(shot,20),.2);assert.equal(navalProjectileProgress({...shot,travelled:8,x:8},.1),.8);
});

test('destroyed subjects disappear and stop emitting damage smoke or wakes while background contacts remain',()=>{
 for(const type of ['carrier','battleship','submarine','fighter','bomber']){
  const u={...carrier,type,x:0,y:0,dead:true,hp:0,path:[{x:1,y:0}]};
  const contact={id:2,type:'fighter',team:0,x:1,y:0,detected:true};
  const state=carrierSceneState({units:[u,contact]},u,view);
  assert.equal(state.destroyed,true);assert.equal(state.damaged,false);assert.equal(state.moving,false);assert.deepEqual(state.contacts,[contact]);
  assert.equal(carrierSceneState({}, {...u,dead:false},view).destroyed,false);
 }
});
test('nuclear impacts reach the inspector only for the selected subject or visible contacts',()=>{const u={...carrier,x:0,y:0,dead:true};const sim={time:12,units:[],blasts:[{nuclear:true,x:0,y:0,age:2,impacts:[{unitId:u.id},{unitId:99}]}]};const hits=carrierSceneState(sim,u,view).hits;assert.equal(hits.length,1);assert.equal(hits[0].kind,'nuclear');assert.equal(hits[0].targetId,u.id);sim.time+=.25;sim.blasts[0].age+=.25;assert.equal(carrierSceneState(sim,u,view).hits[0].id,hits[0].id);});
