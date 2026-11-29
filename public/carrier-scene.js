import {TYPES,distance} from './engine.js';
// Presentation only: no scene event can alter simulation or expose hidden contacts.
export function carrierSceneState(sim,u,visibility){
 const shots=(sim.shots||[]).filter(s=>!s.dead&&!s.targetMissile&&(s.targetId===u.id||s.sourceId===u.id)&&visibility.projectileVisible(sim,s));
 const attackers=(sim.units||[]).filter(a=>!a.dead&&!a.landed&&a.team!==u.team&&(a.target===u.id||a.engageTargetId===u.id)&&visibility.unitVisible(sim,a));
 const contacts=(sim.units||[]).filter(a=>!a.dead&&!a.landed&&a.team!==u.team&&!(sim.allied?.(a.team,u.team))&&['carrier','battleship','fighter','bomber'].includes(a.type)&&visibility.unitVisible(sim,a)&&distance(a,u)<=18).sort((a,b)=>distance(a,u)-distance(b,u)).slice(0,8);
 const hits=(sim.blasts||[]).filter(b=>b.combat&&!b.targetMissile&&b.targetId===u.id&&!b.miss);
 return {climate:Math.abs(u.y)>=58?'arctic':'tropical',moving:!!u.order||!!u.path?.length,damaged:u.hp<(u.maxHp??TYPES.carrier.hp)*.6,shots,attackers,contacts,hits};
}
export class CarrierScene{
 constructor(){this.node=null;this.view=null;this.loading=false;this.failed=false;}
 draw(sim,u,visibility,now,reduced){
  const host=document.getElementById('carrier-scene-host');if(!host||!u||u.type!=='carrier')return;
  if(!this.node){this.node=document.createElement('figure');this.node.className='carrier-scene';}
  if(this.node.parentNode!==host)host.replaceChildren(this.node);
  if(!this.node.getClientRects().length||document.hidden)return;
  if(!this.view&&!this.loading&&!this.failed){
   this.loading=true;
   import('./carrier-3d.js').then(({NavalInspector})=>{this.view=new NavalInspector(this.node);}).catch(error=>{this.failed=true;this.node.textContent='3D view unavailable on this device.';console.warn('Naval inspector:',error.message);}).finally(()=>{this.loading=false;});
  }
  this.view?.draw(carrierSceneState(sim,u,visibility),u,sim,now,reduced);
 }
}
