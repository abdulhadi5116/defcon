import {ARUNIKA_COUNCIL,TYPES,wrapLongitude,longitudeDelta,blastAppearance,selectionRanges,missileArc,missilePosition,distance,TRAIL_SECONDS,contactOpacity,DESTROYED_MARK_SECONDS,FLEET_RADIUS,fleetOffset,NUCLEAR} from './engine.js';
import {territoryMap} from './territories.js';
import {precisionForZoom,gridZones,mgrsAxisLabels} from './grid.js';
export function populationLight(pop){pop=Math.max(0,pop);return {radius:14*Math.sqrt(pop)+10*Math.sqrt(Math.min(pop,1)),alpha:.65*(1-Math.exp(-pop/6))};}
export const cityLabelVisible=(city,zoom,selected=null)=>city.name==='Gedung DPR'||city.name===selected||city.pop>=8*Math.max(0,1-(zoom-1)/4)**2;
export const cityMarkerSize=pop=>Math.max(3,Math.min(12,3+2.2*Math.log2(1+Math.max(0,pop))));
// Local catchments are clipped at neighboring city bisectors; only their soft light is drawn.
export function cityDistrict(city,cities){const radius=Math.min(17,5+1.75*Math.sqrt(Math.max(0,city.initial??city.pop))),neighbors=cities.filter(c=>c!==city).map(c=>({x:longitudeDelta(city.x,c.x),y:c.y-city.y})).map(p=>({...p,d:p.x*p.x+p.y*p.y})).filter(p=>p.d>1e-8&&p.d<radius*radius*8).sort((a,b)=>a.d-b.d).slice(0,12);let polygon=[{x:-radius,y:-radius},{x:radius,y:-radius},{x:radius,y:radius},{x:-radius,y:radius}];for(const n of neighbors){const clipped=[],limit=n.d/2,side=p=>limit-p.x*n.x-p.y*n.y;for(let i=0;i<polygon.length;i++){const a=polygon[i],b=polygon[(i+1)%polygon.length],fa=side(a),fb=side(b);if(fa>=0)clipped.push(a);if((fa>=0)!==(fb>=0)){const t=fa/(fa-fb);clipped.push({x:a.x+(b.x-a.x)*t,y:a.y+(b.y-a.y)*t});}}polygon=clipped;if(!polygon.length)break;}return {radius,polygon};}
export function cityLightState(city){const initial=Math.max(.001,city.initial??city.pop),remaining=Math.max(0,city.pop),afterImpact=Math.max(0,initial-(city.impactLoss||0));return {core:Math.min(1,remaining/initial),outskirts:afterImpact>0?Math.min(1,remaining/afterImpact):0};}
export function casualtyTint(survival){return Math.min(1,Math.max(0,(1-survival)/.7));}
export function casualtyColor(color,survival){const red=[239,64,56],mix=casualtyTint(survival);return '#'+[1,3,5].map((offset,i)=>Math.round(parseInt(color.slice(offset,offset+2),16)*(1-mix)+red[i]*mix).toString(16).padStart(2,'0')).join('');}
// A soft district field, not a radial halo: nearby cities share the available land.
export function cityLightDensity(district,x,y,phase=0,core=false){
 let edge=Infinity;for(let i=0;i<district.polygon.length;i++){const a=district.polygon[i],b=district.polygon[(i+1)%district.polygon.length],dx=b.x-a.x,dy=b.y-a.y;edge=Math.min(edge,(dx*(y-a.y)-dy*(x-a.x))/(Math.hypot(dx,dy)||1));}if(!district.polygon.length)return 0;
 const smooth=t=>{t=Math.max(0,Math.min(1,t));return t*t*(3-2*t);},nx=x/district.radius,ny=y/district.radius,angle=Math.atan2(ny,nx),limit=.86+.09*Math.sin(angle*3+phase)+.05*Math.cos(angle*5-phase),extent=(nx**4+ny**4)**.25,outer=1-smooth((extent-limit*.45)/(limit*.55)),catchment=smooth((edge/district.radius+.18)/.36);
 return outer*catchment*(core?.65*Math.exp(-(nx*nx+ny*ny)/.055):.5+.14*Math.sin(nx*4+phase)*Math.cos(ny*3-phase)+.09*Math.cos(nx*7+ny*5+phase));
}

export const SCOPE_SWEEP_SPEED=.075;
export function scopeLight(x,y){const r=Math.hypot(x,y);if(r>=1)return 0;const smooth=t=>{t=Math.max(0,Math.min(1,t));return t*t*(3-2*t);},angle=Math.atan2(y,x);return .17*Math.exp(-angle*angle/(2*.3*.3))*smooth(r/.16)*(1-smooth((r-.62)/.38));}
const MUTED='#57727d';
export const SYMBOLS={battleship:'battleship',carrier:'carrier',submarine:'sub',fighter:'fighter',bomber:'bomber',silo:'silo',airbase:'airbase',radar:'radarstation'};
export function unitSymbol(value){const u=typeof value==='string'?{type:value}:value;return u.type==='silo'&&u.mode==='defense'?'sam':u.type==='submarine'&&u.mode==='launch'?'sub_surfaced':SYMBOLS[u.type]||u.type;}
export const unitImage=value=>`<img src="./assets/classic/units/${unitSymbol(value)}.png" alt="" aria-hidden="true">`;
export const friendlyGuidance=(sim,team)=>sim.allied(team,sim.playerTeam);
export const trailOpacity=(point,time,lifetime=TRAIL_SECONDS)=>Number.isFinite(point.at)?Math.pow(Math.max(0,1-(time-point.at)/lifetime),1.6):0;

