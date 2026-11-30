import * as T from './generated/three.js';
const steel=new T.MeshStandardMaterial({color:0x7a8586,roughness:.74,metalness:.32});
const dark=new T.MeshStandardMaterial({color:0x293b42,roughness:.82,metalness:.2});
const deck=new T.MeshStandardMaterial({color:0x596467,roughness:.9,metalness:.1});
const glass=new T.MeshStandardMaterial({color:0x193b48,roughness:.18,metalness:.7});
function box(group,w,h,d,x,y,z,mat=steel){const m=new T.Mesh(new T.BoxGeometry(w,h,d),mat);m.position.set(x,y,z);m.castShadow=true;m.receiveShadow=true;group.add(m);return m;}
function rod(group,r,length,x,y,z,mat=steel){const m=new T.Mesh(new T.CylinderGeometry(r,r,length,8),mat);m.position.set(x,y,z);group.add(m);return m;}
function slab(points,y,thickness,mat){const shape=new T.Shape();points.forEach(([x,z],i)=>i?shape.lineTo(x,z):shape.moveTo(x,z));shape.closePath();const g=new T.ExtrudeGeometry(shape,{depth:thickness,bevelEnabled:false});g.rotateX(Math.PI/2);g.translate(0,y,0);const m=new T.Mesh(g,mat);m.castShadow=true;m.receiveShadow=true;return m;}
function deckTexture(){const canvas=document.createElement('canvas');canvas.width=512;canvas.height=2048;const c=canvas.getContext('2d');c.fillStyle='#565e60';c.fillRect(0,0,512,2048);
 for(let i=0;i<7000;i++){const k=(i*16807)%2147483647;c.fillStyle=i%2?'#b6b5aa0b':'#050c1410';c.fillRect(k%512,(k*31)%2048,1+(k%3),1);}
 c.strokeStyle='#dddcc5';c.lineWidth=4;c.strokeRect(125,40,190,1910);c.setLineDash([30,23]);c.beginPath();c.moveTo(220,45);c.lineTo(220,1980);c.stroke();c.setLineDash([]);c.strokeStyle='#cab26a';c.lineWidth=3;c.beginPath();c.moveTo(68,1960);c.lineTo(195,200);c.stroke();
 c.strokeStyle='#b9bbac';c.lineWidth=2;for(let i=0;i<4;i++){c.beginPath();c.moveTo(95,1530+i*37);c.lineTo(325,1500+i*37);c.stroke();}
 c.font='bold 68px sans-serif';c.fillStyle='#d4d4bb';c.fillText('06',163,270);const tex=new T.CanvasTexture(canvas);tex.colorSpace=T.SRGBColorSpace;tex.anisotropy=4;return tex;}
export function makeAircraft(bomber=false){if(bomber)return makeBomber();const g=new T.Group(),m=new T.MeshStandardMaterial({color:bomber?0x424d55:0x8a989e,roughness:.6,metalness:.5});
 const body=new T.Mesh(new T.CylinderGeometry(.14,.28,2.8,10),m);body.rotation.x=Math.PI/2;g.add(body);const tip=new T.Mesh(new T.ConeGeometry(.16,.7,10),m);tip.rotation.x=-Math.PI/2;tip.position.z=-1.65;g.add(tip);
 const wing=slab([[-.2,-.75],[-1.7,.55],[-1.5,.92],[0,.4],[1.5,.92],[1.7,.55],[.2,-.75]],.06,.06,m);g.add(wing);
 const tail=slab([[-.12,.75],[-.9,1.25],[-.8,1.45],[.8,1.45],[.9,1.25],[.12,.75]],.16,.05,m);g.add(tail);
 box(g,.06,.65,.65,-.32,.36,1.02,m);box(g,.06,.65,.65,.32,.36,1.02,m);box(g,.2,.18,.65,0,.22,-.55,glass);
 for(const x of [-.23,.23]){const nozzle=new T.Mesh(new T.CylinderGeometry(.11,.13,.25,8),dark);nozzle.rotation.x=Math.PI/2;nozzle.position.set(x,0,1.4);g.add(nozzle);}
 if(bomber)g.scale.set(1.5,1.15,1.4);return g;}
