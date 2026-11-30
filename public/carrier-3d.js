import {AerialEnvironment} from './aerial-environment.js';
import {navalRelativePose,navalProjectileProgress,inspectorAltitude,aircraftBank,aircraftWeaponOffset} from './carrier-scene.js';
import * as T from './generated/three.js';
import {makeWarship,makeAircraft,makeSubmarine,makeInstallation} from './naval-models.js';
const oceanVertex=`
 uniform float time;uniform float travel;varying vec3 world;varying vec3 normalWave;
 float wave(vec2 p){return sin(p.x*.32+p.y*.18+time*1.2)*.34+sin(p.x*.61-p.y*.4+time*1.65)*.17+sin(p.y*1.7+p.x*.8+time*2.2)*.065;}
 void main(){vec3 p=position;p.z+=travel;float y=wave(p.xz);p.y=y;world=p;normalWave=normalize(vec3((wave(p.xz-vec2(.08,0.))-wave(p.xz+vec2(.08,0.)))/.16,1.,(wave(p.xz-vec2(0.,.08))-wave(p.xz+vec2(0.,.08)))/.16));gl_Position=projectionMatrix*modelViewMatrix*vec4(p,1.);}`;
const oceanFragment=`
 uniform float time;uniform float cold;uniform float moving;uniform vec4 escorts[6];varying vec3 world;varying vec3 normalWave;
 float hashSea(vec2 p){return fract(sin(dot(p,vec2(127.1,311.7)))*43758.5453);}
 float noiseSea(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(hashSea(i),hashSea(i+vec2(1,0)),f.x),mix(hashSea(i+vec2(0,1)),hashSea(i+vec2(1,1)),f.x),f.y);}
 float heightSea(vec2 p){return sin(p.x*.29+p.y*.2+time*1.2+noiseSea(p*.11)*3.)*.29+sin(p.y*.41-p.x*.3+time*1.5+noiseSea(p*.19)*2.)*.19+(noiseSea(p*2.7+vec2(time*.16,time*.08))-.5)*.07;}
 void main(){vec2 p=world.xz;float phase=time;
 vec3 n=normalize(vec3((heightSea(p-vec2(.055,0.))-heightSea(p+vec2(.055,0.)))/.11,1.,(heightSea(p-vec2(0.,.055))-heightSea(p+vec2(0.,.055)))/.11));
 vec3 v=normalize(cameraPosition-world),sun=normalize(vec3(-.6,.55,-.45));
 float fres=pow(1.-max(dot(n,v),0.),3.);float sparkle=pow(max(dot(reflect(-sun,n),v),0.),135.);float diffuse=max(dot(n,sun),0.);
 vec3 deep=mix(vec3(.005,.035,.065),vec3(.025,.068,.09),cold),sky=mix(vec3(.34,.51,.59),vec3(.46,.52,.57),cold);
 vec3 col=mix(deep*(.7+diffuse*.7),sky,fres*.2)+vec3(1.,.83,.54)*sparkle*.6;
 float crease=sin(p.x*.71+p.y*.46+phase*1.7)+sin(p.x*1.31-p.y*.93+phase*1.21)+sin(p.x*2.7+p.y*1.7+phase*2.1)*.3;
 float foam=0.;
 float stern=step(12.,world.z)*step(world.z,70.);float wake=exp(-pow((abs(world.x)-(2.5+(world.z-12.)*.12))/.8,2.))*stern*exp(-(world.z-12.)*.035)*moving;
 foam+=wake*(.2+.45*noiseSea(vec2(world.x*3.,world.z*2.-time*4.)));
 for(int i=0;i<6;i++){vec2 r=world.xz-escorts[i].xy;float angle=escorts[i].z;vec2 local=vec2(cos(angle)*r.x-sin(angle)*r.y,sin(angle)*r.x+cos(angle)*r.y);float trail=exp(-pow((abs(local.x)-(1.8+(local.y-8.)*.11))/.65,2.))*step(8.,local.y)*step(local.y,60.)*exp(-(local.y-8.)*.045)*escorts[i].w;foam+=trail*(.16+.38*noiseSea(vec2(local.x*3.,local.y*2.-time*4.)));}col=mix(col,vec3(.72,.83,.8),clamp(foam,0.,.8));
 float fog=1.-exp(-length(world.xz-cameraPosition.xz)*.0038);gl_FragColor=vec4(mix(col,sky*.85,fog),1.);
 #include <tonemapping_fragment>
 #include <colorspace_fragment>
 }`;