export function launchMarkerPosition(point,width,height){const left=36,right=width-36,top=height<450?72:112,bottom=height-(height<450?60:104),cx=(left+right)/2,cy=(top+bottom)/2,dx=point.x-cx,dy=point.y-cy,inside=point.x>=left&&point.x<=right&&point.y>=top&&point.y<=bottom,t=Math.min(1,(right-left)/2/Math.max(1e-9,Math.abs(dx)),(bottom-top)/2/Math.max(1e-9,Math.abs(dy)));return {x:cx+dx*t,y:cy+dy*t,offscreen:!inside,angle:Math.atan2(dy,dx)};}
export const WARHEAD_SHAPES={ballistic:{length:22,width:4},submarine:{length:12,width:5}};
export const displayVisible=(sim,u,mode='radar')=>!!u&&!u.dead&&!u.landed&&(mode==='full'||sim.visible(u)||TYPES[u.type]?.domain==='ground'&&u.knownTo?.[sim.playerTeam]);
export class Renderer {
 unitVisible(sim,u){return displayVisible(sim,u,this.visibilityMode);}
 constructor(canvas){this.canvas=canvas;this.ctx=canvas.getContext('2d');this.zoom=1;this.pan={x:0,y:0};this.selected=null;this.selectedCity=null;this.targeting=false;this.layers={territory:false,seaZones:false,coverage:false,orders:false,population:false,nukes:false};this.gridMode='degree';this.reduced=matchMedia('(prefers-reduced-motion: reduce)').matches;this.land=null;this.hover=null;this.width=0;this.height=0;this.elapsed=0;this.visibilityMode='radar';this.territoryFade=0;this.seaFade=0;this.deployTerritory=null;this.textures={};this.tintCache=new Map();this.scopeCache=new Map();this.launchNotices=new Map();this.launchSeen=new Set();this.combatNotices=new Map();this.iconBounds={};this.zones=gridZones();this.axisLabels=[];this.axisKey=null;this.coverage=false;
  for(const name of ['battleship','carrier','sub','sub_surfaced','fighter','bomber','silo','airbase','radarstation','nuke','sam','explosion']){const im=new Image();im.onload=()=>this.measureIcon(name,im);im.src=`./assets/classic/units/${name}.png`;this.textures[name]=im;}
  this.resizeObserver=new ResizeObserver(()=>this.resize());this.resizeObserver.observe(canvas);this.ready=fetch('./assets/land.json').then(r=>{if(!r.ok)throw Error('Map unavailable');return r.json();}).then(d=>this.land=d).catch(()=>{this.land=null;});
 }
 get scale(){return Math.max(this.width/360,this.height/180)*this.zoom;}
 get worldWidth(){return 360*this.scale;}
 get zoomPercent(){return (this.zoom-1)/5*100;}
 get precision(){return precisionForZoom(this.zoomPercent);}
 resize(){const focus=this.width&&this.height?this.unproject(this.width/2,this.height/2):{x:0,y:0};const rect=this.canvas.getBoundingClientRect();this.width=rect.width;this.height=rect.height;const ratio=Math.min(devicePixelRatio||1,2);this.canvas.width=rect.width*ratio;this.canvas.height=rect.height*ratio;this.ctx.setTransform(ratio,0,0,ratio,0,0);this.focus(focus.x,focus.y,this.zoom);}
 constrain(){if(!this.scale)return;const world=this.worldWidth;this.pan.x=((this.pan.x+world/2)%world+world)%world-world/2;const vertical=Math.max(0,(180*this.scale-this.height)/2);this.pan.y=Math.max(-vertical,Math.min(vertical,this.pan.y));}
 rawProject(x,y){return {x:this.width/2+x*this.scale+this.pan.x,y:this.height/2-y*this.scale+this.pan.y};}
 project(x,y){const center=this.unproject(this.width/2,this.height/2);return {x:this.width/2+longitudeDelta(center.x,x)*this.scale,y:this.height/2-y*this.scale+this.pan.y};}
 unproject(x,y){return {x:wrapLongitude((x-this.width/2-this.pan.x)/this.scale),y:(this.height/2+this.pan.y-y)/this.scale};}
 copies(x,y,pad=30){const p=this.project(x,y);return [-this.worldWidth,0,this.worldWidth].map(shift=>({x:p.x+shift,y:p.y})).filter(p=>p.x>=-pad&&p.x<=this.width+pad&&p.y>=-pad&&p.y<=this.height+pad);}
 focus(x,y,zoom=this.zoom){this.zoom=Math.max(1,Math.min(6,zoom));this.pan={x:-wrapLongitude(x)*this.scale,y:y*this.scale};this.constrain();}
 reset(lab=false){this.blastWaves=[];this.populationCounters=new Map();this.launchNotices.clear();this.focus(lab?-32.5:0,lab?30:0,lab?2.7:1);}
 changeZoom(factor,x=this.width/2,y=this.height/2){const geo=this.unproject(x,y);this.zoom=Math.max(1,Math.min(6,this.zoom*factor));const p=this.project(geo.x,geo.y);this.pan.x+=x-p.x;this.pan.y+=y-p.y;this.constrain();}
 setZoomPercent(percent){const center=this.unproject(this.width/2,this.height/2);this.focus(center.x,center.y,1+Math.max(0,Math.min(100,percent))/20);}
 setLayer(name,enabled){if(name in this.layers)this.layers[name]=!!enabled;this.coverage=this.layers.coverage;}
 line(x1,y1,x2,y2,color,width=1){const c=this.ctx;c.beginPath();c.moveTo(x1,y1);c.lineTo(x2,y2);c.strokeStyle=color;c.lineWidth=width;c.stroke();}
 worldLine(a,b,color,width=.7){const start=this.project(a.x,a.y),end={x:start.x+longitudeDelta(a.x,b.x)*this.scale,y:this.project(b.x,b.y).y};for(const shift of [-this.worldWidth,0,this.worldWidth])this.line(start.x+shift,start.y,end.x+shift,end.y,color,width);}
 text(value,x,y,color=MUTED,size=9,align='left'){const c=this.ctx;c.font=`${size}px Consolas,monospace`;c.fillStyle=color;c.textAlign=align;c.fillText(value,x,y);}
 ring(x,y,r,color,width=.7){if(r<=0)return;const c=this.ctx;c.beginPath();c.arc(x,y,r,0,Math.PI*2);c.strokeStyle=color;c.lineWidth=width;c.stroke();}
 path(rings,shift=0){const c=this.ctx;c.beginPath();for(const ring of rings){ring.forEach(([x,y],i)=>{const p=this.rawProject(x,y);if(i)c.lineTo(p.x+shift,p.y);else c.moveTo(p.x+shift,p.y);});c.closePath();}}
 factionInk(sim,team){
  const color=sim.factionColor(team);
  if(!this.daylight)return color;
  if(team===sim.playerTeam)return '#125268';
  if(!/^#[0-9a-f]{6}$/i.test(color))return '#684735';
  return '#'+[1,3,5].map(i=>Math.round(parseInt(color.slice(i,i+2),16)*.48).toString(16).padStart(2,'0')).join('');
 }
 drawTerrain(){if(!this.land)return;const c=this.ctx;c.fillStyle=this.daylight?'#e6d9b2':'#101f28';c.strokeStyle=this.daylight?'#647b75':'#36505c';c.lineWidth=.8;for(const shift of [-this.worldWidth,0,this.worldWidth])for(const f of this.land.features){const polys=f.geometry.type==='Polygon'?[f.geometry.coordinates]:f.geometry.coordinates;for(const poly of polys){this.path(poly,shift);c.fill('evenodd');c.stroke();}}}
 drawTerritories(sim,dt){const goal=this.layers.territory?1:0;this.territoryFade=this.reduced?goal:Math.max(0,Math.min(1,this.territoryFade+(goal?dt:-dt)*2.5));const seaGoal=this.layers.seaZones?1:0;this.seaFade=this.reduced?seaGoal:Math.max(0,Math.min(1,this.seaFade+(seaGoal?dt:-dt)*2.5));const c=this.ctx;
  for(const f of sim.factions){if(!f.active)continue;const region=(sim.territoryMap||territoryMap).regions.find(r=>r.id===f.territory);if(!region)continue;const alpha=this.deployTerritory===f.territory?Math.max(.7,this.territoryFade):this.territoryFade;
   if(this.seaFade>0||this.deployTerritory===f.territory){const opacity=this.deployTerritory===f.territory?1:this.seaFade;c.save();c.globalAlpha=opacity;for(const shift of [-this.worldWidth,0,this.worldWidth]){this.path(region.maritimeRings,shift);c.fillStyle=f.color+'0d';c.fill('evenodd');c.strokeStyle=f.color+'50';c.lineWidth=.8;c.stroke();}c.restore();}
   if(alpha<=0)continue;c.save();c.globalAlpha=alpha;for(const shift of [-this.worldWidth,0,this.worldWidth]){this.path(region.rings,shift);c.fillStyle=f.color+'12';c.fill('evenodd');c.strokeStyle=f.color+'8c';c.lineWidth=1;c.stroke();}c.restore();
  }
 }
 drawGrid(){const c=this.ctx,w=this.width,h=this.height;if(this.gridMode==='mgrs'){
   for(const z of this.zones)for(const shift of [-this.worldWidth,0,this.worldWidth]){const a=this.rawProject(z.west,z.north),b=this.rawProject(z.east,z.south),x=a.x+shift,y=a.y,width=b.x-a.x,height=b.y-a.y;if(x+width<0||x>w||y+height<0||y>h)continue;c.strokeStyle='#28434e60';c.lineWidth=.55;c.strokeRect(x,y,width,height);}
   const key=[w,h,this.pan.x,this.pan.y,this.zoom,this.precision].join('/');if(key!==this.axisKey){this.axisKey=key;this.axisLabels=mgrsAxisLabels({width:w,height:h,unproject:(x,y)=>this.unproject(x,y),precision:this.precision});}
   for(const label of this.axisLabels){const value=`${label.zone} ${label.square} ${label.axis==='x'?'E':'N'}${label.value}`;if(label.axis==='x'){this.line(label.x,label.y-8,label.x,label.y-3,'#587480',.8);this.text(value,label.x,label.y+8,'#78929e',8,'center');}else{this.line(0,label.y,4,label.y,'#587480',.8);this.text(value,8,label.y-5,'#78929e',8);}}
   const topY=w<600?109:82,topLatitude=Math.max(-79.99999,Math.min(83.99999,this.unproject(w/2,topY).y));let last=-100;const row=this.zones.filter(z=>topLatitude>=z.south&&topLatitude<z.north);const markers=[];for(const z of row)for(const shift of [-this.worldWidth,0,this.worldWidth]){const point=this.rawProject((z.west+z.east)/2,0),x=point.x+shift;if(x>24&&x<w-22)markers.push({x,zone:z.zone});}for(const marker of markers.sort((a,b)=>a.x-b.x)){if(marker.x-last<32)continue;this.text(String(marker.zone).padStart(2,'0'),marker.x,topY,'#5d7c88',8,'center');last=marker.x;}
   for(let band=0;band<20;band++){const latitude=band===19?78:-76+band*8,y=this.project(0,latitude).y;if(y<110||y>h-160)continue;this.text('CDEFGHJKLMNPQRSTUVWX'[band],w-9,y,'#5d7c88',8,'right');}
  }else{this.axisLabels=[];const steps=[1,2,5,10,15,30,45,60],step=steps.find(s=>s*this.scale>=90)||60;for(let lon=-180;lon<180;lon+=step)for(const shift of [-this.worldWidth,0,this.worldWidth]){const p=this.rawProject(lon,0),x=p.x+shift;if(x<0||x>w)continue;this.line(x,0,x,h,'#1d354145',.7);this.text(`${Math.abs(lon)}°${lon<0?'W':'E'}`,x+5,h-3,'#4f6975',8);}for(let lat=-90;lat<=90;lat+=step){const p=this.rawProject(0,lat);if(p.y<0||p.y>h)continue;this.line(0,p.y,w,p.y,'#1d354145',.7);this.text(`${Math.abs(lat)}°${lat<0?'S':'N'}`,12,p.y-6,'#4f6975',8);}}
 }
 coverageGlow(units,color,degrees=null){const c=this.ctx,fields=(Array.isArray(units)?units:[units]).flatMap(u=>{const radius=(degrees??TYPES[u.type].radar)*this.scale;return radius>0?this.copies(u.x,u.y,radius).map(p=>({...p,radius})):[];});if(!fields.length)return;const path=new Path2D();for(const p of fields){path.moveTo(p.x+p.radius,p.y);path.arc(p.x,p.y,p.radius,0,Math.PI*2);}c.save();c.fillStyle=color+'16';c.fill(path);
  // Fill the union once; individual sensor edges must never appear inside it.
  c.restore();
 }
 drawCoverage(sim){
  if(!this.layers.coverage||sim.phase===5)return;
  const sensors=sim.units.filter(u=>!u.dead&&!u.landed&&TYPES[u.type].radar&&(u.team===sim.playerTeam||sim.radarSharing&&sim.allied(u.team,sim.playerTeam)));
  const fields=sensors.flatMap(u=>this.copies(u.x,u.y,TYPES[u.type].radar*this.scale).map(({x,y})=>[Math.round(x),Math.round(y),TYPES[u.type].radar*this.scale]));
  if(!fields.length)return;
  const width=Math.ceil(this.width),height=Math.ceil(this.height);
  const key=JSON.stringify([width,height,!!this.daylight,fields]);
  if(this.coverageKey!==key){
   this.coverageKey=key;
   const layer=this.coverageLayer??=document.createElement('canvas');
   const rim=this.coverageRim??=document.createElement('canvas');
   for(const canvas of [layer,rim])if(canvas.width!==width||canvas.height!==height){canvas.width=width;canvas.height=height;}
   const out=layer.getContext('2d'),edge=rim.getContext('2d'),path=new Path2D();
   for(const [x,y,r] of fields){path.moveTo(x+r,y);path.arc(x,y,r,0,Math.PI*2);}
   out.clearRect(0,0,width,height);
   out.fillStyle=this.daylight?'#1e728226':'#79c7d523';out.fill(path);
   // Subtract shifted copies of the union to shade only the inside perimeter.
   for(const [color,x,y] of [[this.daylight?'#fbfff499':'#93d9e570',-.7,-1.1],[this.daylight?'#244d6280':'#020b13e0',1.4,2.2]]){
    edge.clearRect(0,0,width,height);
    edge.globalCompositeOperation='source-over';edge.fillStyle=color;edge.fill(path);
    edge.globalCompositeOperation='destination-out';edge.save();edge.translate(x,y);edge.fillStyle='#000';edge.fill(path);edge.restore();
    out.drawImage(rim,0,0);
   }
  }
  this.ctx.drawImage(this.coverageLayer,0,0);
 }
 scopeTexture(color){if(this.scopeCache.has(color))return this.scopeCache.get(color);const canvas=document.createElement('canvas');canvas.width=canvas.height=256;const c=canvas.getContext('2d'),pixels=c.createImageData(256,256),rgb=[1,3,5].map(i=>parseInt(color.slice(i,i+2),16));for(let y=0;y<256;y++)for(let x=0;x<256;x++){const i=(y*256+x)*4;pixels.data[i]=rgb[0];pixels.data[i+1]=rgb[1];pixels.data[i+2]=rgb[2];pixels.data[i+3]=Math.round(255*scopeLight((x-127.5)/128,(y-127.5)/128));}c.putImageData(pixels,0,0);this.scopeCache.set(color,canvas);return canvas;}
 drawScopeSweep(u,range,color,sim){if(range.kind==='fuel'||this.reduced||sim.phase===5||range.kind==='sonar'&&(sim.phase>3||u.stateTimer>0||u.mode==='passive'||u.mode==='launch'))return;const c=this.ctx,radius=range.radius*this.scale,angle=this.elapsed*SCOPE_SWEEP_SPEED,points=range.global?[this.project(u.x,u.y)]:this.copies(u.x,u.y,radius);for(const p of points){c.save();c.translate(p.x,p.y);c.rotate(angle);c.imageSmoothingEnabled=true;c.drawImage(this.scopeTexture(color),-radius,-radius,radius*2,radius*2);c.restore();}}

 drawOperations(sim){const u=sim.units.find(u=>u.id===this.selected&&!u.dead&&!u.landed&&this.unitVisible(sim,u));if(!u)return;const c=this.ctx,colors={weapon:'#d47c71',fuel:'#749bd1',radar:'#7eb9c2',sonar:'#83af9b'},ranges=selectionRanges(u,sim);if(!this.layers.coverage&&sim.phase!==5&&sim.allied(u.team,sim.playerTeam)&&TYPES[u.type].radar>0)this.coverageGlow(u,'#80c6d4');for(const range of ranges){const origin=range.x===undefined?u:{...u,x:range.x,y:range.y},color=colors[range.kind];if(range.global){c.fillStyle=color+'06';c.fillRect(0,0,this.width,this.height);this.drawScopeSweep(u,range,color,sim);continue;}if(range.kind==='sonar'){if(sim.phase<=3)this.coverageGlow(u,color,range.radius);}else if(range.kind!=='radar'){c.save();c.setLineDash(range.kind==='fuel'?[4,6]:range.kind==='sonar'?[3,5]:[]);for(const p of this.copies(origin.x,origin.y,range.radius*this.scale)){if(range.ellipse){c.beginPath();c.ellipse(p.x,p.y,range.ellipse.a*this.scale,range.ellipse.b*this.scale,-range.ellipse.angle,0,Math.PI*2);c.strokeStyle=color+(range.kind==='fuel'?'40':'9c');c.lineWidth=.9;c.stroke();}else this.ring(p.x,p.y,range.radius*this.scale,color+(range.kind==='fuel'?'40':'9c'),.9);}c.restore();}this.drawScopeSweep(origin,range,color,sim);}for(let i=0;i<ranges.length;i++){const range=ranges[i];this.text(`${range.global?'ICBM STRIKE RANGE / ENTIRE WORLD':range.label+' / '+range.radius.toFixed(1)+'°'}${range.kind==='radar'&&sim.phase===5?' / OFFLINE UNTIL DEFCON 4':''}`,20,153+i*16,colors[range.kind],9);}if(this.targeting&&this.hover){const point=this.project(this.hover.x,this.hover.y);c.save();c.setLineDash([3,5]);this.worldLine(u,this.hover,colors.weapon+'a0');c.restore();this.targetMark(point.x,point.y,colors.weapon);this.text('TARGET COORDINATES / SPACE TO CANCEL',Math.max(10,Math.min(this.width-270,point.x+14)),Math.max(130,point.y-15),colors.weapon,9);}}


 cityLightTexture(city,color,district,layer='outskirts'){
  this.cityTextures??=new Map();const key=city.name+'/'+city.x+'/'+city.y+'/'+color+'/'+layer;if(this.cityTextures.has(key))return this.cityTextures.get(key);
  const canvas=document.createElement('canvas'),size=48;canvas.width=canvas.height=size;const c=canvas.getContext('2d'),pixels=c.createImageData(size,size),rgb=[1,3,5].map(i=>parseInt(color.slice(i,i+2),16));let seed=0;for(const char of city.name)seed=(Math.imul(seed,31)+char.charCodeAt(0))>>>0;const phase=seed/4294967296*Math.PI*2;
  for(let y=0;y<size;y++)for(let x=0;x<size;x++){const i=(y*size+x)*4,density=cityLightDensity(district,((x+.5)/size*2-1)*district.radius,(1-(y+.5)/size*2)*district.radius,phase,layer==='core');pixels.data[i]=rgb[0];pixels.data[i+1]=rgb[1];pixels.data[i+2]=rgb[2];pixels.data[i+3]=Math.round(255*(layer==='scar'?Math.min(1,density*3):density));}c.putImageData(pixels,0,0);this.cityTextures.set(key,canvas);return canvas;
 }
 clipCityLand(){
  if(!this.land)return false;const key=[this.width,this.height,this.zoom,this.pan.x,this.pan.y].join('/');if(this.cityLandSource!==this.land||this.cityLandKey!==key){const path=new Path2D();for(const shift of [-this.worldWidth,0,this.worldWidth])for(const f of this.land.features){const polygons=f.geometry.type==='Polygon'?[f.geometry.coordinates]:f.geometry.coordinates;for(const polygon of polygons)for(const ring of polygon){ring.forEach(([x,y],i)=>{const p=this.rawProject(x,y);if(i)path.lineTo(p.x+shift,p.y);else path.moveTo(p.x+shift,p.y);});path.closePath();}}this.cityLandSource=this.land;this.cityLandKey=key;this.cityLandPath=path;}this.ctx.clip(this.cityLandPath,'evenodd');return true;
 }
 cityGlow(city,p,color,radius,alpha,district,layer='outskirts'){if(radius<=0||alpha<=0)return;const c=this.ctx;c.save();c.globalCompositeOperation='lighter';c.globalAlpha=alpha;c.drawImage(this.cityLightTexture(city,color,district,layer),p.x-radius,p.y-radius,radius*2,radius*2);c.restore();}
 damagedCityGlow(city,p,color,radius,alpha,district,layer,survival){const red=casualtyTint(survival);if(red<1)this.cityGlow(city,p,color,radius,alpha*(1-red),district,layer);if(red>0)this.cityGlow(city,p,'#ef4038',radius,alpha*red,district,layer);}
 drawNuclearSites(sim){
  const sites=sim.units.filter(u=>!u.landed&&u.nuclearDamage>0&&TYPES[u.type].domain==='ground'&&!u.dead&&this.unitVisible(sim,u));if(!sites.length)return;
  const c=this.ctx;c.save();if(this.clipCityLand())for(const u of sites){const life=Math.max(0,u.hp/u.maxHp),site={...u,name:'site-'+u.id,initial:3,pop:3},district=cityDistrict(site,[]),radius=district.radius*this.scale;for(const p of this.copies(u.x,u.y,radius))this.damagedCityGlow(site,p,this.factionInk(sim,u.team),radius,.16*life,district,'outskirts',life);}c.restore();
 }
 mapCities(sim){
  const key=JSON.stringify([sim.mode,this.scale,this.selectedCity,sim.cities.map(city=>[city.name,city.initial??city.pop,city.x,city.y])]);
  if(this.mapCityKey===key)return this.mapCityList.map(i=>sim.cities[i]);
  const spacing=26/Math.max(.1,this.scale);
  const candidates=sim.cities.map((city,i)=>({city,i})).sort((a,b)=>
   Number(b.city.name===this.selectedCity)-Number(a.city.name===this.selectedCity)||
   (b.city.initial??b.city.pop)-(a.city.initial??a.city.pop));
  const visible=[];
  for(const entry of candidates){
   const {city}=entry;
   if(city.name!==this.selectedCity&&sim.mode!=='lab'&&((city.initial??city.pop)<1.5||visible.some(other=>distance(other.city,city)<spacing)))continue;
   visible.push(entry);
  }
  this.mapCityKey=key;
  this.mapCityList=visible.map(({i})=>i);
  return visible.map(({city})=>city);
 }
 drawCities(sim){
  const cities=this.mapCities(sim);
  if(this.cityDistrictSource!==this.mapCityKey){this.cityDistrictSource=this.mapCityKey;this.cityDistricts=new Map();this.cityTextures?.clear();}
  const c=this.ctx,labels=[],records=cities.map(city=>{if(!this.cityDistricts.has(city))this.cityDistricts.set(city,cityDistrict(city,cities));const district=this.cityDistricts.get(city);return {city,district,color:this.factionInk(sim,city.team),life:cityLightState(city),radius:district.radius*this.scale};});
  c.save();
  if(this.clipCityLand())for(const {city,district,color,life,radius} of records){
   const base=populationLight(city.initial??city.pop),alpha=base.alpha*(this.layers.population?1:.65);
   for(const p of this.copies(city.x,city.y,Math.max(80,radius))){
    this.damagedCityGlow(city,p,color,radius,alpha*life.outskirts,district,'outskirts',life.outskirts);
    this.damagedCityGlow(city,p,color,radius,alpha*life.core**2,district,'core',life.core);
    if(this.selectedCity===city.name){
     this.damagedCityGlow(city,p,'#74f1a3',radius,.3*life.outskirts,district,'outskirts',life.outskirts);
     this.damagedCityGlow(city,p,'#74f1a3',radius,.3*life.core,district,'core',life.core);
    }
    const loss=1-life.core;
    if(loss<=0)continue;
    // Composite damage last so selected-city lighting cannot erase the scar.
    c.save();c.globalAlpha=Math.min(.94,loss*1.2);
    c.drawImage(this.cityLightTexture(city,'#651721',district,'outskirts'),p.x-radius,p.y-radius,radius*2,radius*2);
    c.globalAlpha=Math.min(1,loss*2);
    const scarRadius=radius*Math.min(1,.3+loss*.7+(1-life.outskirts)*.3);
    c.drawImage(this.cityLightTexture(city,'#080608',district,'scar'),p.x-scarRadius,p.y-scarRadius,scarRadius*2,scarRadius*2);
    c.restore();
   }
  }
  c.restore();
  for(const {city,color,life,radius} of records)for(const p of this.copies(city.x,city.y,Math.max(80,radius))){const size=cityMarkerSize(city.pop);c.save();c.globalAlpha=city.dead?.1:.3+.5*life.core;c.translate(p.x,p.y);c.rotate(Math.PI/4);c.fillStyle=casualtyColor(color,life.core);c.fillRect(-size/2,-size/2,size,size);c.restore();
   if(city.name.toLowerCase()==='jakarta'&&sim.mode==='war')continue;if(!cityLabelVisible(city,this.zoom,this.selectedCity))continue;const name=city.name.toUpperCase(),pop=`${city.pop.toFixed(2)}M`,showPop=this.layers.population&&city.name!==this.selectedCity&&city.pop>=(city.initial??city.pop),height=showPop?27:15;c.font='8px Consolas,monospace';const width=Math.max(c.measureText(name).width,showPop?c.measureText(pop).width:0)+8,gap=Math.max(6,size/2+3),anchors=[{x:p.x+gap,y:p.y-15},{x:p.x-width-gap,y:p.y-15},{x:p.x+gap,y:p.y+4},{x:p.x-width-gap,y:p.y+4}];const box=anchors.map(a=>({...a,width,height})).find(a=>a.x>=0&&a.y>=0&&a.x+width<=this.width&&a.y+height<=this.height&&!labels.some(b=>a.x<b.x+b.width&&a.x+width>b.x&&a.y<b.y+b.height&&a.y+height>b.y));if(box){labels.push(box);this.text(name,box.x+4,box.y+10,color+'bb',8);if(showPop)this.text(pop,box.x+4,box.y+22,'#82959f',8);}
  }}

 drawUnit(sim,u,p,ghost=false){const c=this.ctx,t=TYPES[u.type],color=this.factionInk(sim,u.team),selected=this.selected===u.id,lit=!ghost&&sim.blasts.some(b=>b.nuclear&&distance(u,b)<blastAppearance(b).radius);const sensor=sim.units.find(v=>v.id===this.selected&&!v.dead&&!v.landed),covered=sim.phase!==5&&(this.layers.coverage||sensor&&sim.allied(sensor.team,sim.playerTeam)&&distance(u,sensor)<TYPES[sensor.type].radar);c.globalAlpha=ghost?contactOpacity(u,sim.time):selected||lit?1:covered?.85:.52;if(selected&&!ghost){const r=Math.max(4,this.iconSize()*.8);this.ring(p.x,p.y,r,color+'b0');this.line(p.x-r-6,p.y,p.x-r-2,p.y,color);this.line(p.x+r+2,p.y,p.x+r+6,p.y,color);}
  c.save();if(lit){c.shadowColor='#041018';c.shadowBlur=2;}this.unitIcon(u,p.x,p.y,color);c.restore();c.globalAlpha=1;if((selected||lit)&&!ghost){this.text(`${u.type.toUpperCase()} ${u.id}`,p.x+12,p.y-10,color,8);if(u.routePlanning||sim.fleets.find(f=>f.id===u.fleetId)?.routePlanning)this.text('PLANNING ROUTE',p.x+12,p.y+15,color,8);}if(!ghost&&this.layers.nukes&&sim.allied(u.team,sim.playerTeam)&&(u.ammo+u.stockNukes)>0)this.text(`☢ ${u.ammo+u.stockNukes}`,p.x+10,p.y+12,color,9);
 }
 drawUnits(sim){if(sim.mode==='war'&&!sim.started)return;this.drawNuclearSites(sim);const c=this.ctx;for(const u of sim.units){if(u.dead||u.landed||!this.unitVisible(sim,u))continue;const color=this.factionInk(sim,u.team);const pending=u.pendingRoute||sim.fleets.find(f=>f.id===u.fleetId)?.pendingRoute,displayedOrder=pending?.destination||u.order,friendly=friendlyGuidance(sim,u.team);if(friendly)for(let i=1;i<u.trail.length;i++){const alpha=trailOpacity(u.trail[i],sim.time)*.32;if(alpha>0)this.worldLine(u.trail[i-1],u.trail[i],color+Math.round(alpha*255).toString(16).padStart(2,'0'),.7);}if(friendly&&displayedOrder&&(this.selected===u.id||this.layers.orders&&sim.allied(u.team,sim.playerTeam)&&(!u.fleetId||sim.fleets.find(f=>f.id===u.fleetId)?.members[0]===u.id))){c.setLineDash([3,5]);this.worldLine(this.unitDisplayPoint(u),displayedOrder,color+'7a');c.setLineDash([]);}const target=[...sim.units,...sim.missiles].find(e=>e.id===u.target&&!e.dead&&!e.landed);if(friendly&&target&&(target.type==='missile'?this.projectileVisible(sim,target):this.unitVisible(sim,target))&&(this.selected===u.id||this.layers.orders&&u.team===sim.playerTeam)){this.worldLine(this.unitDisplayPoint(u),target.type==='missile'?target:this.unitDisplayPoint(target),color+'75');for(const p of (target.type==='missile'?this.copies(target.x,target.y):this.unitCopies(target)))this.targetMark(p.x,p.y,color+'aa');}if(friendly&&this.selected===u.id)for(const [index,q] of (u.launchQueue||[]).entries()){c.save();c.setLineDash([2,6]);this.worldLine(this.unitDisplayPoint(u),q,color+'68');c.restore();for(const p of this.copies(q.x,q.y)){this.targetMark(p.x,p.y,color+'a0');this.text(`Q${index+1}`,p.x+10,p.y-8,color,9);}}for(const p of this.unitCopies(u)){const offset=this.unitOffsets?.get(u.id);if(offset){this.line(p.x-offset.x,p.y-offset.y,p.x,p.y,color+'35',.6);this.ring(p.x-offset.x,p.y-offset.y,1.5,color+'80',.6);}this.drawUnit(sim,u,p);}}
  for(const ghost of sim.ghosts.values()){if(contactOpacity(ghost,sim.time)<=0)continue;if(!ghost.observed&&!sim.allied(ghost.team,sim.playerTeam))continue;const unit=sim.units.find(u=>u.id===ghost.id);if(unit?.landed&&sim.allied(unit.team,sim.playerTeam))continue;if(unit?.dead&&(unit.team===sim.playerTeam||sim.blasts.some(b=>(b.impacts||[]).some(h=>h.unitId===unit.id&&(h.knownTeams||[]).includes(sim.playerTeam)))))continue;if(unit&&!unit.dead&&this.unitVisible(sim,unit))continue;if(unit&&TYPES[unit.type].speed&&Math.hypot(longitudeDelta(unit.x,ghost.x),unit.y-ghost.y)>.5)continue;for(const p of this.copies(ghost.x,ghost.y))this.drawUnit(sim,ghost,p,true);}
 }
 targetMark(x,y,color){const c=this.ctx;c.strokeStyle=color;c.lineWidth=.8;for(const sx of [-1,1])for(const sy of [-1,1]){c.beginPath();c.moveTo(x+sx*3,y+sy*7);c.lineTo(x+sx*7,y+sy*7);c.lineTo(x+sx*7,y+sy*3);c.stroke();}}
 projectileVisible(sim,p){if(this.visibilityMode==='full'||friendlyGuidance(sim,p.team)||sim.radarCovers(p,sim.playerTeam))return true;if(p.targetId===undefined)return false;const target=(p.targetMissile?sim.missiles:sim.units).find(u=>u.id===p.targetId);return !!target&&distance(p,target)<=2&&(p.targetMissile?(friendlyGuidance(sim,target.team)||sim.radarCovers(target,sim.playerTeam)):this.unitVisible(sim,target));}
 missileStreak(x,y,heading,color){const c=this.ctx;c.save();c.translate(x,y);c.rotate(-heading);c.shadowColor=color;c.shadowBlur=3;this.line(-5,0,2,0,color,.85);c.fillStyle='#f3f8ec';c.fillRect(1,-.6,1.8,1.2);c.restore();}
 warheadGlyph(x,y,heading,color,profile){const c=this.ctx,{length,width}=WARHEAD_SHAPES[profile]||WARHEAD_SHAPES.ballistic,h=length/2;c.save();c.translate(x,y);c.rotate(-heading);c.strokeStyle=color;c.fillStyle=color+'18';c.lineWidth=.9;c.beginPath();c.moveTo(h,0);c.lineTo(h*.4,-width/2);c.lineTo(-h*.55,-width/2);c.lineTo(-h,-width);c.lineTo(-h*.8,0);c.lineTo(-h,width);c.lineTo(-h*.55,width/2);c.lineTo(h*.4,width/2);c.closePath();c.fill();c.stroke();c.restore();}
 bombGlyph(x,y,heading,color,age){const c=this.ctx;c.save();c.translate(x,y);c.rotate(-heading+Math.sin(age*3)*.16);c.fillStyle=color;c.strokeStyle='#fff0c6';c.lineWidth=.7;c.beginPath();c.ellipse(0,0,3.8,2,0,0,Math.PI*2);c.fill();c.stroke();c.beginPath();c.moveTo(-3,0);c.lineTo(-6,-3);c.lineTo(-5,0);c.lineTo(-6,3);c.closePath();c.fill();c.restore();}
 drawMissiles(sim){const c=this.ctx;for(const m of sim.missiles){const start=this.project(m.sx,m.sy),{dx,dy,rise}=missileArc(m),position=missilePosition(m),friendly=friendlyGuidance(sim,m.team);if(friendly){c.save();c.setLineDash([3,5]);for(const shift of [-this.worldWidth,0,this.worldWidth]){c.beginPath();c.moveTo(start.x+shift,start.y);c.quadraticCurveTo(start.x+dx*this.scale/2+shift,start.y-dy*this.scale/2-rise*2*this.scale,start.x+dx*this.scale+shift,start.y-dy*this.scale);c.strokeStyle=this.factionInk(sim,m.team)+'24';c.lineWidth=.7;c.stroke();}c.restore();for(const p of this.copies(m.tx,m.ty))this.targetMark(p.x,p.y,this.factionInk(sim,m.team)+'60');}if(!this.projectileVisible(sim,{...m,x:position.x,y:position.y}))continue;for(const p of this.copies(position.x,position.y)){c.globalAlpha=.8;if(m.profile==='direct')this.missileStreak(p.x,p.y,position.heading,this.factionInk(sim,m.team));else this.warheadGlyph(p.x,p.y,position.heading,this.factionInk(sim,m.team),m.profile);c.globalAlpha=1;}}
  for(const shot of sim.shots){if(!this.projectileVisible(sim,shot))continue;const color=this.factionInk(sim,shot.team);if(shot.kind!=='bomb')for(let i=1;i<shot.trail.length;i++){if(!this.projectileVisible(sim,{...shot,...shot.trail[i-1]})||!this.projectileVisible(sim,{...shot,...shot.trail[i]}))continue;const alpha=trailOpacity(shot.trail[i],sim.time,8)*.6;if(alpha>0)this.worldLine(this.shotDisplayPoint(sim,shot,shot.trail[i-1]),this.shotDisplayPoint(sim,shot,shot.trail[i]),color+Math.round(alpha*255).toString(16).padStart(2,'0'),.7);}for(const p of this.copies(this.shotDisplayPoint(sim,shot).x,this.shotDisplayPoint(sim,shot).y)){if(shot.kind==='bomb'){this.bombGlyph(p.x,p.y,shot.heading||0,color,shot.age);}else if(shot.kind==='sam')this.missileStreak(p.x,p.y,shot.heading||0,color);else{c.save();c.translate(p.x,p.y);c.rotate(-shot.heading);c.fillStyle=color;c.fillRect(-3,-.7,6,1.4);c.restore();}}if(shot.gunBurst&&shot.age<2){const source=sim.units.find(u=>u.id===shot.sourceId);if(source&&this.unitVisible(sim,source))for(const p of this.unitCopies(source)){c.save();c.translate(p.x,p.y);c.rotate(-(shot.kind==='gun'?shot.heading:source.heading));for(let i=0;i<3;i++){const offset=5+((shot.age*20+i*6)%18);this.line(offset,i%2?1:-1,offset+3,i%2?1:-1,'#fff0bdc0',.7);}c.restore();}}}
 }
 radiationSymbol(x,y,radius,color){const c=this.ctx;c.save();c.translate(x,y);c.fillStyle=color;c.shadowColor=color;c.shadowBlur=this.reduced?0:8;for(let i=0;i<3;i++){const a=-Math.PI/2-Math.PI/6+i*Math.PI*2/3;c.beginPath();c.arc(0,0,radius,a,a+Math.PI/3);c.arc(0,0,radius*.34,a+Math.PI/3,a,true);c.closePath();c.fill();}c.beginPath();c.arc(0,0,radius*.14,0,Math.PI*2);c.fill();c.restore();}
 drawLaunchDetected(sim){
  const liveIds=new Set(sim.missiles.map(m=>m.id));for(const id of this.launchSeen)if(!liveIds.has(id)&&!this.launchNotices.has(id))this.launchSeen.delete(id);
  for(const m of sim.missiles)if(m.launchedAt!==undefined&&sim.time-m.launchedAt<8&&!this.launchSeen.has(m.id)){this.launchSeen.add(m.id);this.launchNotices.set(m.id,{x:m.sx,y:m.sy,team:m.team,start:this.elapsed});}
  const c=this.ctx,occupied=[];
  for(const [id,notice] of this.launchNotices){const age=this.elapsed-notice.start;if(age>8){this.launchNotices.delete(id);continue;}const fade=Math.max(0,Math.min(1,age/.25,(8-age)/1.5)),point=this.project(notice.x,notice.y),marker=launchMarkerPosition(point,this.width,this.height),hostile=sim.hostile(notice.team,sim.playerTeam),color=hostile?'#ffe180':'#c5deaa';c.save();c.globalAlpha=fade;
   if(marker.offscreen){const dx=Math.cos(marker.angle),dy=Math.sin(marker.angle);if(occupied.some(p=>Math.hypot(p.x-marker.x,p.y-marker.y)<60)){c.restore();continue;}occupied.push(marker);c.save();c.translate(marker.x,marker.y);c.rotate(marker.angle);c.fillStyle=color;c.shadowColor=color;c.shadowBlur=this.reduced?0:9;c.beginPath();c.moveTo(14,0);c.lineTo(-10,-10);c.lineTo(-7,0);c.lineTo(-10,10);c.closePath();c.fill();c.restore();const x=marker.x-dx*38,y=marker.y-dy*38;this.radiationSymbol(x,y,18,color);const label='NUCLEAR LAUNCH',font=11;c.font=`700 ${font}px monospace`;c.fillStyle=color;c.textAlign='center';const w=c.measureText(label).width,tx=Math.max(w/2+12,Math.min(this.width-w/2-12,x));c.fillText(label,tx,Math.min(this.height-72,y+35));
   }else{const radius=this.reduced?32:32+Math.sin(Math.min(age,2)*Math.PI/4)*3;this.radiationSymbol(point.x,point.y,radius,color);const label=hostile?'LAUNCH DETECTED':'NUCLEAR LAUNCH',font=this.width<600?13:18;c.font=`700 ${font}px monospace`;const w=c.measureText(label).width,right=point.x+radius+15+w<this.width-18,left=point.x-radius-15-w>18;c.fillStyle=color;c.textAlign=right?'left':left?'right':'center';c.shadowColor='#060e14';c.shadowBlur=5;c.fillText(label,right?point.x+radius+15:left?point.x-radius-15:Math.max(w/2+12,Math.min(this.width-w/2-12,point.x)),right||left?point.y-5:point.y+radius+27);}
   c.restore();
  }
 }

 drawImpactStatus(sim){const seen=new Set(),c=this.ctx;for(const blast of [...sim.blasts].reverse()){if(!blast.nuclear||blast.age>=DESTROYED_MARK_SECONDS)continue;for(const hit of blast.impacts||[]){if(!hit.destroyed)continue;if(seen.has(hit.unitId)||!(hit.knownTeams||[]).includes(sim.playerTeam))continue;seen.add(hit.unitId);const u=sim.units.find(u=>u.id===hit.unitId);if(!u||!u.dead)continue;const destroyed=true,label='DESTROYED';for(const p of this.copies(this.unitDisplayHistory?.get(hit.unitId)?.x??hit.x,this.unitDisplayHistory?.get(hit.unitId)?.y??hit.y,150)){c.save();c.globalAlpha=1-blast.age/DESTROYED_MARK_SECONDS;if(destroyed){this.line(p.x-5,p.y-5,p.x+5,p.y+5,'#ed92a3',1.2);this.line(p.x+5,p.y-5,p.x-5,p.y+5,'#ed92a3',1.2);}const width=label.length*5.5+12;c.fillStyle='#061018ed';c.fillRect(p.x+13,p.y+10,width,18);this.text(label,p.x+19,p.y+22,destroyed?'#ed92a3':'#b6e4eb',9);c.restore();}}}}
 populationCount(city,now=performance.now()){
  this.populationCounters??=new Map();
  const total=city.initial??city.pop;
  let counter=this.populationCounters.get(city.name);
  if(!counter)counter={from:total,to:total,start:now,impact:0,duration:300};
  const sample=()=>counter.to+(counter.from-counter.to)*Math.max(0,1-(now-counter.start)/counter.duration)**2;
  if(counter.to!==city.pop){
   counter={from:sample(),to:city.pop,start:now,impact:city.impactLoss||0,duration:(city.impactLoss||0)>counter.impact?340:780};
  }
  this.populationCounters.set(city.name,counter);
  return `${sample().toFixed(3)}M / ${total.toFixed(3)}M`;
 }
 drawJakarta(sim){
  if(sim.mode!=='war')return;
  const color=this.daylight?'#125268':'#87d2df';
  const site={name:'Gedung DPR',x:106.8456,y:-6.2088,pop:1.5,initial:1.5};
  if(this.selectedCity===site.name){
   const district=cityDistrict(site,[]),radius=district.radius*this.scale;
   this.ctx.save();
   if(this.clipCityLand())for(const p of this.copies(site.x,site.y,radius)){
    this.cityGlow(site,p,'#74f1a3',radius,.45,district,'outskirts');
    this.cityGlow(site,p,'#74f1a3',radius,.45,district,'core');
   }
   this.ctx.restore();
  }
  for(const p of this.copies(site.x,site.y,160)){
   const c=this.ctx;
   c.save();c.translate(p.x,p.y);c.rotate(Math.PI/4);
   c.fillStyle=color;c.fillRect(-2.5,-2.5,5,5);c.restore();
   c.save();c.font='bold 10px Consolas,monospace';
   c.strokeStyle=this.daylight?'#f7f5ed':'#080f14';c.lineWidth=3;
   c.strokeText('GEDUNG DPR',p.x+9,p.y-8);
   c.fillStyle=color;c.fillText('GEDUNG DPR',p.x+9,p.y-8);c.restore();
  }
 }
 drawPopulationStatus(sim){
  const c=this.ctx;
  for(const city of this.mapCities(sim)){
   const damaged=city.pop<(city.initial??city.pop);
   if(city.name!==this.selectedCity&&!damaged)continue;
   const text=this.populationCount(city);
   for(const p of this.copies(city.x,city.y,150)){
    c.save();c.font='bold 12px Consolas,monospace';
    c.strokeStyle=damaged?'#16070b':this.daylight?'#f7f5ed':'#080f14';c.lineWidth=3;
    c.strokeText(text,p.x+9,p.y+17);
    c.fillStyle=damaged?'#ffc5b0':this.factionInk(sim,city.team);c.fillText(text,p.x+9,p.y+17);c.restore();
   }
  }
 }
 addBlastWave(point){
  if(this.reduced||!Number.isFinite(point?.x)||!Number.isFinite(point?.y))return;
  this.blastWaves??=[];
  this.blastWaves.push({x:point.x,y:point.y,start:performance.now()});
 }
 drawBlastWaves(){
  if(this.reduced||!this.blastWaves?.length)return;
  const now=performance.now(),c=this.ctx;
  this.blastWaves=this.blastWaves.filter(wave=>now-wave.start<500);
  for(const wave of this.blastWaves){
   const t=(now-wave.start)/500,radius=NUCLEAR.visualRadius*this.scale*4*(1-(1-t)**3);
   if(radius<1)continue;
   for(const p of this.copies(wave.x,wave.y,radius)){
    c.save();c.globalCompositeOperation='lighter';c.globalAlpha=(1-t)**1.25;
    const g=c.createRadialGradient(p.x,p.y,0,p.x,p.y,radius);
    g.addColorStop(0,'#fff7db48');g.addColorStop(.65,'#ffb77522');
    g.addColorStop(.86,'#ffcf8670');g.addColorStop(.96,'#fffae8ef');g.addColorStop(1,'#fff5db00');
    c.fillStyle=g;c.fillRect(p.x-radius,p.y-radius,radius*2,radius*2);c.restore();
   }
  }
 }
 drawExplosions(sim){const c=this.ctx;for(const blast of sim.blasts){if(!blast.nuclear&&!sim.radarCovers(blast,sim.playerTeam)&&!sim.allied(blast.team,sim.playerTeam)&&!sim.allied(blast.targetTeam,sim.playerTeam))continue;const {alpha,radius:worldRadius}=blastAppearance(blast);if(!alpha)continue;const radius=Math.max(.5,worldRadius*this.scale)*(blast.kind==='bomb'?1.65:1);for(const p of this.copies((!blast.nuclear&&blast.targetId!==undefined?this.impactDisplayPoint(sim,blast):blast).x,(!blast.nuclear&&blast.targetId!==undefined?this.impactDisplayPoint(sim,blast):blast).y,radius)){c.save();c.globalAlpha=alpha*(blast.miss?.35:1);c.globalCompositeOperation='lighter';const g=c.createRadialGradient(p.x,p.y,0,p.x,p.y,radius);if(blast.nuclear){g.addColorStop(0,'#fffdf6ff');g.addColorStop(.035,'#fff7e6eb');g.addColorStop(.10,'#ffe0abc4');g.addColorStop(.24,'#e9ad6e91');g.addColorStop(.48,'#c8824c55');g.addColorStop(.75,'#9653281e');g.addColorStop(1,'#79421c00');}else{g.addColorStop(0,'#ffd4ac90');g.addColorStop(.3,'#f9d4ab65');g.addColorStop(1,'#df704000');}c.fillStyle=g;c.fillRect(p.x-radius,p.y-radius,radius*2,radius*2);if(blast.kind==='bomb'){for(let i=0;i<9;i++){const a=i*Math.PI*2/9+Math.sin(i*7)*.3,d=radius*(.25+Math.min(blast.age,1.5)*.4),length=Math.max(1,5*(1-blast.age/3));this.line(p.x+Math.cos(a)*d,p.y+Math.sin(a)*d,p.x+Math.cos(a)*(d+length),p.y+Math.sin(a)*(d+length),'#ffd5a5b0',1.2);}}if(blast.nuclear){const coreRadius=radius*NUCLEAR.coreRadius/NUCLEAR.visualRadius,core=c.createRadialGradient(p.x,p.y,0,p.x,p.y,coreRadius);core.addColorStop(0,'#fffffffa');core.addColorStop(.3,'#fffdf0c0');core.addColorStop(1,'#fff1ce00');c.fillStyle=core;c.fillRect(p.x-coreRadius,p.y-coreRadius,coreRadius*2,coreRadius*2);}c.restore();}}}

 drawCombatImpacts(sim){const c=this.ctx,active=new Set();for(const b of sim.blasts){if(!b.combat||b.id===undefined)continue;active.add(b.id);const visible=this.visibilityMode==='full'||sim.radarCovers(b,sim.playerTeam)||sim.allied(b.team,sim.playerTeam)||sim.allied(b.targetTeam,sim.playerTeam);if(visible&&!this.combatNotices.has(b.id))this.combatNotices.set(b.id,{...b,start:this.elapsed});}for(const [id,b] of this.combatNotices){const age=this.elapsed-b.start;if(age>1.25){if(!active.has(id))this.combatNotices.delete(id);continue;}if(this.visibilityMode!=='full'&&!sim.radarCovers(b,sim.playerTeam)&&!sim.allied(b.team,sim.playerTeam)&&!sim.allied(b.targetTeam,sim.playerTeam))continue;const fade=Math.max(0,1-age/1.25),color=b.miss?'#bda18a':'#fff1ce',radius=(b.destroyed?13:8)*(1+age*.8);for(const p of this.copies(this.impactDisplayPoint(sim,b).x,this.impactDisplayPoint(sim,b).y,24)){c.save();c.globalAlpha=fade;c.shadowColor=color;c.shadowBlur=b.miss?0:8;c.fillStyle=color;if(!b.miss){c.beginPath();c.arc(p.x,p.y,Math.max(.5,3*fade),0,Math.PI*2);c.fill();}for(let i=0;i<(b.miss?3:7);i++){const a=i*Math.PI*2/(b.miss?3:7)+id*.7,inner=radius*(.25+age*.45),outer=inner+4*fade;this.line(p.x+Math.cos(a)*inner,p.y+Math.sin(a)*inner,p.x+Math.cos(a)*outer,p.y+Math.sin(a)*outer,color,1);}c.restore();}}}

 draw(sim,dt){if(!this.width||!this.height)return;this.constrain();this.layoutUnits(sim);this.elapsed+=dt;const c=this.ctx;c.clearRect(0,0,this.width,this.height);if(this.daylight){
   const sunlight=c.createLinearGradient(0,this.height,this.width*.8,0);
   sunlight.addColorStop(0,'#a9cdd8');sunlight.addColorStop(1,'#e5ece1');c.fillStyle=sunlight;
  }else c.fillStyle='#080f14';c.fillRect(0,0,this.width,this.height);this.drawTerrain();this.drawTerritories(sim,dt);this.drawGrid();this.drawCoverage(sim);this.drawCities(sim);this.drawOperations(sim);this.drawMissiles(sim);this.drawExplosions(sim);this.drawBlastWaves();this.drawUnits(sim);this.drawCombatImpacts(sim);this.drawImpactStatus(sim);this.drawPopulationStatus(sim);this.drawJakarta(sim);this.drawLaunchDetected(sim);if(this.hover){for(const p of this.copies(this.hover.x,this.hover.y)){this.line(p.x-7,p.y,p.x-3,p.y,'#8ba8b455',.6);this.line(p.x+3,p.y,p.x+7,p.y,'#8ba8b455',.6);}}}
 layoutUnits(sim){
  this.renderUnits=new Map(sim.units.map(u=>[u.id,u]));this.renderMissiles=new Map((sim.missiles||[]).map(m=>[m.id,m]));
  this.unitOffsets=new Map();const groups=new Map();for(const u of sim.units)if(u.fleetId&&!u.dead&&!u.landed&&this.unitVisible(sim,u)){if(!groups.has(u.fleetId))groups.set(u.fleetId,[]);groups.get(u.fleetId).push(u);}
  const gap=this.iconSize()+4;
  for(const members of groups.values()){
   // Expand the whole formation uniformly: zoom must never regroup or reorder hulls.
   const reference=this.networkPositions?.get(members[0].id)||members[0],points=members.map(u=>this.networkPositions?.get(u.id)||u);
   const cx=reference.x+points.reduce((n,p)=>n+longitudeDelta(reference.x,p.x),0)/points.length,cy=points.reduce((n,p)=>n+p.y,0)/points.length;
   let vectors=points.map(p=>({x:longitudeDelta(cx,p.x)*this.scale,y:-(p.y-cy)*this.scale})),minimum=Infinity;
   for(let i=0;i<vectors.length;i++)for(let j=i+1;j<vectors.length;j++)minimum=Math.min(minimum,Math.hypot(vectors[i].x-vectors[j].x,vectors[i].y-vectors[j].y));
   if(minimum<1e-6){
    const angle=sim.fleets?.find(f=>f.id===members[0].fleetId)?.formationAngle||0;
    vectors=members.map((u,i)=>{const p=fleetOffset(u.formationSlot??i,6,angle);return {x:p.x*this.scale,y:-p.y*this.scale};});minimum=Infinity;
    for(let i=0;i<vectors.length;i++)for(let j=i+1;j<vectors.length;j++)minimum=Math.min(minimum,Math.hypot(vectors[i].x-vectors[j].x,vectors[i].y-vectors[j].y));
   }
   const expand=Math.max(1,gap/Math.max(1e-9,minimum));
   members.forEach((u,i)=>this.unitOffsets.set(u.id,{x:vectors[i].x*expand-longitudeDelta(cx,points[i].x)*this.scale,y:vectors[i].y*expand+(points[i].y-cy)*this.scale}));
  }
  this.unitDisplayHistory??=new Map();for(const members of groups.values())for(const u of members)this.unitDisplayHistory.set(u.id,{...this.unitDisplayPoint(u)});
 }

 unitDisplayPoint(u){const offset=this.unitOffsets?.get(u.id),point=this.networkPositions?.get(u.id)||u;return offset?{x:wrapLongitude(point.x+offset.x/this.scale),y:point.y-offset.y/this.scale}:point;}
 shotDisplayPoint(sim,shot,point=shot){
  const source=this.renderUnits?.get(shot.sourceId)||sim.units.find(u=>u.id===shot.sourceId),target=(shot.targetMissile?this.renderMissiles:this.renderUnits)?.get(shot.targetId)||(shot.targetMissile?sim.missiles:sim.units).find(u=>u.id===shot.targetId),origin={x:shot.sx??shot.x,y:shot.sy??shot.y},total=target?distance(origin,target):0,progress=target?Math.max(0,Math.min(1,1-distance(point,target)/Math.max(.001,total))):0;
  const a=source?this.unitOffsets?.get(source.id):null,b=!shot.targetMissile&&target?this.unitOffsets?.get(target.id):null,dx=(a?.x||0)*(1-progress)+(b?.x||0)*progress,dy=(a?.y||0)*(1-progress)+(b?.y||0)*progress;
  return {x:wrapLongitude(point.x+dx/this.scale),y:point.y-dy/this.scale};
 }
 impactDisplayPoint(sim,blast){if(blast.targetMissile)return blast;const unit=this.renderUnits?.get(blast.targetId)||sim.units.find(u=>u.id===blast.targetId);return unit&&!unit.dead&&!unit.landed?this.unitDisplayPoint(unit):this.unitDisplayHistory?.get(blast.targetId)||blast;}
 unitCopies(u){const point=this.unitDisplayPoint(u);return this.copies(point.x,point.y);}
 unitScreen(u){const point=this.unitDisplayPoint(u);return this.project(point.x,point.y);}
 iconName(u){return unitSymbol(u);}
 iconSize(scale=1){return 18*(1+.1*Math.log2(this.zoom))*scale;}
 measureIcon(name,image){const canvas=document.createElement('canvas');canvas.width=image.naturalWidth;canvas.height=image.naturalHeight;const c=canvas.getContext('2d');c.drawImage(image,0,0);const {data}=c.getImageData(0,0,canvas.width,canvas.height);let left=canvas.width,top=canvas.height,right=-1,bottom=-1;for(let y=0;y<canvas.height;y++)for(let x=0;x<canvas.width;x++)if(data[(y*canvas.width+x)*4+3]>16){left=Math.min(left,x);right=Math.max(right,x);top=Math.min(top,y);bottom=Math.max(bottom,y);}this.iconBounds[name]=right<0?{cx:.5,cy:.5,width:1,height:1}:{cx:(left+right+1)/2/canvas.width,cy:(top+bottom+1)/2/canvas.height,width:(right-left+1)/canvas.width,height:(bottom-top+1)/canvas.height};}
 unitBox(u){const bounds=this.iconBounds[this.iconName(u)]||{width:1,height:1},size=this.iconSize()/Math.max(bounds.width,bounds.height),angle=TYPES[u.type]?.domain==='air'?Math.PI/2-u.heading:0,cos=Math.abs(Math.cos(angle)),sin=Math.abs(Math.sin(angle));return {halfWidth:Math.max(6,(bounds.width*cos+bounds.height*sin)*size/2+2),halfHeight:Math.max(6,(bounds.width*sin+bounds.height*cos)*size/2+2)};}
 unitIcon(u,x,y,color,scale=1){const c=this.ctx,name=this.iconName(u),image=this.textures[name];if(!image?.complete||!image.naturalWidth)return;const key=name+color;let tint=this.tintCache.get(key);if(!tint){tint=document.createElement('canvas');tint.width=image.naturalWidth;tint.height=image.naturalHeight;const tc=tint.getContext('2d');tc.drawImage(image,0,0);tc.globalCompositeOperation='source-in';tc.fillStyle=color;tc.fillRect(0,0,tint.width,tint.height);this.tintCache.set(key,tint);}const bounds=this.iconBounds[name]||{cx:.5,cy:.5,width:1,height:1},size=this.iconSize(scale)/Math.max(bounds.width,bounds.height);c.save();c.translate(x,y);if(TYPES[u.type]?.domain==='air'||u.type==='nuke'||u.type==='sam')c.rotate(Math.PI/2-u.heading);c.drawImage(tint,-bounds.cx*size,-bounds.cy*size,size,size);c.restore();}

 pickMissile(sim,x,y){const selected=sim.units.find(u=>u.id===this.selected&&u.team===sim.playerTeam&&u.type==='fighter'&&!u.dead&&!u.landed);if(!selected)return null;return sim.missiles.find(m=>!m.dead&&sim.hostile(selected.team,m.team)&&this.projectileVisible(sim,m)&&this.copies(m.x,m.y).some(p=>Math.hypot(p.x-x,p.y-y)<=10))||null;}
 pickCity(sim,x,y){if(sim.mode==='war'&&this.copies(106.8456,-6.2088).some(p=>Math.hypot(p.x-x,p.y-y)<=12))return {name:'Gedung DPR',x:106.8456,y:-6.2088,pop:1.5,initial:1.5,dead:false};let best=null,minimum=Infinity;for(const city of this.mapCities(sim)){const radius=Math.max(10,cityMarkerSize(city.pop)/Math.sqrt(2)+3);for(const p of this.copies(city.x,city.y)){const d=Math.hypot(p.x-x,p.y-y);if(d<=radius&&d<minimum){best=city;minimum=d;}}}return best;}
 pick(sim,x,y){this.layoutUnits(sim);if(sim.mode==='war'&&!sim.started)return null;let best=null,minimum=Infinity;for(const u of sim.units){if(u.dead||u.landed||!this.unitVisible(sim,u))continue;for(const p of this.unitCopies(u)){const box=this.unitBox(u),dx=p.x-x,dy=p.y-y,d=Math.hypot(dx,dy);if(Math.abs(dx)<=box.halfWidth&&Math.abs(dy)<=box.halfHeight&&d<minimum){best=u;minimum=d;}}}return best;}
}
