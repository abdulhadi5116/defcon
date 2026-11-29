import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import {makeAircraft,makeWarship} from '../public/naval-models.js';
test('3D contact models have finite geometry and bounded mesh counts',()=>{
 for(const model of [makeAircraft(),makeAircraft(true),makeWarship(false)]){let meshes=0;model.traverse(o=>{if(!o.isMesh)return;meshes++;for(const x of o.geometry.attributes.position.array)assert.ok(Number.isFinite(x));});assert.ok(meshes>3&&meshes<30);}
});
test('carrier GLB is self-contained for private hosting',async()=>{
 const b=await readFile(new URL('../public/assets/units/3d/carrier.glb',import.meta.url));assert.equal(b.toString('ascii',0,4),'glTF');const json=JSON.parse(b.subarray(20,20+b.readUInt32LE(12)));assert.ok(json.meshes.length>0);for(const buffer of json.buffers)assert.equal(buffer.uri,undefined);for(const image of json.images||[])assert.equal(image.uri,undefined);
});
