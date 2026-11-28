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
 constructor(){this.images={};this.seen=new Set();this.pulses=[];this.unitId=null;this.node=null;}
 mount(host){
  if(!this.node){this.node=document.createElement('figure');this.node.className='carrier-scene';this.node.innerHTML='<canvas role="img" aria-label="Aircraft carrier at sea"></canvas>';this.canvas=this.node.querySelector('canvas');for(const key of ['carrier','tropical','arctic','enemy-ship','enemy-plane']){const img=new Image();img.src=`./assets/units/inspector/${key==='carrier'?'carrier-chase':key}.${['tropical','arctic'].includes(key)?'jpg':'png'}`;this.images[key]=img;}}
  if(this.node.parentNode!==host)host.replaceChildren(this.node);
 }
 draw(sim,u,visibility,now,reduced){
  const host=document.getElementById('carrier-scene-host');if(!host||!u||u.type!=='carrier')return;
  this.mount(host);if(!this.canvas.getClientRects().length||document.hidden)return;
  const state=carrierSceneState(sim,u,visibility),changed=this.unitId!==u.id;
  if(changed){this.unitId=u.id;this.seen.clear();this.pulses=[];}
  for(const hit of state.hits)if(!this.seen.has(hit.id)){this.seen.add(hit.id);if(!changed)this.pulses.push({at:now,id:hit.id,kind:hit.kind});}
  // Keep only current event identities; old hits cannot grow a session-long cache.
  this.seen=new Set(state.hits.map(h=>h.id));this.pulses=this.pulses.filter(p=>now-p.at<2600);
  this.canvas.setAttribute('aria-label',`Carrier ${u.id} at sea${state.damaged?', damaged':''}${state.hits.length?', taking fire':''}`);
  const w=480,h=300,dpr=Math.min(devicePixelRatio||1,2);if(this.canvas.width!==w*dpr){this.canvas.width=w*dpr;this.canvas.height=h*dpr;}
  const c=this.canvas.getContext('2d');c.setTransform(dpr,0,0,dpr,0,0);c.clearRect(0,0,w,h);const t=reduced?0:now/1000;
  if(this.climate!==state.climate){this.previousClimate=changed?null:this.climate;this.climate=state.climate;this.climateAt=now;}
  const bg=this.images[state.climate];c.fillStyle=state.climate==='arctic'?'#344b58':'#163f50';c.fillRect(0,0,w,h);
  if(bg.complete&&bg.naturalWidth){const scale=Math.max(w/bg.width,h/bg.height);c.drawImage(bg,(w-bg.width*scale)/2,(h-bg.height*scale)/2,bg.width*scale,bg.height*scale);c.save();c.beginPath();c.rect(0,0,w,88);c.clip();const skyScale=scale*1.04;c.drawImage(bg,(w-bg.width*skyScale)/2+Math.sin(t*.035)*6,(h-bg.height*scale)/2,bg.width*skyScale,bg.height*scale);c.restore();}
  if(this.previousClimate&&!reduced&&now-this.climateAt<1000){const previous=this.images[this.previousClimate];if(previous.complete&&previous.naturalWidth){const scale=Math.max(w/previous.width,h/previous.height);c.save();c.globalAlpha=1-(now-this.climateAt)/1000;c.drawImage(previous,(w-previous.width*scale)/2,(h-previous.height*scale)/2,previous.width*scale,previous.height*scale);c.restore();}}
  // Animate the actual sea texture in perspective bands, not just lines over a still image.
  if(bg.complete&&bg.naturalWidth&&!reduced){
   const scale=Math.max(w/bg.width,h/bg.height),left=(w-bg.width*scale)/2,top=(h-bg.height*scale)/2;
   c.save();c.beginPath();c.rect(0,100,w,200);c.clip();
   for(let y=100;y<h;y+=3){const depth=(y-100)/200,flow=t*(state.moving?18:6)*depth;
    const offset=Math.sin(y*.095-t*1.7)*depth*4+Math.sin(y*.04+t*.7)*depth*3;
    const sy=Math.max(0,Math.min(bg.height-5,(y-top+Math.sin(flow*.11+y*.04)*depth*3)/scale));
    c.drawImage(bg,0,sy,bg.width,4/scale,left-5+offset,y,bg.width*scale+10,4);
   }c.restore();
  }
  c.save();c.beginPath();c.rect(0,100,w,200);c.clip();
  for(let i=0;i<65;i++){const k=(i/65+t*(state.moving?.09:.028))%1,depth=k*k,y=100+depth*210;
   const lane=((i*137)%480-240)/240,x=240+lane*(30+depth*360)+Math.sin(t*1.2+i)*depth*9;
   c.strokeStyle=`rgba(205,235,236,${.05+depth*.27})`;c.lineWidth=.4+depth*1.8;
   c.beginPath();c.moveTo(x-depth*22,y);c.bezierCurveTo(x-depth*8,y-depth*4,x+depth*8,y+depth*2,x+depth*22,y-depth);c.stroke();}
  if(state.moving){for(const side of [-1,1])for(let j=0;j<7;j++){
   const k=(t*.45+j/7)%1;c.beginPath();c.moveTo(240+side*(20+k*12),226+k*12);
   c.quadraticCurveTo(240+side*(35+k*28),260+k*20,240+side*(55+k*50),310);
   c.strokeStyle=`rgba(222,241,238,${.25*(1-k)})`;c.lineWidth=2+k*4;c.stroke();}}
  c.restore();
  // Only real nearby, detected contacts are staged as background actors.
  for(const a of state.contacts){
   const air=['fighter','bomber'].includes(a.type),img=this.images[air?'enemy-plane':'enemy-ship'];
   if(!img.complete||!img.naturalWidth)continue;
   const travel=(t*(air?38:5)+a.id*71)%(w+160)-80;
   const x=a.id%2?travel:w-travel,y=air?44+(a.id%3)*22:116+(a.id%3)*15;
   const width=air?(a.type==='bomber'?105:80):95,height=width*img.height/img.width;
   c.save();c.translate(x,y+Math.sin(t+a.id)*(air?5:1));if(a.id%2)c.scale(-1,1);if(air)c.rotate(Math.sin(t*.65+a.id)*.09);
   if(!air){c.strokeStyle='#c4e2df88';c.lineWidth=2;c.beginPath();c.moveTo(8,3);c.lineTo(width*.85,4);c.stroke();}
   c.drawImage(img,-width/2,-height,width,height);c.restore();
  }
  c.save();c.translate(240,199+Math.sin(t*1.2)*1.2);c.rotate(Math.sin(t*.6)*.004);const ship=this.images.carrier;if(ship.complete&&ship.naturalWidth){const scale=Math.min(155/ship.width,180/ship.height);c.drawImage(ship,-ship.width*scale/2,-ship.height*scale/2,ship.width*scale,ship.height*scale);}c.restore();
  if(state.damaged){for(let i=0;i<8;i++){const k=(t*.16+i/8)%1;c.fillStyle=`rgba(20,22,25,${.3*(1-k)})`;c.beginPath();c.ellipse(263+Math.sin(i)*4+k*18,186-k*96,7+k*16,9+k*20,0,0,Math.PI*2);c.fill();}}
  if(!reduced){
   drawCarrierCombat(c,state.shots,u,t);
   for(const p of this.pulses)drawCarrierImpact(c,p,(now-p.at)/1000);
   if(state.climate==='arctic'){c.fillStyle='#e5eff4a0';for(let i=0;i<26;i++)c.fillRect((i*83+t*9)%w,(i*43+t*17)%h,1.4,2);}
  }

 }
}

