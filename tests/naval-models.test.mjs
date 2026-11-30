import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import {makeAircraft,makeWarship,makeSubmarine} from '../public/naval-models.js';
test('3D contact models have finite geometry and bounded mesh counts',()=>{
 for(const model of [makeAircraft(),makeAircraft(true),makeWarship(false),makeSubmarine()]){let meshes=0;model.traverse(o=>{if(!o.isMesh)return;meshes++;for(const x of o.geometry.attributes.position.array)assert.ok(Number.isFinite(x));});assert.ok(meshes>=3&&meshes<30);}
});
test('carrier and aircraft GLBs are self-contained for private hosting',async()=>{
 for(const type of ['carrier','fighter','bomber']){const b=await readFile(new URL('../public/assets/units/3d/'+type+'.glb',import.meta.url));assert.equal(b.toString('ascii',0,4),'glTF');const json=JSON.parse(b.subarray(20,20+b.readUInt32LE(12)));assert.ok(json.meshes.length>0);for(const buffer of json.buffers)assert.equal(buffer.uri,undefined);for(const image of json.images||[])assert.equal(image.uri,undefined);}
});

test('bomber has a distinct broad-wing geometry instead of a scaled fighter',()=>{
 const fighter=makeAircraft(),bomber=makeAircraft(true);assert.equal(bomber.scale.x,1);assert.notEqual(fighter.children.length,bomber.children.length);
});
