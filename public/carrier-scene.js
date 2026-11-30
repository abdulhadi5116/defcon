import {TYPES,distance,fleetOffset} from './engine.js';
// Presentation only: no scene event can alter simulation or expose hidden contacts.
export function carrierSceneState(sim,u,visibility){
 const supported=a=>['carrier','battleship','fighter','bomber','silo','airbase','radar'].includes(a.type)||a.type==='submarine'&&(a.team===u.team||sim.allied?.(a.team,u.team)||a.mode==='launch');
 const sameFleet=a=>u.fleetId!=null&&a.fleetId===u.fleetId;
 const engaging=a=>a.target===u.id||a.engageTargetId===u.id;
 const contacts=(sim.units||[]).filter(a=>a.id!==u.id&&!a.dead&&!a.landed&&supported(a)&&visibility.unitVisible(sim,a)&&distance(a,u)<=30).sort((a,b)=>Number(sameFleet(b))-Number(sameFleet(a))||Number(engaging(b))-Number(engaging(a))||distance(a,u)-distance(b,u)).slice(0,14);
 const ids=new Set([u.id,...contacts.map(a=>a.id)]);
 const shots=(sim.shots||[]).filter(s=>!s.dead&&!s.targetMissile&&visibility.projectileVisible(sim,s)&&(s.targetId===u.id||s.sourceId===u.id||ids.has(s.sourceId)&&ids.has(s.targetId)));
 const attackers=(sim.units||[]).filter(a=>!a.dead&&!a.landed&&a.team!==u.team&&engaging(a)&&visibility.unitVisible(sim,a));
 const nuclearHits=(sim.blasts||[]).filter(b=>b.nuclear).flatMap(b=>(b.impacts||[]).filter(hit=>ids.has(hit.unitId)).map(hit=>({id:-(Math.round((sim.time-b.age)*4)*100000+hit.unitId+1),targetId:hit.unitId,kind:'nuclear'})));
 const hits=[...nuclearHits,...(sim.blasts||[]).filter(b=>b.combat&&!b.targetMissile&&ids.has(b.targetId)&&!b.miss)];
 return {destroyed:!!u.dead,climate:Math.abs(u.y)>=58?'arctic':'tropical',moving:!u.dead&&(TYPES[u.type]?.domain==='air'?!u.landed:!!u.order||!!u.path?.length),damaged:!u.dead&&u.hp<(u.maxHp??TYPES[u.type]?.hp??TYPES.carrier.hp)*.6,shots,attackers,contacts,hits,formationAngle:sim.fleets?.find(f=>f.id===u.fleetId)?.formationAngle||0};
}
// Preserve bearings and near-fleet spacing; compress only far distances toward the horizon.
export function navalRelativePose(contact,observer,formationAngle=0){
 let dx=((contact.x-observer.x+540)%360)-180,dy=contact.y-observer.y;
 if(observer.fleetId!=null&&contact.fleetId===observer.fleetId&&Number.isFinite(observer.formationSlot)&&Number.isFinite(contact.formationSlot)){
  const a=fleetOffset(observer.formationSlot,6,formationAngle),b=fleetOffset(contact.formationSlot,6,formationAngle),fx=b.x-a.x,fy=b.y-a.y;
  if(Math.hypot(dx,dy)<Math.hypot(fx,fy)*.55){dx=fx;dy=fy;}
 }
 const heading=observer.heading||0,d=Math.hypot(dx,dy);
 const radius=d<=3?d*32:96+Math.log1p((d-3)/3)*100,scale=d>0?radius/d:0;
 return {x:(Math.sin(heading)*dx-Math.cos(heading)*dy)*scale,z:-(Math.cos(heading)*dx+Math.sin(heading)*dy)*scale,yaw:(contact.heading??heading)-heading};
}
export function navalProjectileProgress(shot,visualAge){
 if([shot.travelled,shot.x,shot.y,shot.tx,shot.ty].every(Number.isFinite)){
  const remaining=distance(shot,{x:shot.tx,y:shot.ty});return Math.min(1,shot.travelled/Math.max(.001,shot.travelled+remaining));
 }
 return Math.min(1,visualAge*.5);
}
export function inspectorAltitude(unit){return unit.landed?1:unit.type==='fighter'?52:unit.type==='bomber'?72:0;}
export function aircraftBank(previous,heading,dt){if(!(dt>0))return 0;return Math.max(-.65,Math.min(.65,Math.atan2(Math.sin(heading-previous),Math.cos(heading-previous))/dt*.65));}
export function aircraftWeaponOffset(kind,id){
 const drop=['bomb','depthcharge'].includes(kind);return {x:drop||kind==='gun'?0:id%2?1.3:-1.3,y:-.3,z:drop?0:kind==='gun'?-2.4:-.8};
}
export class CarrierScene{
 constructor(){this.node=null;this.view=null;this.loading=false;this.failed=false;}
 draw(sim,u,visibility,now,reduced){
  const host=document.getElementById('carrier-scene-host');if(!host||!u||!['sea','air'].includes(TYPES[u.type]?.domain))return;
  if(!this.node){this.node=document.createElement('figure');this.node.className='carrier-scene';}
  if(this.node.parentNode!==host)host.replaceChildren(this.node);
  if(!this.node.getClientRects().length||document.hidden)return;
  if(!this.view&&!this.loading&&!this.failed){
   this.loading=true;
   import('./carrier-3d.js').then(({NavalInspector})=>{this.view=new NavalInspector(this.node,{land:visibility.land,initialType:u.type});}).catch(error=>{this.failed=true;this.node.textContent='3D view unavailable on this device.';console.warn('Naval inspector:',error.message);}).finally(()=>{this.loading=false;});
  }
  this.view?.draw(carrierSceneState(sim,u,visibility),u,sim,now,reduced);
 }
}
