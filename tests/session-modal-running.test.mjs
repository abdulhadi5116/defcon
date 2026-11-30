import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import vm from 'node:vm';
const source=readFileSync(new URL('../public/app.js',import.meta.url),'utf8');
const capture=source.match(/function captureSession\(\)\{[^\n]+\}/)[0];
function running({activeModal=null,resumeAfterModal=false,running=true}={}){
 const context={activeModal,resumeAfterModal,sim:{running},snapshotSimulation:s=>({...s}),settings:{},audioIntent:false,renderer:{layers:{},gridMode:'degree',width:100,height:100,unproject:()=>({x:0,y:0}),zoom:1,selectedCity:null},speed:1,selectedId:null};
 return vm.runInNewContext(capture+';captureSession().sim.running',context);
}
test('starting Battle Lab before the dialog close event does not save a paused session',()=>assert.equal(running({activeModal:'lab-dialog'}),true));
test('capturing a running live game with a dialog open preserves running state',()=>assert.equal(running({activeModal:'settings-dialog'}),true));
test('a dialog that temporarily paused a local game saves its intended running state',()=>assert.equal(running({activeModal:'settings-dialog',resumeAfterModal:true,running:false}),true));
test('an explicitly paused game remains paused when captured',()=>assert.equal(running({activeModal:'settings-dialog',running:false}),false));