export function drawCarrierImpact(c,p,age){
 const x=218+(p.id%5)*10,y=211+(p.id%3)*13,heavy=['bomb','torpedo','depthcharge'].includes(p.kind),power=heavy?1.4:1;
 c.save();
 // Multiple rolling fire lobes, a white-hot core, then dark rising debris smoke.
 for(let i=0;i<9;i++){const delay=i*.025,k=Math.max(0,age-delay);if(k>.75||age<delay)continue;
  const angle=i*2.4,r=(10+k*42)*power,px=x+Math.cos(angle)*k*24,py=y+Math.sin(angle)*k*15-k*18;
  const fire=c.createRadialGradient(px,py,0,px,py,r);fire.addColorStop(0,`rgba(255,248,204,${1-k/.8})`);fire.addColorStop(.22,`rgba(255,186,65,${.9*(1-k/.8)})`);fire.addColorStop(.58,`rgba(231,75,18,${.7*(1-k/.8)})`);fire.addColorStop(1,'rgba(99,30,9,0)');c.fillStyle=fire;c.fillRect(px-r,py-r,r*2,r*2);
 }
 for(let i=0;i<22;i++){const angle=i*2.399+p.id,speed=20+(i*17)%60,k=Math.min(age,1.2),px=x+Math.cos(angle)*speed*k,py=y+Math.sin(angle)*speed*k+22*k*k;
  if(age<1.1){c.globalAlpha=1-age/1.1;c.strokeStyle=i%3?'#ffc06b':'#fff2cf';c.lineWidth=i%3?1:2;c.beginPath();c.moveTo(px,py);c.lineTo(px-Math.cos(angle)*5,py-Math.sin(angle)*5);c.stroke();}}
 c.globalAlpha=1;
 if(age>.15)for(let i=0;i<8;i++){const k=age-.15,r=5+k*10,px=x+Math.sin(i*7+p.id)*(6+k*7)+k*8,py=y-k*(17+i*3);
  const smoke=c.createRadialGradient(px,py,0,px,py,r);smoke.addColorStop(0,`rgba(36,34,33,${Math.max(0,.48*(1-age/2.6))})`);smoke.addColorStop(1,'rgba(36,34,33,0)');c.fillStyle=smoke;c.fillRect(px-r,py-r,r*2,r*2);}
 c.restore();
}

