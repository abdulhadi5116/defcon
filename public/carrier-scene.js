import {TYPES} from './engine.js';
// Presentation only: no scene event can alter simulation or expose hidden contacts.
export function carrierSceneState(sim,u,visibility){
 const shots=(sim.shots||[]).filter(s=>!s.dead&&!s.targetMissile&&(s.targetId===u.id||s.sourceId===u.id)&&visibility.projectileVisible(sim,s));
 const attackers=(sim.units||[]).filter(a=>!a.dead&&!a.landed&&a.team!==u.team&&(a.target===u.id||a.engageTargetId===u.id)&&visibility.unitVisible(sim,a));
 const hits=(sim.blasts||[]).filter(b=>b.combat&&!b.targetMissile&&b.targetId===u.id&&!b.miss);
 return {climate:Math.abs(u.y)>=58?'arctic':'tropical',moving:!!u.order||!!u.path?.length,damaged:u.hp<(u.maxHp??TYPES.carrier.hp)*.6,shots,attackers,hits};
}
export class CarrierScene{
 constructor(){this.images={};this.seen=new Set();this.pulses=[];this.unitId=null;this.node=null;}
 mount(host){
  if(!this.node){this.node=document.createElement('figure');this.node.className='carrier-scene';this.node.innerHTML='<canvas role="img" aria-label="Aircraft carrier at sea"></canvas><figcaption><span></span><small>Illustrated tactical view</small></figcaption>';this.canvas=this.node.querySelector('canvas');this.caption=this.node.querySelector('figcaption span');for(const key of ['carrier','tropical','arctic']){const img=new Image();img.src=`./assets/units/inspector/${key==='carrier'?'carrier-chase':key}.${key==='carrier'?'png':'jpg'}`;this.images[key]=img;}}
  if(this.node.parentNode!==host)host.replaceChildren(this.node);
 }
 draw(sim,u,visibility,now,reduced){
  const host=document.getElementById('carrier-scene-host');if(!host||!u||u.type!=='carrier')return;
  this.mount(host);if(!this.canvas.getClientRects().length||document.hidden)return;
  const state=carrierSceneState(sim,u,visibility),changed=this.unitId!==u.id;
  if(changed){this.unitId=u.id;this.seen.clear();this.pulses=[];}
  for(const hit of state.hits)if(!this.seen.has(hit.id)){this.seen.add(hit.id);if(!changed)this.pulses.push({at:now,id:hit.id});}
  // Keep only current event identities; old hits cannot grow a session-long cache.
  this.seen=new Set(state.hits.map(h=>h.id));this.pulses=this.pulses.filter(p=>now-p.at<1400);
  const battle=state.shots.length||state.attackers.length||this.pulses.length;
  const incoming=state.shots.some(s=>s.targetId===u.id)||state.attackers.length||this.pulses.length;
  this.caption.textContent=`${state.climate==='arctic'?'Arctic waters':'Open ocean'} · ${battle?(incoming?'Under fire':'Engaging'):state.damaged?'Hull damaged':state.moving?'Underway':'Holding station'}`;
  this.canvas.setAttribute('aria-label',`Carrier ${u.id}. ${this.caption.textContent}`);
  const w=480,h=300,dpr=Math.min(devicePixelRatio||1,2);if(this.canvas.width!==w*dpr){this.canvas.width=w*dpr;this.canvas.height=h*dpr;}
  const c=this.canvas.getContext('2d');c.setTransform(dpr,0,0,dpr,0,0);c.clearRect(0,0,w,h);const t=reduced?0:now/1000;
  if(this.climate!==state.climate){this.previousClimate=changed?null:this.climate;this.climate=state.climate;this.climateAt=now;}
  const bg=this.images[state.climate];c.fillStyle=state.climate==='arctic'?'#344b58':'#163f50';c.fillRect(0,0,w,h);
  if(bg.complete&&bg.naturalWidth){const scale=Math.max(w/bg.width,h/bg.height);c.drawImage(bg,(w-bg.width*scale)/2,(h-bg.height*scale)/2,bg.width*scale,bg.height*scale);c.save();c.beginPath();c.rect(0,0,w,88);c.clip();const skyScale=scale*1.04;c.drawImage(bg,(w-bg.width*skyScale)/2+Math.sin(t*.035)*6,(h-bg.height*scale)/2,bg.width*skyScale,bg.height*scale);c.restore();}
  if(this.previousClimate&&!reduced&&now-this.climateAt<1000){const previous=this.images[this.previousClimate];if(previous.complete&&previous.naturalWidth){const scale=Math.max(w/previous.width,h/previous.height);c.save();c.globalAlpha=1-(now-this.climateAt)/1000;c.drawImage(previous,(w-previous.width*scale)/2,(h-previous.height*scale)/2,previous.width*scale,previous.height*scale);c.restore();}}
  // Water flows out from the vanishing point; the chase camera keeps the hull centered.
  c.save();c.beginPath();c.rect(0,100,w,200);c.clip();
  for(let i=0;i<38;i++){const k=(i/38+t*(state.moving?.12:.012))%1,depth=k*k,y=100+depth*210;
   const lane=((i*137)%480-240)/240,x=240+lane*(30+depth*360)+Math.sin(t*.7+i)*depth*5;
   c.strokeStyle=`rgba(205,235,236,${.04+depth*.18})`;c.lineWidth=.4+depth*1.4;
   c.beginPath();c.moveTo(x-depth*14,y);c.quadraticCurveTo(x,y-2-depth*2,x+depth*14,y);c.stroke();}
  if(state.moving){for(const side of [-1,1]){c.beginPath();c.moveTo(240+side*24,230);c.quadraticCurveTo(240+side*40,260,240+side*85,310);c.strokeStyle='#d4e9e74a';c.lineWidth=8;c.stroke();}}
  c.restore();
  c.save();c.translate(240,199+Math.sin(t*1.2)*1.2);c.rotate(Math.sin(t*.6)*.004);const ship=this.images.carrier;if(ship.complete&&ship.naturalWidth){const scale=Math.min(155/ship.width,180/ship.height);c.drawImage(ship,-ship.width*scale/2,-ship.height*scale/2,ship.width*scale,ship.height*scale);}c.restore();
  if(state.damaged){for(let i=0;i<8;i++){const k=(t*.16+i/8)%1;c.fillStyle=`rgba(20,22,25,${.3*(1-k)})`;c.beginPath();c.ellipse(263+Math.sin(i)*4+k*18,186-k*96,7+k*16,9+k*20,0,0,Math.PI*2);c.fill();}}
  if(!reduced){
   for(let i=0;i<Math.min(8,state.attackers.length);i++){const a=state.attackers[i];if(!['fighter','bomber'].includes(a.type))continue;const x=45+((t*27+i*113)%390),y=48+i%3*22;c.save();c.translate(x,y);c.fillStyle='#bccbd2';c.beginPath();c.moveTo(-13,0);c.lineTo(10,-2);c.lineTo(3,-5);c.lineTo(0,-13);c.lineTo(-3,-4);c.lineTo(-12,-5);c.closePath();c.fill();c.restore();}
   state.shots.slice(0,24).forEach((s,i)=>{const k=(t*1.7+i*.31)%1,out=s.sourceId===u.id,x=out?260+(i%2?1:-1)*k*190:40+(1-k)*220,y=out?160-k*100:55+k*105;c.strokeStyle=s.kind==='gun'?'#ffe4a5':'#f4b58b';c.lineWidth=s.kind==='gun'?1:2;c.beginPath();c.moveTo(x-7,y-4);c.lineTo(x,y);c.stroke();});
   for(const p of this.pulses){const k=(now-p.at)/1400;c.fillStyle=`rgba(255,185,93,${(1-k)*.9})`;c.beginPath();c.arc(220+(p.id%5)*9,210,3+k*16,0,Math.PI*2);c.fill();}
   if(state.climate==='arctic'){c.fillStyle='#e5eff4a0';for(let i=0;i<26;i++)c.fillRect((i*83+t*9)%w,(i*43+t*17)%h,1.4,2);}
  }
  const shade=c.createLinearGradient(0,200,0,300);shade.addColorStop(0,'#08101800');shade.addColorStop(1,'#081018ce');c.fillStyle=shade;c.fillRect(0,200,w,100);
 }
}
