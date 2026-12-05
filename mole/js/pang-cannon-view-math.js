/* World-space cannon articulation and camera rays, using the original barrel pivot. */
(function(root){'use strict';const node=typeof module!=='undefined'&&module.exports,R=node?require('./clay-rig-runtime'):root.StudioRig,C=node?require('./pang-cannon-config'):root.MoleGame.PangCannonConfig;
 const T=p=>R.transform({translation:p}),S=n=>R.transform({scale:[n,n,n]}),RX=a=>R.transform({rotation:[Math.sin(a/2),0,0,Math.cos(a/2)]}),RY=a=>R.transform({rotation:[0,Math.sin(a/2),0,Math.cos(a/2)]}),sub=(a,b)=>a.map((x,i)=>x-b[i]);
 function analyze(model){const items=R.instances(model),box=R.bounds(model,items),chassis=items.filter(p=>p.name==='Blue rectangular chassis');if(!chassis.length)throw Error('Original cannon chassis missing');const base=R.bounds(model,chassis),barrelNames=new Set(),wheelOf=new Map();let pivot,muzzle,pivotWorld;
  function visit(i,parent,inside,wheel){const n=model.json.nodes[i],world=R.multiply(parent,R.transform(n)),barrel=inside||n.name==='BarrelPitchPivot',hub=/Wheel$/.test(n.name||'')?world:wheel;if(n.name==='BarrelPitchPivot'){pivotWorld=world;pivot=[world[12],world[13],world[14]];muzzle=R.point(world,[0,1.34,0]);}if(barrel)barrelNames.add(n.name);if(hub&&n.mesh!==undefined)wheelOf.set(n.name,hub);for(const c of n.children||[])visit(c,world,barrel,hub);}for(const i of model.json.scenes[model.json.scene||0].nodes)visit(i,R.identity(),false,null);if(!pivot||!muzzle)throw Error('Original cannon barrel missing');const interior=items.filter(i=>model.json.materials[i.primitive.material]?.name==='Dark barrel interior'&&barrelNames.has(i.name)),radii=[];for(const item of interior){const positions=R.accessor(model,item.primitive.attributes.POSITION),local=R.multiply(R.inverse(pivotWorld),item.world);for(let i=0;i<positions.length;i+=3){const p=R.point(local,[positions[i],positions[i+1],positions[i+2]]),r=Math.hypot(p[0],p[2]);if(Math.abs(p[1]-1.34)<.001&&r>.01)radii.push(r);}}if(!radii.length)throw Error('Original cannon bore geometry missing');const boreRadius=Math.min(...radii),height=box.high[1]-box.low[1];return{items,pivot,muzzle,height,barrelNames,wheelOf,turretNames:new Set(['Blue side cheek left','Blue side cheek right','Red barrel pivot cap','Red barrel pivot cap.001','Yellow barrel pivot center','Yellow barrel pivot center.001']),boreRadius,barrelBasis:pivotWorld,scale:(5.7*.7*1.3)/height,offset:[base.center[0],box.low[1],base.center[2]]};
 }
 // V1760 C: with bodyYaw the chassis keeps its own heading (wheels follow movement) and only the barrel turns to the target.
 function pose(rig,target,origin=anchor(),bodyYaw=null){if(bodyYaw!==null){const body=R.multiply(T(origin),R.multiply(S(rig.scale),R.multiply(RY(bodyYaw),T(rig.offset.map(x=>-x))))),pivot=R.point(body,rig.pivot),d=sub(target,pivot),pitch=Math.atan2(d[1],Math.hypot(d[0],d[2])),turn=Math.atan2(d[0],d[2])-bodyYaw,turret=R.multiply(body,R.multiply(T(rig.pivot),R.multiply(RY(turn),T(rig.pivot.map(x=>-x))))),barrel=R.multiply(turret,R.multiply(T(rig.pivot),R.multiply(RX(25*Math.PI/180-pitch),T(rig.pivot.map(x=>-x))))),muzzle=R.point(barrel,rig.muzzle);return{body,turret,barrel,muzzle,pivot,yaw:bodyYaw,pitch};}let yaw=0,body,pivot;for(let i=0;i<8;i++){body=R.multiply(T(origin),R.multiply(S(rig.scale),R.multiply(RY(yaw),T(rig.offset.map(x=>-x)))));pivot=R.point(body,rig.pivot);const d=sub(target,pivot);yaw=Math.atan2(d[0],d[2]);}body=R.multiply(T(origin),R.multiply(S(rig.scale),R.multiply(RY(yaw),T(rig.offset.map(x=>-x)))));pivot=R.point(body,rig.pivot);const d=sub(target,pivot),pitch=Math.atan2(d[1],Math.hypot(d[0],d[2])),delta=25*Math.PI/180-pitch,barrel=R.multiply(body,R.multiply(T(rig.pivot),R.multiply(RX(delta),T(rig.pivot.map(x=>-x))))),muzzle=R.point(barrel,rig.muzzle);return{body,barrel,muzzle,pivot,yaw,pitch};}
 function inverse64(m){const rows=Array.from({length:4},(_,r)=>Array.from({length:8},(_,c)=>c<4?m[c*4+r]:+(c-4===r)));for(let c=0;c<4;c++){let pivot=c;for(let r=c+1;r<4;r++)if(Math.abs(rows[r][c])>Math.abs(rows[pivot][c]))pivot=r;[rows[c],rows[pivot]]=[rows[pivot],rows[c]];const d=rows[c][c];if(Math.abs(d)<1e-15)throw Error('Invalid cannon camera matrix');for(let k=0;k<8;k++)rows[c][k]/=d;for(let r=0;r<4;r++)if(r!==c){const f=rows[r][c];for(let k=0;k<8;k++)rows[r][k]-=f*rows[c][k];}}return Float64Array.from({length:16},(_,i)=>rows[i%4][4+Math.floor(i/4)]);}
 const Beach=node?require('./pang-cannon-beach'):root.MoleGame.PangCannonBeach,cameras=new Map();
 function camera(aspect){const key=Number(aspect).toFixed(8);if(cameras.has(key))return cameras.get(key);const eye=C.scene.eye,projection=R.perspective(2*Math.atan(Math.tan(C.scene.fov*Math.PI/360)*Math.max(1,C.scene.aspect/aspect)),aspect,.1,C.scene.far),beach=Beach.layout(aspect),desired=beach.horizon/beach.height;let lo=-60,hi=45;for(let i=0;i<40;i++){const y=(lo+hi)/2,v=project(R.multiply(projection,R.lookAt(eye,[0,y,C.scene.lookAt[2]])),[0,-.18,360])[1];if(v<desired)lo=y;else hi=y;}const view=R.lookAt(eye,[0,(lo+hi)/2,C.scene.lookAt[2]]),vp=R.multiply(projection,view),result={eye,view,vp,inverse:inverse64(vp),beach};if(cameras.size>16)cameras.clear();cameras.set(key,result);return result;}
 function anchor(aspect=C.scene.aspect){const c=camera(aspect),r=ray(c,.5,C.scene.cannonAnchorV),d=r.to.map((x,i)=>x-r.from[i]),t=(1.8-r.from[2])/d[2];return r.from.map((x,i)=>x+d[i]*t);}
 function groundAt(camera,u,v,y){
  const line=ray(camera,u,v),delta=line.to.map((value,i)=>value-line.from[i]);
  if(Math.abs(delta[1])<1e-9)return null;
  const t=(y-line.from[1])/delta[1];
  return line.from.map((value,i)=>value+delta[i]*t);
 }
 function fortressFrame(camera){
  const {width,height,shore}=camera.beach;
  const wallHeight=1.02*width*(279/1170)/height;
  return {height:wallHeight,top:shore/height+.045-.82*wallHeight};
 }
 function foregroundScale(camera,point){
  const wall=fortressFrame(camera),start=wall.top+wall.height;
  const v=project(camera.vp,point)[1];
  const t=Math.max(0,Math.min(1,(v-start)/(1-start)));
  return 1-.15*t*t*(2-t);
 }
 function cannonTravel(camera,y){
  const wall=fortressFrame(camera);
  const clearance=2.5*C.visual.playerCannonScale;
  const zMin=groundAt(camera,.5,.995,y)[2]+clearance;
  const zMax=groundAt(camera,.5,wall.top+wall.height,y)[2]-clearance;
  return {zMin,zMax,halfWidth(z){
   const unit=Math.abs(project(camera.vp,[1,y,z])[0]-.5);
   return Math.max(0,.5/unit-clearance);
  }};
 }
 function krakenShelterZ({zMin,zMax}){return zMax-(zMax-zMin)*C.krakenWave.shelterFraction;}
 function edgeWeight(u){
  const t=Math.max(0,Math.min(1,(Math.abs(2*u-1)-.28)/.60));
  return t*t*(3-2*t);
 }
 function cannonEdge(camera,base){
  return [base[0],base[2],.80*edgeWeight(project(camera.vp,base)[0])];
 }
 function correctCannonPoint(camera,point,edge){
  const [x,y,z]=point,[anchorX,anchorZ,strength]=edge,m=camera.vp;
  if(!strength)return point;
  const depth=m[7]*y+m[11]*z+m[15],axisDepth=m[7]*y+m[11]*anchorZ+m[15];
  if(depth<=.15||axisDepth<=.15)return point;
  return [x+anchorX*(depth/axisDepth-1)*strength,y,z];
 }
 function cannonAimPose(rig,target,origin,bodyYaw,camera,drop=0){
  const edge=cannonEdge(camera,[origin[0],origin[1]+drop,origin[2]]);
  const correctedTarget=[target[0],target[1]-drop,target[2]];
  let aimPose=pose(rig,correctedTarget,origin,bodyYaw);
  const [x,y,z]=aimPose.pivot;
  const offsetX=correctCannonPoint(camera,[x,y+drop,z],edge)[0]-x;
  if(offsetX){
   correctedTarget[0]-=offsetX;
   aimPose=pose(rig,correctedTarget,origin,bodyYaw);
  }
  // Only the chassis is reshaped. The bore stays straight and meets the corrected pivot.
  return {...aimPose,edge,mountOffset:[offsetX,drop,0]};
 }
 function unproject(inverse,p){const v=[...p,1],out=[0,0,0,0];for(let row=0;row<4;row++)for(let col=0;col<4;col++)out[row]+=inverse[col*4+row]*v[col];return out.slice(0,3).map(x=>x/out[3]);}
 function aim(camera,u,v){const a=unproject(camera.inverse,[u*2-1,1-v*2,-1]),b=unproject(camera.inverse,[u*2-1,1-v*2,1]),d=sub(b,a);let t=(220-a[2])/d[2];if(d[1]<0){const ground=-a[1]/d[1];if(ground>0&&ground<t)t=ground;}return a.map((x,i)=>x+d[i]*t);}
 function project(vp,p){const v=[...p,1],o=[0,0,0,0];for(let r=0;r<4;r++)for(let c=0;c<4;c++)o[r]+=vp[c*4+r]*v[c];return[(o[0]/o[3]+1)/2,(1-o[1]/o[3])/2];}
 function ray(camera,u,v){return{from:unproject(camera.inverse,[u*2-1,1-v*2,-1]),to:aim(camera,u,v)};}
 const api={analyze,pose,camera,anchor,aim,project,ray,groundAt,fortressFrame,foregroundScale,cannonTravel,krakenShelterZ,edgeWeight,cannonEdge,correctCannonPoint,cannonAimPose};if(node)module.exports=api;else root.MoleGame.PangCannonViewMath=api;
})(typeof window!=='undefined'?window:globalThis);