const skyVertex=`varying vec3 direction;void main(){direction=position;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}`;
const skyFragment=`uniform float time;uniform float cold;varying vec3 direction;
 float hash(vec2 p){return fract(sin(dot(p,vec2(127.1,311.7)))*43758.5453);}
 float noise(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(hash(i),hash(i+vec2(1,0)),f.x),mix(hash(i+vec2(0,1)),hash(i+vec2(1,1)),f.x),f.y);}
 void main(){vec3 d=normalize(direction);float h=max(0.,d.y);vec3 horizon=mix(vec3(.36,.52,.64),vec3(.5,.56,.62),cold),zenith=mix(vec3(.035,.16,.34),vec3(.25,.32,.4),cold);vec3 color=mix(horizon,zenith,smoothstep(0.,.55,h));
 vec2 uv=d.xz/(h+.23)*2.8+vec2(time*.012,0.);float cloud=0.,amp=.5;for(int i=0;i<5;i++){cloud+=noise(uv)*amp;uv=uv*2.04+1.7;amp*=.5;}
 float cover=smoothstep(.52-cold*.11,.78,cloud)*smoothstep(0.,.12,h);color=mix(color,mix(vec3(.84,.84,.77),vec3(.64,.66,.68),cold),cover);
 float sun=pow(max(dot(d,normalize(vec3(-.6,.55,-.45))),0.),120.);color+=vec3(1.,.75,.4)*sun*(1.-cold*.8);gl_FragColor=vec4(color,1.);
 #include <tonemapping_fragment>
 #include <colorspace_fragment>
 }`;
