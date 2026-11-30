import test from 'node:test';
import assert from 'node:assert/strict';
import {Simulation} from '../public/engine.js';
import {snapshotSimulation,restoreSimulation} from '../public/save-state.js';
function arena(){const s=new Simulation({mode:'lab',left:'nuclear',right:'population',count:1});s.ai=()=>{};s.started=true;return s;}
test('population Lab stages real cities and shares the gameplay impact/radiation engine',()=>{const lab=arena();assert.equal(lab.cities.length,4);assert.equal(lab.factions[1].territory,'europe');assert.ok(lab.cities.every(c=>c.team===1&&c.initial>0));assert.equal(lab.cities.filter(c=>c.name!=='Gedung DPR').reduce((sum,c)=>sum+c.pop,0),100);const city=lab.cities[1],before=city.pop;lab.detonate({team:0,tx:city.x,ty:city.y});assert.ok(city.impactLoss>0);assert.equal(city.pop,before-city.impactLoss);assert.equal(city.radiationLoss||0,0);assert.ok(city.fallout.length);lab.running=true;for(let i=0;i<60;i++)lab.tick(1);assert.ok(city.radiationLoss>0);assert.ok(city.pop<before-city.impactLoss);assert.ok(Math.abs(lab.losses[1]-city.impactLoss-city.radiationLoss)<1e-8);assert.ok(Math.abs(lab.inflicted[0][1]-lab.losses[1])<1e-8);});
test('fallout survives reload and advances identically after restoring a session',()=>{const a=arena(),city=a.cities[0];a.detonate({team:0,tx:city.x,ty:city.y});const snapshot={version:1,sim:snapshotSimulation(a),preferences:{volume:0,music:0,difficulty:'standard'},view:{speed:1,gridMode:'degree',zoom:2,focus:{x:0,y:0}}};const b=restoreSimulation(snapshot);a.running=b.running=true;a.ai=b.ai=()=>{};for(let i=0;i<1300;i++){a.tick(1);b.tick(1);}assert.deepEqual(a.cities,b.cities);assert.deepEqual(a.losses,b.losses);assert.deepEqual(a.inflicted,b.inflicted);assert.equal(a.cities[0].fallout.length,0);});
test('blast records survivor and destroyed status for impacted installations',()=>{const s=arena(),target=s.add('airbase',1,0,48);for(let i=1;i<=2;i++){s.detonate({team:0,tx:0,ty:48});const hit=s.blasts.findLast(b=>b.nuclear).impacts.find(v=>v.unitId===target.id);assert.equal(target.hp,20-i*10);assert.equal(hit.destroyed,i===2);assert.equal(target.dead,i===2);}});
test('radiation is paused with the simulation and never produces negative population after repeated impacts',()=>{const s=arena(),c=s.cities[0];for(let i=0;i<8;i++)s.detonate({team:0,tx:c.x,ty:c.y});const pop=c.pop;s.tick(1);assert.equal(c.pop,pop);s.running=true;for(let i=0;i<400;i++)s.tick(1);assert.ok(c.pop>=0);assert.ok(s.losses[1]<=100);assert.ok(Math.abs(c.initial-c.pop-c.impactLoss-c.radiationLoss)<1e-8);});

test('identical population strikes and radiation produce identical outcomes in Lab and gameplay',()=>{const lab=arena(),war=arena();war.mode='war';for(const sim of [lab,war]){const c=sim.cities[1];sim.detonate({team:0,tx:c.x,ty:c.y});sim.running=true;for(let i=0;i<310;i++)sim.tick(1);}assert.deepEqual(lab.cities,war.cities);assert.deepEqual(lab.losses,war.losses);assert.deepEqual(lab.inflicted,war.inflicted);});

test('fallout has a long exponential tail and is independent of integration step',()=>{
 const make=()=>{const s=arena(),city=s.cities[0];s.detonate({team:0,tx:city.x,ty:city.y});return {s,city};};
 const {s,city}=make(),before=city.pop;
 s.advanceRadiation(180);const first=before-city.pop;
 const middle=city.pop;s.advanceRadiation(180);
 assert.ok(first>0&&middle-city.pop<first);
 assert.ok(city.fallout.length>0);
 const a=make(),b=make();a.s.advanceRadiation(600);for(let i=0;i<600;i++)b.s.advanceRadiation(1);
 assert.ok(Math.abs(a.city.pop-b.city.pop)<1e-8);
 assert.ok(a.city.fallout.length>0);
});

test('legacy fallout adopts the longer duration once without duplicating exposure',()=>{
 const s=arena(),city=s.cities[0];
 city.fallout=[{remaining:1,duration:300,sourceTeam:0}];
 s.advanceRadiation(1);
 assert.equal(city.fallout[0].duration,1199);
 assert.equal(city.fallout[0].halfLife,180);
 s.advanceRadiation(1);
 assert.equal(city.fallout[0].duration,1198);
 assert.ok(city.fallout[0].remaining<1);
});

test('longer fallout preserves total casualties while tapering toward expiry',()=>{
 const s=arena(),city=s.cities[0];
 s.detonate({team:0,tx:city.x,ty:city.y});
 const exposure=city.fallout.reduce((sum,dose)=>sum+dose.remaining,0);
 s.advanceRadiation(1200);
 assert.ok(Math.abs(city.radiationLoss-exposure)<1e-8);
 assert.equal(city.fallout.length,0);
});
