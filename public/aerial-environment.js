import * as T from './generated/three.js';
import {Navigation} from './navigation.js';
import {navalRelativePose} from './carrier-scene.js';
export const terrainHeight=()=>.65;
// Retained polygons define the real coastline; surface detail is illustrative, not elevation data.
export class AerialEnvironment{
 constructor(scene,land){this.land=land?new Navigation(land):null;this.group=new T.Group();this.group.visible=false;scene.add(this.group);this.material=new T.MeshStandardMaterial({color:0x64724c,roughness:1,metalness:0});this.anchor=null;
  const canvas=document.createElement('canvas');canvas.width=canvas.height=128;const c=canvas.getContext('2d');for(let y=0;y<8;y++)for(let x=0;x<8;x++){const k=(x*13+y*7)%5;c.fillStyle=['#76815a','#687850','#7b7957','#51694c','#858160'][k];c.fillRect(x*16,y*16,16,16);c.strokeStyle='#9a94701a';c.strokeRect(x*16,y*16,16,16);}const tex=new T.CanvasTexture(canvas);tex.wrapS=tex.wrapT=T.RepeatWrapping;tex.colorSpace=T.SRGBColorSpace;this.surfaceTexture=tex;this.material.map=tex;
 }
 heightAt(unit){return this.land?.land(unit.x,unit.y)?terrainHeight():0;}
 update(unit){
  if(!this.land){this.group.visible=false;return;}this.group.visible=true;
  const dx=this.anchor?((unit.x-this.anchor.x+540)%360)-180:Infinity,dy=this.anchor?unit.y-this.anchor.y:Infinity;
  if(Math.hypot(dx,dy)>3||this.cold!==(Math.abs(unit.y)>=58))this.rebuild(unit);
  const p=navalRelativePose({...this.anchor,heading:Math.PI/2},unit);this.group.position.set(p.x,0,p.z);this.group.rotation.y=p.yaw;
 }
 rebuild(unit){
  this.anchor={x:unit.x,y:unit.y};this.cold=Math.abs(unit.y)>=58;this.material.color.setHex(this.cold?0xdce4df:0xb5bd91);this.material.map=this.cold?null:this.surfaceTexture;this.material.needsUpdate=true;
  for(const child of this.group.children)child.geometry.dispose();this.group.clear();
  for(const region of this.land.regions){
   if(region.maxY<this.anchor.y-14||region.minY>this.anchor.y+14)continue;
   if(![this.anchor.x,this.anchor.x-360,this.anchor.x+360].some(x=>region.maxX>=x-14&&region.minX<=x+14))continue;
   const points=ring=>ring.map(([x,y])=>new T.Vector2((((x-this.anchor.x+540)%360)-180)*32,(y-this.anchor.y)*32));
   const shape=new T.Shape(points(region.p[0]));for(const ring of region.p.slice(1))shape.holes.push(new T.Path(points(ring)));
   const geometry=new T.ShapeGeometry(shape);geometry.rotateX(-Math.PI/2);geometry.translate(0,.65,0);
   const pos=geometry.attributes.position,uv=geometry.attributes.uv;for(let i=0;i<pos.count;i++)uv.setXY(i,pos.getX(i)/100,pos.getZ(i)/100);
   const mesh=new T.Mesh(geometry,this.material);mesh.receiveShadow=true;this.group.add(mesh);
  }
 }
}