function particleTexture(){const c=document.createElement('canvas');c.width=c.height=64;const ctx=c.getContext('2d'),r=ctx.createRadialGradient(32,32,0,32,32,32);r.addColorStop(0,'#fff');r.addColorStop(.18,'#fffe');r.addColorStop(.5,'#fff7');r.addColorStop(1,'#fff0');ctx.fillStyle=r;ctx.fillRect(0,0,64,64);return new T.CanvasTexture(c);}
export class NavalInspector{
 constructor(host,{land=null,initialType='carrier'}={}){
  this.renderer=new T.WebGLRenderer({antialias:true,alpha:false,powerPreference:'low-power'});this.renderer.setPixelRatio(Math.min(devicePixelRatio,1.5));this.renderer.setSize(480,300,false);this.renderer.outputColorSpace=T.SRGBColorSpace;this.renderer.toneMapping=T.ACESFilmicToneMapping;this.renderer.toneMappingExposure=1.05;
  this.renderer.shadowMap.enabled=true;this.renderer.shadowMap.type=T.PCFSoftShadowMap;this.canvas=this.renderer.domElement;this.canvas.setAttribute('role','img');this.canvas.setAttribute('aria-label','Third-person naval view');host.replaceChildren(this.canvas);
  this.scene=new T.Scene();this.scene.fog=new T.FogExp2(0x8dabae,.0035);this.camera=new T.PerspectiveCamera(64,1.6,.25,900);this.camera.position.set(0,12,33);this.camera.lookAt(0,2,-18);
  this.scene.add(new T.HemisphereLight(0xc6dce8,0x263638,2));this.sun=new T.DirectionalLight(0xffe1ac,3.2);this.sun.position.set(-50,70,-40);this.sun.castShadow=true;this.sun.shadow.mapSize.set(1024,1024);Object.assign(this.sun.shadow.camera,{left:-24,right:24,top:24,bottom:-24,near:1,far:160});this.sun.shadow.bias=-.0004;this.scene.add(this.sun);
  this.water=new T.Mesh(new T.PlaneGeometry(1100,1100,160,160).rotateX(-Math.PI/2),new T.ShaderMaterial({uniforms:{time:{value:0},travel:{value:0},cold:{value:0},moving:{value:0},escorts:{value:Array.from({length:6},()=>new T.Vector4())}},vertexShader:oceanVertex,fragmentShader:oceanFragment}));this.scene.add(this.water);
  this.sky=new T.Mesh(new T.SphereGeometry(750,28,16),new T.ShaderMaterial({side:T.BackSide,depthWrite:false,uniforms:{time:{value:0},cold:{value:0}},vertexShader:skyVertex,fragmentShader:skyFragment}));this.scene.add(this.sky);
  this.ship=new T.Group();this.heroType=null;this.heroTemplates=new Map();this.scene.add(this.ship);
  this.modelPromises=new Map();this.environment=new AerialEnvironment(this.scene,land);
this.contacts=new Map();this.contactTemplates=new Map();this.seenHits=new Set();this.effects=[];this.shots=new Map();this.unit=null;this.cold=0;this.last=0;
  this.sparkGeometry=new T.BufferGeometry();this.sparkPositions=new Float32Array(540*3);this.sparkColors=new Float32Array(540*3);this.sparkGeometry.setAttribute('position',new T.BufferAttribute(this.sparkPositions,3));this.sparkGeometry.setAttribute('color',new T.BufferAttribute(this.sparkColors,3));this.sparkGeometry.setDrawRange(0,0);
  this.sparks=new T.Points(this.sparkGeometry,new T.PointsMaterial({size:.85,map:particleTexture(),transparent:true,vertexColors:true,blending:T.AdditiveBlending,depthWrite:false}));this.sparks.frustumCulled=false;this.scene.add(this.sparks);
  this.smokeGeometry=new T.BufferGeometry();this.smokePositions=new Float32Array(160*3);this.smokeColors=new Float32Array(160*3);this.smokeGeometry.setAttribute('position',new T.BufferAttribute(this.smokePositions,3));this.smokeGeometry.setAttribute('color',new T.BufferAttribute(this.smokeColors,3));this.smokeGeometry.setDrawRange(0,0);
  this.smoke=new T.Points(this.smokeGeometry,new T.PointsMaterial({size:3.4,map:particleTexture(),transparent:true,opacity:.4,vertexColors:true,depthWrite:false}));this.smoke.frustumCulled=false;this.scene.add(this.smoke);
  this.snowPositions=new Float32Array(90*3);const snowGeometry=new T.BufferGeometry();snowGeometry.setAttribute('position',new T.BufferAttribute(this.snowPositions,3));this.snow=new T.Points(snowGeometry,new T.PointsMaterial({color:0xe5edf3,size:.14,transparent:true,opacity:.7,depthWrite:false}));this.snow.frustumCulled=false;this.scene.add(this.snow);
  this.flash=new T.PointLight(0xff7926,0,25,1.5);this.flash.position.set(0,4,4);this.scene.add(this.flash);
  this.tracers=new T.InstancedMesh(new T.CylinderGeometry(.035,.035,1,4),new T.MeshBasicMaterial({color:0xffd98b}),256);this.tracers.count=0;this.tracers.frustumCulled=false;this.scene.add(this.tracers);this.projectiles=new T.InstancedMesh(new T.SphereGeometry(1,6,4),new T.MeshStandardMaterial({color:0x282f33,metalness:.6,roughness:.5}),48);this.projectiles.count=0;this.projectiles.frustumCulled=false;this.scene.add(this.projectiles);
  this.fire=new T.InstancedMesh(new T.IcosahedronGeometry(1,1),new T.MeshBasicMaterial({transparent:true,opacity:.84,depthWrite:false}),48);this.fire.count=0;this.fire.frustumCulled=false;this.scene.add(this.fire);
  this.matrix=new T.Object3D();this.color=new T.Color();this.up=new T.Vector3(0,1,0);this.vector=new T.Vector3();
  this.modelReady=this.ensureModel(initialType);
  this.cloudPositions=new Float32Array(24*3);const cloudGeo=new T.BufferGeometry();cloudGeo.setAttribute('position',new T.BufferAttribute(this.cloudPositions,3));this.clouds=new T.Points(cloudGeo,new T.PointsMaterial({color:0xe9f0f4,size:24,map:particleTexture(),transparent:true,opacity:.14,depthWrite:false}));this.clouds.frustumCulled=false;this.scene.add(this.clouds);
  this.canvas.addEventListener('webglcontextlost',e=>{e.preventDefault();this.contextLost=true;});this.canvas.addEventListener('webglcontextrestored',()=>{this.contextLost=false;});
 }
 ensureModel(type){
  if(!['carrier','fighter','bomber'].includes(type))return Promise.resolve();if(this.modelPromises.has(type))return this.modelPromises.get(type);
  const promise=new T.GLTFLoader().loadAsync(`./assets/units/3d/${type==='bomber'?'bomber-b2':type}.glb`).then(gltf=>{
   const model=gltf.scene,air=type!=='carrier';model.rotation.y=air?Math.PI:Math.PI/2;model.updateMatrixWorld(true);
   const bounds=new T.Box3().setFromObject(model),size=bounds.getSize(new T.Vector3()),center=bounds.getCenter(new T.Vector3()),scale=(type==='fighter'?5.2:type==='bomber'?14:32)/(type==='bomber'?size.x:size.z);
   model.scale.multiplyScalar(scale);model.position.set(-center.x*scale,air?-center.y*scale:-bounds.min.y*scale-1.5,-center.z*scale);
   model.traverse(o=>{if(o.isMesh){o.castShadow=true;o.receiveShadow=true;}if(air&&/wheel|gear/i.test(o.name))o.visible=false;});
   const template=new T.Group();template.add(model);
   if(!air){this.carrierModel=model;for(let i=0;i<4;i++){const p=makeAircraft();p.scale.setScalar(.55);p.position.set(-2.5,1.5,-7+i*3.5);template.add(p);}}
   this.heroTemplates.set(type,template);if(this.heroType===type)this.setHero(type);
   this.contactTemplates.delete(type);for(const [id,item] of this.contacts)if(item.type===type){this.scene.remove(item.mesh);this.contacts.delete(id);}
   this.modelLoaded=true;
  }).catch(error=>console.warn('Inspector model unavailable:',error.message));this.modelPromises.set(type,promise);return promise;
 }
 setHero(type){
  if(!this.heroTemplates.has(type))this.heroTemplates.set(type,['fighter','bomber'].includes(type)?makeAircraft(type==='bomber'):type==='submarine'?makeSubmarine():makeWarship(type==='carrier'));
  this.ship.clear();this.ship.add(this.heroTemplates.get(type).clone(true));this.heroType=type;
 }
 draw(state,u,sim,now,reduced){
  if(this.contextLost||now-this.last<1000/30)return;const dt=this.last?Math.min((now-this.last)/1000,.1):0;this.last=now;const t=reduced?0:now/1000;
  if(this.unit!==u.id){this.unit=u.id;this.lastHeading=u.heading||0;this.bank=0;this.setHero(u.type||'carrier');this.modelReady=this.ensureModel(u.type||'carrier');this.seenHits=new Set(state.hits.filter(h=>h.kind!=='nuclear').map(h=>h.id));this.effects=[];this.shots.clear();for(const item of this.contacts.values())this.scene.remove(item.mesh);this.contacts.clear();}
  this.ship.visible=!state.destroyed;
  this.cold+=(Number(state.climate==='arctic')-this.cold)*Math.min(1,dt*1.6);this.sky.material.uniforms.cold.value=this.cold;this.sky.material.uniforms.time.value=t;this.water.material.uniforms.cold.value=this.cold;this.water.material.uniforms.time.value=t;this.water.material.uniforms.travel.value=state.moving?(t*3)%35:0;this.water.material.uniforms.moving.value=Number(state.moving&&!['fighter','bomber'].includes(u.type)&&(u.type!=='submarine'||u.mode==='launch'));
  this.snow.visible=this.cold>.4;if(this.snow.visible){for(let i=0;i<90;i++)this.snowPositions.set([((i*7.71+t*.8)%55)-27,22-((i*3.27+t*2)%24),((i*13.47+t*.2)%90)-55],i*3);this.snow.geometry.attributes.position.needsUpdate=true;}
  this.sun.intensity=3.2-this.cold*1.5;this.sun.color.setHex(this.cold>.5?0xd7e5ef:0xffe1ac);
  const aerial=['fighter','bomber'].includes(u.type),altitude=inspectorAltitude(u);
  const desiredBank=aerial&&!reduced?aircraftBank(this.lastHeading,u.heading||0,dt):0;this.lastHeading=u.heading||0;this.bank+=(desiredBank-this.bank)*(1-Math.exp(-dt*5));
  this.ship.position.y=altitude+Math.sin(t*(aerial?1.4:.9))*(aerial?.065:.14);this.ship.rotation.z=aerial?this.bank:Math.sin(t*.65)*.012;this.ship.rotation.x=aerial?(/BOMBING APPROACH|STRIKE INGRESS/.test(u.flightPhase||'')?-.045:Math.sin(t*.8)*.008):Math.sin(t*.8)*.008;
  if(!this.environment.land&&sim.navigation)this.environment.land=sim.navigation;this.environment.group.visible=aerial;if(aerial)this.environment.update(u);
  this.clouds.visible=aerial;if(aerial){const speed=u.type==='fighter'?8:4;for(let i=0;i<24;i++)this.cloudPositions.set([((i*31.17)%230)-115,altitude-14+(i%5)*6,((i*27.41+t*speed)%280)-155],i*3);this.clouds.geometry.attributes.position.needsUpdate=true;this.clouds.material.opacity=.1+this.cold*.12;}
  if(aerial){const behind=u.type==='fighter'?12:21;this.camera.position.set(Math.sin(t*.3)*.04,altitude+(u.type==='fighter'?3.4:5),behind);this.camera.lookAt(0,altitude-1,-26);}
  else{this.camera.position.set(Math.sin(t*.17)*.24,15+Math.sin(t*.32)*.18,60);this.camera.lookAt(0,2.3,-22);}
  this.canvas.setAttribute('aria-label',`${u.type||'Carrier'} third-person view${u.returning?', returning to base':''}${state.damaged?', damaged':''}`);
  this.sun.position.set(-50,altitude+70,-40);this.sun.target.position.copy(this.ship.position);if(!this.sun.target.parent)this.scene.add(this.sun.target);
  const visibleIds=new Set(state.contacts.map(a=>a.id));for(const [id,item] of this.contacts)if(!visibleIds.has(id)){this.scene.remove(item.mesh);this.contacts.delete(id);}
  const wakes=this.water.material.uniforms.escorts.value;for(const wake of wakes)wake.set(0,0,0,0);let wakeIndex=0;
  for(const a of state.contacts){
   let item=this.contacts.get(a.id);const air=['fighter','bomber'].includes(a.type);
   if(!item){
    if(!this.contactTemplates.has(a.type))this.contactTemplates.set(a.type,this.heroTemplates.has(a.type)?this.heroTemplates.get(a.type):air?makeAircraft(a.type==='bomber'):['silo','airbase','radar'].includes(a.type)?makeInstallation(a.type):a.type==='submarine'?makeSubmarine():makeWarship(a.type==='carrier'));
    const mesh=this.contactTemplates.get(a.type).clone(true);mesh.userData.air=air;item={mesh,air,type:a.type,initialized:false};if(!air&&!['silo','airbase','radar'].includes(a.type))mesh.scale.setScalar(.72);this.contacts.set(a.id,item);this.scene.add(mesh);
   }
   const pose=navalRelativePose(a,u,state.formationAngle),contactAltitude=air?(aerial?inspectorAltitude(a):a.type==='bomber'?21:11):aerial&&['silo','airbase','radar'].includes(a.type)?this.environment.heightAt(a):0,target=new T.Vector3(pose.x,contactAltitude+Math.sin(t*.7+a.id)*(air?.2:.12),pose.z);
   if(!item.initialized){item.mesh.position.copy(target);item.mesh.rotation.y=pose.yaw;item.initialized=true;}
   else{item.mesh.position.lerp(target,1-Math.exp(-dt*7));const turn=Math.atan2(Math.sin(pose.yaw-item.mesh.rotation.y),Math.cos(pose.yaw-item.mesh.rotation.y));item.mesh.rotation.y+=turn*(1-Math.exp(-dt*7));}
   if(!air&&!['silo','airbase','radar'].includes(a.type)&&wakeIndex<6&&(a.type!=='submarine'||a.mode==='launch')){const moving=!!a.order||!!a.path?.length||state.moving&&a.fleetId!=null&&a.fleetId===u.fleetId;wakes[wakeIndex++].set(item.mesh.position.x,item.mesh.position.z,item.mesh.rotation.y,Number(moving));}
   item.mesh.rotation.z=air?Math.sin(t*.5+a.id)*.025:Math.sin(t*.8+a.id)*.012;
  }
  for(const hit of state.hits)if(!this.seenHits.has(hit.id)){
   const target=hit.targetId===u.id?this.ship:this.contacts.get(hit.targetId)?.mesh;
   if(target)this.effects.push({id:hit.id,born:now,kind:hit.kind,x:target.position.x+(hit.kind==='nuclear'?0:(hit.id%5-2)*.55),y:target.position.y+(['fighter','bomber'].includes(hit.targetId===u.id?u.type:this.contacts.get(hit.targetId)?.type)?0:2.5),z:target.position.z+(hit.kind==='nuclear'?0:hit.id%3*.6)});
  }
  this.seenHits=new Set(state.hits.map(h=>h.id));this.effects=this.effects.filter(e=>now-e.born<3200).slice(-10);
  this.renderCombat(state,u,now,t,reduced);
  const width=Math.max(1,this.canvas.parentElement.clientWidth),height=Math.round(width/1.6);if(this.width!==width){this.width=width;this.renderer.setSize(Math.min(width,640),Math.min(height,400),false);this.camera.aspect=width/height;this.camera.updateProjectionMatrix();}
  this.renderer.render(this.scene,this.camera);
 }
 renderCombat(state,u,now,t,reduced){
  let sparks=0,smoke=0,tracers=0,bombs=0,fireballs=0;const addParticle=(x,y,z,r,g,b,isSmoke=false)=>{const count=isSmoke?smoke:sparks,positions=isSmoke?this.smokePositions:this.sparkPositions,colors=isSmoke?this.smokeColors:this.sparkColors;if(count>=positions.length/3)return;positions.set([x,y,z],count*3);colors.set([r,g,b],count*3);if(isSmoke)smoke++;else sparks++;};
  const tracer=(a,b)=>{if(tracers>=256)return;this.vector.subVectors(b,a);this.matrix.position.copy(a).add(b).multiplyScalar(.5);this.matrix.quaternion.setFromUnitVectors(this.up,this.vector.clone().normalize());this.matrix.scale.set(1,this.vector.length(),1);this.matrix.updateMatrix();this.tracers.setMatrixAt(tracers++,this.matrix.matrix);};
  let flash=0;this.flash.position.set(0,this.ship.position.y+1,0);
  const airHero=['fighter','bomber'].includes(u.type);if(airHero&&!u.dead&&!u.landed&&!reduced){const engines=u.type==='fighter'?[0]:[];for(const x of engines)for(let i=0;i<3;i++)addParticle(x,this.ship.position.y-.2,(u.type==='fighter'?2.5:1.6)+i*.12,u.type==='fighter'?.3:.06,u.type==='fighter'?.45:.08,u.type==='fighter'?.9:.12);}
  if(!reduced)for(const s of state.shots.slice(0,20)){
   const out=s.sourceId===u.id,offset=aircraftWeaponOffset(s.kind,s.id),deck=airHero?new T.Vector3(offset.x,offset.y,offset.z).applyQuaternion(this.ship.quaternion).add(this.ship.position):new T.Vector3(s.id%2?2.7:-2.7,2.5,4);
   const source=this.contacts.get(s.sourceId)?.mesh,target=this.contacts.get(s.targetId)?.mesh;
   const fallback=Number.isFinite(s.x)&&Number.isFinite(s.y)?navalRelativePose(s,u):{x:0,z:-100};
   const origin=out?deck:source?source.position.clone().add(source.userData?.air?new T.Vector3(offset.x,offset.y,offset.z).applyQuaternion(source.quaternion):new T.Vector3(0,2.2,0)):new T.Vector3(fallback.x,5,fallback.z);
   const destination=s.targetId===u.id?new T.Vector3(0,this.ship.position.y+(airHero?0:2.5),airHero?0:2):target?target.position.clone():new T.Vector3(fallback.x,5,fallback.z);
   if(!this.shots.has(s.id))this.shots.set(s.id,{born:now,start:origin.clone()});const flight=this.shots.get(s.id),age=(now-flight.born)/1000,start=s.kind==='gun'?origin:flight.start,end=destination;
   if(s.kind==='gun'){for(let i=0;i<12;i++){const k=(age*1.7+i*.063)%1,a=start.clone().lerp(end,k),b=start.clone().lerp(end,Math.min(1,k+.026));a.x+=Math.sin(i*3)*.4;b.x+=Math.sin(i*3)*.4;tracer(a,b);}if(out&&Math.floor(age*14)%3){addParticle(deck.x,deck.y,deck.z,1,.8,.25);flash=Math.max(flash,8);}}
   else{const dropping=['bomb','depthcharge'].includes(s.kind),k=navalProjectileProgress(s,age),p=start.clone().lerp(end,k);if(dropping)p.y=start.y+(end.y-start.y)*k*k;else p.y+=Math.sin(k*Math.PI)*7;
    if(bombs<48){this.matrix.position.copy(p);this.matrix.scale.set(.13,.13,s.kind==='bomb'?.5:.85);this.matrix.quaternion.setFromUnitVectors(new T.Vector3(0,0,1),end.clone().sub(start).normalize());this.matrix.updateMatrix();this.projectiles.setMatrixAt(bombs++,this.matrix.matrix);}
    if(!dropping)for(let i=0;i<16;i++){const q=Math.max(0,k-i*.006),tail=start.clone().lerp(end,q);tail.y+=Math.sin(q*Math.PI)*7;addParticle(tail.x,tail.y,tail.z,.35,.36,.35,true);}if(!dropping)addParticle(p.x,p.y,p.z,1,.6,.14);
   }
  }
  const live=new Set(state.shots.map(s=>s.id));for(const id of this.shots.keys())if(!live.has(id))this.shots.delete(id);
  for(const e of this.effects){const age=(now-e.born)/1000;if(!reduced){
    if(e.kind==='nuclear'){
     const radius=2+age*22,fade=Math.max(0,1-age/3.2);
     for(let i=0;i<80;i++){const a=i*Math.PI*2/80;addParticle(e.x+Math.cos(a)*radius,e.y+.3,e.z+Math.sin(a)*radius,fade*2,fade*1.3,fade*.5);}
     for(let i=0;i<10&&fireballs<48;i++){const a=i*2.4,r=(4+age*12)*Math.max(0,1-age/1.5);if(r<=0)continue;this.matrix.position.set(e.x+Math.cos(a)*age*3,e.y+age*9,e.z+Math.sin(a)*age*3);this.matrix.quaternion.identity();this.matrix.scale.setScalar(r);this.matrix.updateMatrix();this.fire.setMatrixAt(fireballs,this.matrix.matrix);this.color.setRGB(4,Math.max(.2,3-age*2),Math.max(.02,1-age));this.fire.setColorAt(fireballs++,this.color);}
     for(let i=0;i<50;i++){const a=i*2.399,r=age*(4+i%6);addParticle(e.x+Math.cos(a)*r,e.y+age*14+(i%5)*.8,e.z+Math.sin(a)*r,.22*fade,.2*fade,.18*fade,true);}
     const intensity=1800*Math.exp(-age*5);if(intensity>flash){flash=intensity;this.flash.position.set(e.x,e.y+3,e.z);}continue;
    }

    if(age<.65)for(let i=0;i<6&&fireballs<48;i++){const a=i*2.4,r=(.4+age*2)*(1-age/.9);this.matrix.position.set(e.x+Math.cos(a)*age*1.7,(e.y??3)+age*2+Math.sin(a)*age,e.z+Math.sin(a)*age*1.5);this.matrix.quaternion.identity();this.matrix.scale.setScalar(r);this.matrix.updateMatrix();this.fire.setMatrixAt(fireballs,this.matrix.matrix);this.color.setRGB(2.2,Math.max(.15,1.2-age*1.7),.04);this.fire.setColorAt(fireballs++,this.color);}
for(let i=0;i<42;i++){const speed=1+(i%7)*.65,angle=i*2.399,decay=Math.max(0,1-age/1.6),x=e.x+Math.cos(angle)*speed*age,y=(e.y??3)+Math.sin(i*4)*speed*age+3*age-2.3*age*age,z=e.z+Math.sin(angle)*speed*age;if(decay>0)addParticle(x,y,z,decay,decay*(age<.22?.88:.3),decay*.04);}
    for(let i=0;i<18;i++){const k=age+i*.035;addParticle(e.x+Math.sin(i*7)*k*.9+k*.4,(e.y??3)+k*(1.4+i%4*.3),e.z+Math.cos(i*3)*k*.7,.16,.155,.15,true);}const intensity=80*Math.exp(-age*8);if(intensity>flash){flash=intensity;this.flash.position.set(e.x,(e.y??3)+1,e.z);}}}
  if(state.damaged)for(let i=0;i<24;i++){const k=((reduced?0:t)*.3+i/24)%1;addParticle(airHero?Math.sin(i*6)*.2:2.7+k*3,this.ship.position.y+(airHero?k*.5:4+k*8),airHero?2+k*18:-3+k*2,.13,.14,.14,true);}
  this.fire.count=fireballs;this.fire.instanceMatrix.needsUpdate=true;if(this.fire.instanceColor)this.fire.instanceColor.needsUpdate=true;this.flash.intensity=flash;this.sparkGeometry.setDrawRange(0,sparks);this.sparkGeometry.attributes.position.needsUpdate=true;this.sparkGeometry.attributes.color.needsUpdate=true;this.smokeGeometry.setDrawRange(0,smoke);this.smokeGeometry.attributes.position.needsUpdate=true;this.smokeGeometry.attributes.color.needsUpdate=true;this.tracers.count=tracers;this.tracers.instanceMatrix.needsUpdate=true;this.projectiles.count=bombs;this.projectiles.instanceMatrix.needsUpdate=true;
 }
}