// A visual salvo represents one simulated attack; particle count never changes damage.
export function drawCarrierCombat(c,shots,u,t){
 c.save();
 for(const s of shots.slice(0,24)){
  const outgoing=s.sourceId===u.id,seed=s.id||0,side=seed%2?1:-1,origin={x:240+side*29,y:191+(seed%3)*12};
  const sky={x:35+(seed*79)%410,y:28+(seed%4)*19};
  if(s.kind==='bomb'&&!outgoing){
   for(let i=0;i<3;i++){const k=(t*.6+seed*.17+i*.19)%1,x=sky.x+(240-sky.x)*k,y=sky.y+(216-sky.y)*k*k;
    c.save();c.translate(x,y);c.rotate(Math.atan2(2*k*(216-sky.y),240-sky.x));c.fillStyle='#252a2b';c.strokeStyle='#b5bdc0';c.lineWidth=.6;c.beginPath();c.ellipse(0,0,4+k*2,1.6+k,0,0,Math.PI*2);c.fill();c.stroke();c.fillRect(-7,-3,3,6);c.restore();
   }continue;
  }
  const gun=s.kind==='gun',count=gun?14:3;
  for(let i=0;i<count;i++){
   const k=(t*(gun?2.2:.65)+seed*.13+i/(gun?18:4))%1;
   if(gun&&Math.floor(t*9+seed)%5===0)continue;
   const start=outgoing?origin:sky,end=outgoing?{x:sky.x+(i%4-1.5)*11,y:sky.y+(i%3)*8}:origin;
   const bend=gun?0:48,point=q=>({x:start.x+(end.x-start.x)*q,y:start.y+(end.y-start.y)*q-Math.sin(q*Math.PI)*bend});
   const p=point(k),tail=point(Math.max(0,k-(gun?.035:.13)));
   if(!gun){
    c.strokeStyle='rgba(209,222,220,.32)';c.lineWidth=2.5;c.beginPath();c.moveTo(start.x,start.y);const mid=point(k*.5);c.quadraticCurveTo(mid.x,mid.y-14,p.x,p.y);c.stroke();
    const flame=c.createRadialGradient(tail.x,tail.y,0,tail.x,tail.y,8);flame.addColorStop(0,'#fff2c8dc');flame.addColorStop(.3,'#ff8e369c');flame.addColorStop(1,'#ff6a0000');c.fillStyle=flame;c.fillRect(tail.x-8,tail.y-8,16,16);
   }
   c.strokeStyle=gun?'#ffe2a6':'#e8edf0';c.lineWidth=gun?1:2;c.beginPath();c.moveTo(tail.x,tail.y);c.lineTo(p.x,p.y);c.stroke();
   if(outgoing&&k<.12){c.fillStyle=gun?'#fff2c9c0':'#ffac69a0';c.beginPath();c.ellipse(origin.x,origin.y,gun?5:9,gun?3:6,0,0,Math.PI*2);c.fill();}
  }
  // Small flak blooms along outgoing AA, separate from confirmed hull impacts.
  if(outgoing&&gun)for(let i=0;i<4;i++){
   const k=(t*.8+seed*.2+i*.25)%1,x=sky.x+(i-1.5)*22,y=sky.y+i%2*14;
   const r=2+k*8,smoke=c.createRadialGradient(x,y,0,x,y,r);smoke.addColorStop(0,`rgba(35,34,32,${.6*(1-k)})`);smoke.addColorStop(1,'rgba(35,34,32,0)');c.fillStyle=smoke;c.fillRect(x-r,y-r,r*2,r*2);
   if(k<.15){c.fillStyle='#ffd69a';c.fillRect(x-1,y-1,2,2);}
  }
 }
 c.restore();
}
