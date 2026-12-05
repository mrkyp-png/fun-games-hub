/* Deterministic continuous collision helpers. No renderer or existing game mutation. */
(function(root){'use strict';
 const add=(a,b)=>a.map((x,i)=>x+b[i]),sub=(a,b)=>a.map((x,i)=>x-b[i]),mul=(a,k)=>a.map(x=>x*k),dot=(a,b)=>a.reduce((n,x,i)=>n+x*b[i],0),length=a=>Math.hypot(...a),unit=a=>{const n=length(a);if(!n)throw Error('Zero direction');return mul(a,1/n);},lerp=(a,b,t)=>add(a,mul(sub(b,a),t));
 function sphere(a,b,c,r){const v=sub(b,a),o=sub(a,c),q=dot(o,o)-r*r;if(q<=0)return 0;const d=dot(v,v);if(d<1e-15)return null;const h=dot(o,v),disc=h*h-d*q;if(disc<0)return null;const t=(-h-Math.sqrt(disc))/d;return t>=0&&t<=1?t:null;}
 function movingSpheres(a,b,r,c,d,s){return sphere(sub(a,c),sub(b,d),[0,0,0],r+s);}
 function ellipsoid(a,b,center,half,r=0){return sphere(sub(a,center).map((v,i)=>v/(half[i]+r)),sub(b,center).map((v,i)=>v/(half[i]+r)),[0,0,0],1);}
 function holeRim(a,b,h,r=0){if(h.shear){const local=p=>[p[0]-h.pos[0]-h.shear*(p[2]-h.pos[2]),p[1]-h.pos[1],p[2]-h.pos[2]];return holeRim(local(a),local(b),{pos:[0,0,0],radius:h.radius},r*(1+Math.abs(h.shear)));}const q=h.radius;if(!q)return null;const broad=bounds(add(h.pos,[0,q*.1,0]),[q*1.05,q*.11,q*1.05]);if(box(a,b,broad.min,broad.max,r)===null)return null;let nearest=null;for(let i=0;i<16;i++){const angle=i*Math.PI/8,c=add(h.pos,[Math.cos(angle)*q*.8,q*.1,Math.sin(angle)*q*.8]),t=ellipsoid(a,b,c,[q*.24,q*.1,q*.24],r);if(t!==null&&(nearest===null||t<nearest))nearest=t;}return nearest;}
 function box(a,b,min,max,r=0){const v=sub(b,a);let entry=0,exit=1;for(let i=0;i<3;i++){const lo=min[i]-r,hi=max[i]+r;if(Math.abs(v[i])<1e-12){if(a[i]<lo||a[i]>hi)return null;continue;}let x=(lo-a[i])/v[i],y=(hi-a[i])/v[i];if(x>y)[x,y]=[y,x];entry=Math.max(entry,x);exit=Math.min(exit,y);if(entry>exit)return null;}return entry;}
 function meshCollider(positions,indices){
  const count=(indices?.length??positions.length/3)/3;
  const order=Uint32Array.from({length:count},(_,i)=>i);
  const limits=new Float32Array(count*6);
  function vertex(id,corner){return (indices?.[id*3+corner]??(id*3+corner))*3;}
  for(let id=0;id<count;id++){
   const a=vertex(id,0),b=vertex(id,1),c=vertex(id,2),at=id*6;
   for(let axis=0;axis<3;axis++){
    limits[at+axis]=Math.min(positions[a+axis],positions[b+axis],positions[c+axis]);
    limits[at+axis+3]=Math.max(positions[a+axis],positions[b+axis],positions[c+axis]);
   }
  }
  function build(start,end){
   const min=[Infinity,Infinity,Infinity],max=[-Infinity,-Infinity,-Infinity];
   for(let i=start;i<end;i++)for(let axis=0;axis<3;axis++){
    const at=order[i]*6+axis;
    min[axis]=Math.min(min[axis],limits[at]);
    max[axis]=Math.max(max[axis],limits[at+3]);
   }
   const node={min,max,start,end};
   if(end-start<=16)return node;
   const extent=sub(max,min),axis=extent.indexOf(Math.max(...extent)),mid=min[axis]+max[axis];
   let split=start;
   for(let i=start;i<end;i++){
    const at=order[i]*6+axis;
    if(limits[at]+limits[at+3]>=mid)continue;
    const index=order[i];order[i]=order[split];order[split++]=index;
   }
   if(split>start&&split<end){
    node.left=build(start,split);node.right=build(split,end);
   }
   return node;
  }
  return {positions,order,vertex,root:count?build(0,count):null};
 }
 const cross=(a,b)=>[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]];
 function sweptEdge(a,b,p,q,r){
  let first=sphere(a,b,p,r);
  const last=sphere(a,b,q,r);
  if(last!==null&&(first===null||last<first))first=last;
  const d=sub(q,p),size=length(d);
  if(size<1e-9)return first;
  const axis=mul(d,1/size),start=sub(a,p),end=sub(b,p),x=dot(start,axis),y=dot(end,axis);
  const side=sphere(sub(start,mul(axis,x)),sub(end,mul(axis,y)),[0,0,0],r);
  if(side!==null){
   const along=x+(y-x)*side;
   if(along>=0&&along<=size&&(first===null||side<first))first=side;
  }
  return first;
 }
 function sweptTriangle(a,b,p,q,r,radius){
  const ab=sub(q,p),ac=sub(r,p),area=cross(ab,ac),size=length(area);
  if(size<1e-10)return null;
  const normal=mul(area,1/size),d0=dot(sub(a,p),normal),d1=dot(sub(b,p),normal),speed=d1-d0;
  const t=Math.abs(d0)<=radius?0:Math.abs(speed)>1e-10?(Math.sign(d0)*radius-d0)/speed:null;
  if(t!==null&&t>=0&&t<=1){
   const d=d0+speed*t,point=sub(lerp(a,b,t),mul(normal,d));
   if(dot(cross(ab,sub(point,p)),normal)>=-1e-9
      &&dot(cross(sub(r,q),sub(point,q)),normal)>=-1e-9
      &&dot(cross(sub(p,r),sub(point,r)),normal)>=-1e-9)return t;
  }
  if(!radius)return null;
  let hit=null;
  for(const [x,y] of [[p,q],[q,r],[r,p]]){
   const edge=sweptEdge(a,b,x,y,radius);
   if(edge!==null&&(hit===null||edge<hit))hit=edge;
  }
  return hit;
 }
 function hitMesh(collider,a,b,radius=0){
  if(!collider.root)return null;
  const {positions,order,vertex}=collider;
  let best=Infinity;
  function visit(node){
   const boxHit=box(a,b,node.min,node.max,radius);
   if(boxHit===null||boxHit>=best)return;
   if(node.left){visit(node.left);visit(node.right);return;}
   for(let i=node.start;i<node.end;i++){
    const triangle=order[i];
    const corners=[0,1,2].map(c=>{const at=vertex(triangle,c);return [positions[at],positions[at+1],positions[at+2]];});
    const hit=sweptTriangle(a,b,...corners,radius);
    if(hit!==null&&hit<best)best=hit;
   }
  }
  visit(collider.root);
  return best<Infinity?best:null;
 }
 function first(hits){return hits.filter(x=>x.t!==null&&Number.isFinite(x.t)).sort((a,b)=>Math.abs(a.t-b.t)<1e-5?(b.priority||0)-(a.priority||0):a.t-b.t)[0]||null;}
 function bounds(center,half){return{min:sub(center,half),max:add(center,half)};}
 function directionFromFlight(origin,target,seconds){if(!(seconds>0&&Number.isFinite(seconds)))throw Error('Projectile flight policy must be supplied from the confirmed source');return mul(sub(target,origin),1/seconds);}
 const api={add,sub,mul,dot,length,unit,lerp,sphere,movingSpheres,ellipsoid,holeRim,box,meshCollider,hitMesh,first,bounds,directionFromFlight};if(typeof module!=='undefined'&&module.exports)module.exports=api;else root.MoleGame.PangCannonPhysics=api;
})(typeof window!=='undefined'?window:globalThis);
