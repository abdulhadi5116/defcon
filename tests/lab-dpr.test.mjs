import {test} from 'node:test';import assert from 'node:assert/strict';
import {Simulation} from '../public/engine.js';import {snapshotSimulation,restoreSimulation} from '../public/save-state.js';import {cityLabelVisible} from '../public/renderer.js';
const save=s=>({version:1,sim:snapshotSimulation(s),preferences:{volume:0,music:0,difficulty:'standard'},view:{speed:1,gridMode:'degree',zoom:1,focus:{x:0,y:0}}});
test('every Battle Lab unit/control configuration includes one persistent DPR city target',()=>{
 for(const left of ['radar','silo','airbase','fighter','bomber','battleship','carrier','submarine','fleet','nuclear','population'])for(const labControl of ['ai','manual']){
  const s=new Simulation({mode:'lab',left,right:'radar',count:2,labControl}),cities=s.cities.filter(c=>c.name==='Gedung DPR');assert.equal(cities.length,1);const c=cities[0];assert.equal(c.x,106.8456);assert.equal(c.y,-6.2088);assert.ok(cityLabelVisible(c,1));assert.ok(c.pop>0);s.ensureLabCity();assert.equal(s.cities.filter(entry=>entry.name===c.name).length,1);
 }
});
test('DPR target receives ordinary city impact and radiation damage and retains it through reload',()=>{
 const s=new Simulation({mode:'lab',left:'nuclear',right:'radar',count:1}),city=s.cities.find(c=>c.name==='Gedung DPR');s.detonate({team:0,tx:city.x,ty:city.y});assert.ok(city.impactLoss>0);s.advanceRadiation(60);assert.ok(city.radiationLoss>0);const restored=restoreSimulation(save(s));assert.deepEqual(restored.cities.find(c=>c.name===city.name),city);
});
test('older Battle Lab sessions acquire DPR without resetting their other cities',()=>{
 const s=new Simulation({mode:'lab',left:'nuclear',right:'population',count:1});s.cities=s.cities.filter(c=>c.name!=='Gedung DPR');s.cities[0].pop-=1;const restored=restoreSimulation(save(s));assert.equal(restored.cities.length,s.cities.length+1);assert.deepEqual(restored.cities.slice(0,3),s.cities);
});