export function makeWarship(carrier=true){const g=new T.Group();
 const hull=slab([[-2.4,13],[2.4,13],[2.9,7],[2.5,-9],[1.5,-14],[0,-16],[-1.5,-14],[-2.5,-9],[-2.9,7]],1.5,2.2,steel);g.add(hull);
 const waterline=slab([[-2.45,13.1],[2.45,13.1],[2.9,7],[2.5,-9],[1.5,-14],[0,-16],[-1.5,-14],[-2.5,-9],[-2.9,7]],.12,.22,dark);g.add(waterline);
 if(carrier){
  const top=slab([[-3.6,13.7],[3.5,13.7],[3.5,-10],[2.4,-15.2],[-2.1,-15.2],[-3.1,-10],[-4.3,-1],[-4.3,8]],2.2,.35,deck);g.add(top);
  const plane=new T.Mesh(new T.PlaneGeometry(7.3,28.5),new T.MeshStandardMaterial({map:deckTexture(),roughness:.93,metalness:.12}));plane.rotation.x=-Math.PI/2;plane.position.set(-.15,2.215,-.4);plane.receiveShadow=true;g.add(plane);
  box(g,1.6,1.5,5.5,2.8,3.0,-2.2);box(g,1.35,.85,3.2,2.8,4.1,-3.2);box(g,1.55,.65,2.4,2.8,4.8,-4.0);
  box(g,1.6,.24,2.1,2.8,4.85,-4.05,glass);box(g,1.6,.12,2.6,2.8,5.22,-4.05);
  rod(g,.09,3.3,2.8,6.65,-3.3);box(g,2.1,.08,.12,2.8,7.3,-3.3);box(g,.08,.65,1.3,2.8,6.9,-3.3,dark);
  for(let i=0;i<5;i++){const p=makeAircraft();p.scale.setScalar(.61);p.position.set(-2.6,2.45,-9+i*3.4);p.rotation.y=-.3;g.add(p);}
  box(g,3.5,1.4,.08,0,.85,13.05,dark);for(let i=0;i<5;i++)box(g,.05,1.3,.1,-1.5+i*.75,.85,13.12);
  for(let i=0;i<18;i++)for(const side of [-1,1]){rod(g,.018,.4,side*3.4,2.4,-11+i*1.35);}
  for(const z of [8,-9])for(const side of [-1,1]){box(g,.9,.5,1.1,side*3.6,1.7,z);const gun=rod(g,.07,1.3,side*3.8,2,z);gun.rotation.z=side*.8;}
 }else{
  box(g,4.6,.3,26,0,1.65,-.2,deck);box(g,3.2,2.1,7.5,0,2.8,-1.5);box(g,2.6,1.4,4,0,4.4,-3.2);box(g,2.65,.35,3.2,0,4.8,-3.7,glass);
  for(const z of [-11,9]){box(g,1.7,.7,2,0,2.3,z);const barrel=rod(g,.1,2,0,2.7,z-1.6);barrel.rotation.x=Math.PI/2;}
  rod(g,.11,4.5,0,6.3,-1);box(g,3,.12,.3,0,7.8,-1);box(g,1.4,1.8,2,0,4,3,dark);
 }
 return g;
}

export function makeBomber(){
 const g=new T.Group(),mat=new T.MeshStandardMaterial({color:0x626d74,roughness:.6,metalness:.42});
 const fuselage=new T.Mesh(new T.CylinderGeometry(.22,.34,5.3,12),mat);fuselage.rotation.x=Math.PI/2;g.add(fuselage);
 const nose=new T.Mesh(new T.ConeGeometry(.22,.9,12),mat);nose.rotation.x=-Math.PI/2;nose.position.z=-3.08;g.add(nose);
 g.add(slab([[-.28,-1.3],[-3.9,.55],[-3.8,1.2],[-.2,.25],[.2,.25],[3.8,1.2],[3.9,.55],[.28,-1.3]],.06,.09,mat));
 g.add(slab([[-.18,1.5],[-1.6,2.5],[-1.45,2.8],[1.45,2.8],[1.6,2.5],[.18,1.5]],.2,.07,mat));
 box(g,.09,1.25,1.1,0,.65,2.05,mat);box(g,.33,.2,.55,0,.24,-2.15,glass);
 for(const x of [-2.7,-1.35,1.35,2.7]){const engine=new T.Mesh(new T.CylinderGeometry(.17,.2,1.25,10),mat);engine.rotation.x=Math.PI/2;engine.position.set(x,-.25,.45);g.add(engine);const intake=new T.Mesh(new T.CircleGeometry(.16,10),dark);intake.rotation.y=Math.PI;intake.position.set(x,-.25,-.18);g.add(intake);}
 box(g,.3,.025,1.2,0,-.34,-.1,dark);return g;
}
export function makeSubmarine(){const g=new T.Group();const hull=new T.Mesh(new T.CapsuleGeometry(.95,13,5,12),dark);hull.rotation.x=Math.PI/2;hull.position.y=-.65;g.add(hull);box(g,.8,1.2,2.2,0,.25,-1.5,dark);rod(g,.04,1.25,0,1.35,-1.6,dark);return g;}

export function makeInstallation(type){
 const g=new T.Group(),concrete=new T.MeshStandardMaterial({color:0x717572,roughness:1});
 if(type==='airbase'){box(g,4,.15,18,0,.12,0,dark);for(let i=0;i<7;i++)box(g,.1,.02,.7,0,.21,-7+i*2,steel);for(const x of [-4,4])box(g,2.7,1.2,3,x,.7,3,concrete);box(g,1,2,1,-3,1,-3);}
 else if(type==='silo'){box(g,4,.25,4,0,.15,0,concrete);for(const x of [-1,1])for(const z of [-1,1]){const lid=new T.Mesh(new T.CylinderGeometry(.7,.7,.13,14),steel);lid.position.set(x,.4,z);g.add(lid);}box(g,1.5,.8,1,3,.5,0);}
 else{rod(g,.13,3.5,0,1.75,0);const dish=new T.Mesh(new T.SphereGeometry(1.5,16,8,0,Math.PI*2,0,Math.PI/2),steel);dish.rotation.x=Math.PI*.65;dish.position.y=3;g.add(dish);box(g,2,.8,2,2,.5,0);}
 return g;
}
