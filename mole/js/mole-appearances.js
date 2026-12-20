/* Appearance assets are independent of costume inventory and gameplay rules. */
(function(root){'use strict';
const R=root.StudioRig,MG=root.MoleGame=root.MoleGame||{};
const styles=['mohawk','spiky','curly','forelock'],names={mohawk:'Mohawk',spiky:'Spiky',curly:'Curly',forelock:'Forelock'};
const hex={mohawk:['#D8BE98','#733B50'],spiky:['#DCA88E','#35465F'],curly:['#B9AA99','#985B3E'],forelock:['#DFCD98','#356B65']};
function linear(s){return [1,3,5].map(i=>{const v=parseInt(s.slice(i,i+2),16)/255;return v<=.04045?v/12.92:Math.pow((v+.055)/1.055,2.4)}).concat(1)}
const palettes=Object.fromEntries(styles.map(id=>[id,{body:linear(hex[id][0]),hair:linear(hex[id][1])}])),loads=new Map();
function load(id){if(!loads.has(id))loads.set(id,fetch('assets/characters-v1689/hair-'+id+'.glb').then(r=>{if(!r.ok)throw Error('Hair model '+r.status);return r.arrayBuffer()}).then(R.parseGLB).catch(e=>{loads.delete(id);throw e}));return loads.get(id)}
function random(random=Math.random){return styles[Math.min(3,Math.max(0,Math.floor(random()*4)))]}
function hairStyle(node){return node?.extras?.appearanceStyle||null}
async function prepare(model,ids=styles){
 const hairs=await Promise.all(ids.map(load)),g=JSON.parse(JSON.stringify(model.json));let bin=new Uint8Array(model.bin);const runtime=R.prepare({json:g,bin}),worlds=R.pose(runtime,null,0,false),head=g.nodes.findIndex(n=>n.name==='Head');
 if(head<0)throw Error('Appearance requires Head joint');const bindInverse=Array.from(R.inverse(worlds[head]));
 for(let h=0;h<hairs.length;h++){
  const source=hairs[h],s=source.json,bo=bin.length,ao=g.accessors.length,vo=g.bufferViews.length,mo=g.meshes.length,ma=g.materials.length,no=g.nodes.length,so=g.skins.length;
  const joined=new Uint8Array(bo+source.bin.length);joined.set(bin);joined.set(source.bin,bo);bin=joined;
  g.bufferViews.push(...s.bufferViews.map(v=>({...v,buffer:0,byteOffset:(v.byteOffset||0)+bo})));
  g.accessors.push(...s.accessors.map(a=>({...a,bufferView:a.bufferView+vo})));
  g.materials.push(...s.materials.map(m=>({...m,pbrMetallicRoughness:{...m.pbrMetallicRoughness,baseColorFactor:palettes[ids[h]].hair}})));
  g.meshes.push(...s.meshes.map(m=>({...m,primitives:m.primitives.map(p=>({...p,indices:p.indices===undefined?undefined:p.indices+ao,material:p.material+ma,attributes:Object.fromEntries(Object.entries(p.attributes).map(([k,v])=>[k,v+ao]))}))})));
  g.skins.push(...s.skins.map(sk=>({...sk,joints:sk.joints.map(n=>n+no),inverseBindMatrices:sk.inverseBindMatrices+ao,...(sk.skeleton===undefined?{}:{skeleton:sk.skeleton+no})})));
  g.nodes.push(...s.nodes.map(n=>({...n,...(n.children?{children:n.children.map(c=>c+no)}:{}),...(n.mesh===undefined?{}:{mesh:n.mesh+mo}),...(n.skin===undefined?{}:{skin:n.skin+so}),extras:{...n.extras,appearanceStyle:ids[h]}})));
  for(const a of s.animations||[])g.animations.push({...a,samplers:a.samplers.map(t=>({...t,input:t.input+ao,output:t.output+ao})),channels:a.channels.map(c=>({...c,target:{...c.target,node:c.target.node+no}}))});
  const container=s.nodes.findIndex(n=>n.name==='HairAsset_'+names[ids[h]]);if(container<0)throw Error('Missing hair attachment');const n=g.nodes[container+no];delete n.translation;delete n.rotation;delete n.scale;n.matrix=bindInverse;g.nodes[head].children=(g.nodes[head].children||[]).concat(container+no);
 }
 g.buffers=[{byteLength:bin.length}];return {json:g,bin};
}
// 주둥이: 원래 몸색 대비 주둥이 밝기 비율을 새 몸색에 그대로 적용(같은 계열의 연한 색)
const baseBody=[0.68668532,0.51491767,0.31398872,1];
function muzzleColor(material,body){const m=material.pbrMetallicRoughness?.baseColorFactor||[1,1,1,1];return [0,1,2].map(k=>Math.min(1,body[k]*m[k]/baseBody[k])).concat(m[3]??1)}
function materialColor(material,id){const p=palettes[id];if(!p)return material.pbrMetallicRoughness?.baseColorFactor||[1,1,1,1];if(material.name==='Muzzle peach cream')return muzzleColor(material,p.body);return ['Clay warm caramel','Feet cocoa'].includes(material.name)?p.body:material.pbrMetallicRoughness?.baseColorFactor||[1,1,1,1]}
function vertexColors(model,primitive,id){
 const index=primitive.attributes.COLOR_0;if(index===undefined)return null;const original=R.accessor(model,index),material=model.json.materials[primitive.material];
 if(material.name!=='Head smooth tone'||!palettes[id])return original;
 const old=model.json.materials.find(m=>m.name==='Clay warm caramel').pbrMetallicRoughness.baseColorFactor,newColor=palettes[id].body,width=model.json.accessors[index].type==='VEC3'?3:4,result=new Float32Array(original);
 for(let i=0;i<result.length;i+=width)for(let k=0;k<3;k++)result[i+k]=Math.min(1,Math.max(0,original[i+k]/old[k]*newColor[k]));return result;
}
function paint(model,id){
 const g=model.json;for(const mesh of g.meshes)for(const primitive of mesh.primitives){if(g.materials[primitive.material].name!=='Head smooth tone')continue;const original=g.accessors[primitive.attributes.COLOR_0],colors=vertexColors(model,primitive,id),offset=model.bin.length,next=new Uint8Array(offset+colors.byteLength);next.set(model.bin);next.set(new Uint8Array(colors.buffer),offset);model.bin=next;const vi=g.bufferViews.push({buffer:0,byteOffset:offset,byteLength:colors.byteLength,target:34962})-1;primitive.attributes.COLOR_0=g.accessors.push({bufferView:vi,componentType:5126,count:original.count,type:original.type})-1;}
 for(const m of g.materials)m.pbrMetallicRoughness={...m.pbrMetallicRoughness,baseColorFactor:materialColor(m,id)};g.buffers[0].byteLength=model.bin.length;return model;
}
let repairCostume;
function arcadeRepair() {
 if(!repairCostume)repairCostume=fetch('assets/home3d/mole-arcade-repair.glb')
  .then(response=>{if(!response.ok)throw Error('Arcade repair costume '+response.status);return response.arrayBuffer();})
  .then(R.parseGLB).catch(()=>{repairCostume=null;return null;});
 return repairCostume;
}
// V1812 C: 리듬팡 비치 2~4번 두더지 복장(뼈 고정 부품, review/beach-costumes/export.cjs)
const wornCostumes=new Map();
function wornCostume(id){if(!wornCostumes.has(id))wornCostumes.set(id,fetch('assets/home3d/mole-costume-'+id+'.glb').then(r=>{if(!r.ok)throw Error('Costume '+id+' '+r.status);return r.arrayBuffer();}).then(R.parseGLB).catch(()=>{wornCostumes.delete(id);return null;}));return wornCostumes.get(id);}
function costumeParts(model,costume) {
 if(!costume)return [];
 return R.instances(costume).flatMap(({name,primitive})=>{
  const joint=model.json.nodes.findIndex(node=>node.name===name);
  return joint<0?[]:[{joint,primitive}];
 });
}
// V1842 C 사용자: 광장 조끼 기준 — 팔꿈치(Forearm 평균)가 몸통보다 올라간 만큼(점프 0.5배·날갯짓 0.7배) 조끼를 모양 그대로 위로
const liftRest=new WeakMap();
function vestLift(runtime,worlds,clip,factor,higherArm=false){ // higherArm: 두 팔꿈치 평균 대신 더 높은 쪽(한 손만 들어도 올라감, V1843 C 춤)
 if(!liftRest.has(runtime)){const nodes=runtime.model.json.nodes,at=n=>nodes.findIndex(x=>x.name===n),ids=[at('Body'),at('Forearm.L'),at('Forearm.R')],rest=R.pose(runtime,null,0,false),parent=new Int32Array(nodes.length).fill(-1);nodes.forEach((n,i)=>(n.children||[]).forEach(c=>parent[c]=i));
  const under=(i,top)=>{for(;i>=0;i=parent[i])if(i===top)return true;return false},head=at('Head');
  liftRest.set(runtime,ids.every(i=>i>=0)?{ids,base:(rest[ids[1]][13]+rest[ids[2]][13])/2-rest[ids[0]][13],moved:nodes.map((n,i)=>under(i,ids[0])&&!under(i,head))}:null);}
 const r=liftRest.get(runtime);if(!r)return {lift:0,worlds};
 const elbow=higherArm?Math.max(worlds[r.ids[1]][13],worlds[r.ids[2]][13]):(worlds[r.ids[1]][13]+worlds[r.ids[2]][13])/2;
 const lift=(factor??(clip==='Flap'?.7:.5))*Math.max(0,elbow-worlds[r.ids[0]][13]-r.base);
 if(!lift)return {lift,worlds};
 const up=R.transform({translation:[0,lift,0]});return {lift,worlds:worlds.map((w,i)=>r.moved[i]?R.multiply(up,w):w)}; // 몸통과 그 아래 뼈(머리 쪽 제외)만 올림 → 고글 등 머리 부품은 그대로
}
// V1844 C 사용자: 일자 눈썹 = 곧은 직선 — 눈썹 점을 좌우 위치별 가운데 선이 한 높이가 되게 위아래로 옮김(두께 그대로). 'Eyebrow' 재질 부품의 새 위치 배열
const BROW_DROP=.04; // V1845 C 사용자: 일자 눈썹 아래로 좀(고글에 닿지 않게)
function straightBrow(model,primitive){
 const P=R.accessor(model,primitive.attributes.POSITION),out=new Float32Array(P),N=24;
 for(const side of [1,-1]){
  const idx=[];for(let v=0;v<P.length/3;v++)if((P[v*3]>=0?1:-1)===side)idx.push(v);if(!idx.length)continue;
  let lo=Infinity,hi=-Infinity;for(const v of idx){lo=Math.min(lo,P[v*3]);hi=Math.max(hi,P[v*3]);}
  const span=hi-lo||1,bin=x=>Math.min(N-1,Math.floor((x-lo)/span*N)),mn=new Array(N).fill(Infinity),mx=new Array(N).fill(-Infinity);
  for(const v of idx){const b=bin(P[v*3]);mn[b]=Math.min(mn[b],P[v*3+1]);mx[b]=Math.max(mx[b],P[v*3+1]);}
  const mid=mn.map((a,b)=>Number.isFinite(a)?(a+mx[b])/2:null),known=mid.map((m,b)=>m===null?null:b).filter(b=>b!==null),avg=known.reduce((s,b)=>s+mid[b],0)/known.length;
  const center=x=>{const t=Math.max(known[0],Math.min(known[known.length-1],(x-lo)/span*N-.5));let a=known[0],c=known[known.length-1];for(const b of known){if(b<=t)a=b;if(b>=t){c=b;break;}}return a===c?mid[a]:mid[a]+(mid[c]-mid[a])*(t-a)/(c-a);};
  for(const v of idx)out[v*3+1]=P[v*3+1]-center(P[v*3])+avg-BROW_DROP;
 }
 return out;
}
// V1844 C 사용자: 'angry' 화난 눈썹(안쪽 끝을 아래로 기울임). 머리가 움직인 만큼 따라감
const BROW_ANGRY=.38,browIds=new WeakMap();
function browShape(runtime,worlds,kind){
 if(!browIds.has(runtime)){const nodes=runtime.model.json.nodes,at=n=>nodes.findIndex(x=>x.name===n),head=at('Head');browIds.set(runtime,{head,rest:head<0?null:R.pose(runtime,null,0,false)[head],brows:[at('Brow.L'),at('Brow.R')].filter(i=>i>=0)});}
 const {head,rest,brows}=browIds.get(runtime);if(head<0||!kind)return worlds;
 const H=R.multiply(worlds[head],R.inverse(rest)),Hi=R.inverse(H); // 머리가 휴식 자세에서 움직인 만큼 — 그 안에서는 두더지 좌표(위 Y·앞 Z·옆 X)
 for(const k of brows){const local=R.multiply(Hi,worlds[k]),p=[local[12],local[13],local[14]],side=p[0]>=0?1:-1;
  const shape=R.transform({rotation:[0,0,Math.sin(side*BROW_ANGRY/2),Math.cos(side*BROW_ANGRY/2)]});
  const about=R.multiply(R.multiply(R.transform({translation:p}),shape),R.transform({translation:p.map(v=>-v)}));
  worlds[k]=R.multiply(H,R.multiply(about,local));}
 return worlds;
}
// V1843 C 사용자: 세이프찬스 조끼도 주황 조끼와 똑같이 — 머리 위쪽 점(고글, 높이 1.95 위·머리 뼈 위주)은 머리 뼈, 나머지는 몸통 뼈에 딱 붙임(팔·머리 무게가 섞여 늘어나던 것 제거)
// V1855 C 사용자: 파마머리 = 새 두더지(review/beach-hair 블렌더) — 옛 곱슬(털모자 같음) 부품은 curly-old 로 바꿔 안 그리고, 새 파마를 몸 스킨(머리 뼈)으로 붙인 모델을 돌려줌
// V1860 C: 머리 뼈에 붙는 부품(파마·밀짚모자)을 몸 스킨에 붙여 새 모델로 돌려줌
function attachHead(model,src,name,matName,extras,before,remap){
 const g=JSON.parse(JSON.stringify(model.json)),s=src.json,bo=model.bin.length;let bin=new Uint8Array(bo+src.bin.length);bin.set(model.bin);bin.set(src.bin,bo);
 const vo=g.bufferViews.length,ao=g.accessors.length,mo=g.meshes.length,skin=g.nodes.findIndex(n=>n.name==='Mole_Clay_Skin');if(skin<0)return model;
 g.bufferViews.push(...s.bufferViews.map(v=>({...v,buffer:0,byteOffset:(v.byteOffset||0)+bo})));g.accessors.push(...s.accessors.map(a=>({...a,bufferView:a.bufferView+vo})));
 const mat=(g.materials=g.materials||[]).push({name:matName,pbrMetallicRoughness:{baseColorFactor:[1,1,1,1]}})-1;g.meshes.push(...s.meshes.map(m=>({...m,primitives:m.primitives.map(p=>({...p,material:mat,attributes:Object.fromEntries(Object.entries(p.attributes).map(([k,v])=>[k,v+ao])),...(p.indices===undefined?{}:{indices:p.indices+ao})}))})));
 // V1857 C: 행동 두더지(음료·방귀·도둑)는 뼈 순서가 달라 5번 = 오른손 → 파마가 손을 따라감. 대상 모델의 실제 머리 뼈 번호로 다시 씀
 const hj=g.skins[g.nodes[skin].skin].joints.findIndex(n=>g.nodes[n].name==='Head');
 if(hj>=0)for(const m of g.meshes.slice(mo))for(const p of m.primitives){const cnt=g.accessors[p.attributes.JOINTS_0].count,data=new Uint16Array(cnt*4);if(remap){const J=R.accessor({json:g,bin},p.attributes.JOINTS_0),drop=new Uint8Array(cnt);for(let i=0;i<cnt*4;i++){const r=remap(Math.round(J[i]),i%4===0);if(r<0)drop[i>>2]=1;data[i]=Math.max(0,r);}if(p.indices!==undefined&&drop.some(Boolean)){const I=R.accessor({json:g,bin},p.indices),keep=[];for(let k=0;k<I.length;k+=3)if(!drop[I[k]]&&!drop[I[k+1]]&&!drop[I[k+2]])keep.push(I[k],I[k+1],I[k+2]);const id=new Uint32Array(keep),o2=(bin.length+3)&~3,nb=new Uint8Array(o2+id.byteLength);nb.set(bin);nb.set(new Uint8Array(id.buffer),o2);bin=nb;const v2=g.bufferViews.push({buffer:0,byteOffset:o2,byteLength:id.byteLength})-1;p.indices=g.accessors.push({bufferView:v2,componentType:5125,count:id.length,type:'SCALAR'})-1;}}else for(let i=0;i<cnt;i++)data[i*4]=hj;const off=(bin.length+3)&~3,next=new Uint8Array(off+data.byteLength);next.set(bin);next.set(new Uint8Array(data.buffer),off);bin=next;const v=g.bufferViews.push({buffer:0,byteOffset:off,byteLength:data.byteLength})-1;p.attributes.JOINTS_0=g.accessors.push({bufferView:v,componentType:5123,count:cnt,type:'VEC4'})-1;}
 if(before)before(g);
 const idx=g.nodes.push({name,mesh:mo,skin:g.nodes[skin].skin,extras})-1,parent=g.nodes.findIndex(n=>(n.children||[]).includes(skin));
 if(parent>=0)g.nodes[parent].children.push(idx);else for(const sc of g.scenes||[])if(sc.nodes.includes(skin))sc.nodes.push(idx);
 g.buffers=[{byteLength:bin.length}];return {json:g,bin};
}
function permHair(model,perm){return perm?attachHead(model,perm,'Perm_Hair','Perm hair',{appearanceStyle:'curly'},g=>{for(const n of g.nodes)if(n.extras?.appearanceStyle==='curly')n.extras={...n.extras,appearanceStyle:'curly-old'};}):model;}
// V1860 C 사용자: 광장·진입 화면 모히칸 두더지에 밀짚모자(모히칸·이마 고글은 쓰는 쪽에서 숨김)
// V1860 C 사용자: 점프하면 모자가 머리에서 떴다가 떨어져 다시 얹힘 — 모자는 머리보다 약한 중력(7.5×머리크기/초²)으로 떠 있다가 내려옴. 크게 솟을 때만(머리크기 1.2배/초 이상) 떠오름. 반환 = 머리 위로 뜬 높이
function hatHop(st,y,t,unit){
 if(!(st.t>=0)||t-st.t>.25||t<st.t){st.t=t;st.py=y;st.h=y;st.v=0;return 0;}
 const dt=t-st.t;if(dt<=0)return Math.max(0,Math.min(st.h-y,.5*unit));const hv=(y-st.py)/dt;st.t=t;st.py=y;
 if(Math.abs(hv)>12*unit){st.h=y;st.v=0;return 0;}/* V1864 C 사용자: 모자가 올라간 뒤 안 내려옴 — 순간이동(배·문)으로 머리가 한 번에 튀면 모자를 하늘로 쏘던 것 막음 */
 st.v-=(st.v<0?22:7.5)*unit*dt;/* V1864 C 사용자: 올라간 뒤 떨어질 땐 빠르게 복귀 */st.h+=st.v*dt;if(st.h<=y){st.h=y;st.v=hv>1.2*unit?Math.min(hv*1.05,5*unit):Math.max(st.v,hv);}if(st.h-y>.5*unit){st.h=y+.5*unit;if(st.v>0)st.v=0;}/* 모자는 머리 위 0.5배 높이를 넘지 않고 거기서부터 떨어짐 */
 return Math.min(st.h-y,.5*unit);
}
// V1864 C 사용자: 모자 뜰 때 모히칸이 자연스럽게 — 용수철로 솟아 살짝 넘쳤다 출렁이며 제자리, 모자가 머리에 가까워지면 먼저 빠르게 눌림. lift = 모자 뜬 정도(0~1), 반환 = 모히칸 길이 비율(0=짧게, 1=원래, 넘침 1.15까지)
function hairSpring(st,lift,t){const dt=st.t>=0&&t>st.t&&t-st.t<.25?t-st.t:0;st.t=t;st.k=st.k||0;st.v=st.v||0;if(dt>0){const target=lift>.2?1:0;st.v+=(320*(target-st.k)-18*st.v)*dt;st.k+=st.v*dt;}const cap=Math.max(0,(lift-.2)*1.6);/* V1899 C 사용자: 모자가 뜬 뒤 대머리로 있다가 늦게 나옴 → 모자가 조금(20%)만 떠도 바로 솟기 시작 */st.k=Math.max(0,Math.min(1.15,st.k,cap));if(st.k===cap&&st.v>0)st.v=0;/* V1868 C 사용자: 춤출 때 모자 위로 머리카락 삐져나옴 → 모자가 거의 다 떴을 때부터 자람 */return st.k;}
function strawHat(model,hat){return hat?attachHead(model,hat,'Straw_Hat','Straw hat',{strawHat:true}):model;}
// 사용자: 광장 두더지 레벨 안경(Lv50 동그라미·Lv75 별·Lv100 각진) — 머리 뼈에 붙임, 그릴지는 레벨로
function glassesOn(model,src,kind){return src?attachHead(model,src,'Glasses_'+kind,'Glasses '+kind,{glasses:kind}):model;}
// 사용자(V2236 C): 장착 코스튬을 광장 두더지가 입음 — 코스튬 옷(비치 두더지 v47 뼈 순서로 입혀 둔 것)의 뼈 번호를 이름으로 광장 두더지 뼈 번호에 다시 맞춰 붙임
const V47_JOINTS=['Root','Body','Armpit.L','Armpit.R','BombCarry','Head','Brow.L','Brow.R','Eye.L','Eye.R','HappyEye.L','HappyEye.R','Jaw','Tongue','MouthCorner.L','MouthCorner.R','Nose','Whisker1.L','Whisker1.R','Whisker2.L','Whisker2.R','PainEye.L','PainEye.R','Tail','UpperArm.L','Forearm.L','Hand.L','Finger1.L','Finger2.L','Finger3.L','Thumb.L','UpperArm.R','Forearm.R','Hand.R','Finger1.R','Finger2.R','Finger3.R','Thumb.R','Foot.L','Toe1.L','Toe2.L','Toe3.L','Foot.R','Toe1.R','Toe2.R','Toe3.R','HairAnchor','Helmet'];
function outfitOn(model,src,hideHead,swap,gloves){
 if(!src)return model;
 if(swap){/* 꼭짓점 색 바꾸기(연타 도장 = 상점 그림처럼 파란 도복) */const s=JSON.parse(JSON.stringify(src.json));let bin=src.bin;for(const m of s.meshes)for(const p of m.primitives){const C=R.accessor(src,p.attributes.COLOR_0),w=s.accessors[p.attributes.COLOR_0].type==='VEC3'?3:4,out=new Float32Array(C);for(let i=0;i<out.length;i+=w)for(const [a,b] of swap)if(Math.abs(out[i]-a[0])<.01&&Math.abs(out[i+1]-a[1])<.01&&Math.abs(out[i+2]-a[2])<.01){out[i]=b[0];out[i+1]=b[1];out[i+2]=b[2];break;}const off=(bin.length+3)&~3,nb=new Uint8Array(off+out.byteLength);nb.set(bin);nb.set(new Uint8Array(out.buffer),off);bin=nb;const v=s.bufferViews.push({buffer:0,byteOffset:off,byteLength:out.byteLength})-1;p.attributes.COLOR_0=s.accessors.push({bufferView:v,componentType:5126,count:out.length/w,type:w===3?'VEC3':'VEC4'})-1;}s.buffers=[{byteLength:bin.length}];src={json:s,bin};}const skin=model.json.nodes.findIndex(n=>n.name==='Mole_Clay_Skin');if(skin<0)return model;
 const names=model.json.skins[model.json.nodes[skin].skin].joints.map(n=>model.json.nodes[n].name),head=names.indexOf('Head');
 /* 사용자(V2239 C): 팔·성장 맞춤 — 옷의 점마다 가장 가까운 광장 두더지 몸 점의 뼈·무게를 그대로 씀(같은 부위끼리: 손은 손, 팔은 팔, 머리는 머리). 광장 두더지(55뼈: 팔 ArmLow·허리·다리 뼈)가 움직이고 커질 때 옷도 같이 */
 const group=nm=>{if(!nm)return 'body';const s=/\.L$/.test(nm)?'L':/\.R$/.test(nm)?'R':'';if(/^(Hand|Finger|Thumb)/.test(nm))return 'hand'+s;if(/^(UpperArm|ArmLow|Forearm|Armpit)/.test(nm))return 'arm'+s;if(/^(Thigh|Calf|Foot|Toe)/.test(nm))return 'leg'+s;if(/^(Head|Brow|Eye|HappyEye|PainEye|Jaw|Tongue|MouthCorner|Nose|Whisker|HairAnchor|Helmet)/.test(nm))return 'head';return 'body';};
 const H=.05,key=(x,y,z)=>Math.floor(x/H)+','+Math.floor(y/H)+','+Math.floor(z/H),grids={},BP=[],BJ=[],BW=[];
 for(const p of model.json.meshes[model.json.nodes[skin].mesh].primitives){if(p.attributes.JOINTS_0===undefined)continue;const P=R.accessor(model,p.attributes.POSITION),J=R.accessor(model,p.attributes.JOINTS_0),W=R.accessor(model,p.attributes.WEIGHTS_0);for(let v=0;v<P.length/3;v++){const id=BP.length/3;BP.push(P[v*3],P[v*3+1],P[v*3+2]);let best=0;for(let k=0;k<4;k++){BJ.push(J[v*4+k]);BW.push(W[v*4+k]);if(W[v*4+k]>W[v*4+best])best=k;}const g=group(names[J[v*4+best]]),G=grids[g]||(grids[g]=new Map()),kk=key(P[v*3],P[v*3+1],P[v*3+2]);(G.get(kk)||G.set(kk,[]).get(kk)).push(id);}}
 const near=(g,x,y,z)=>{const G=grids[g]||grids.body,cx=Math.floor(x/H),cy=Math.floor(y/H),cz=Math.floor(z/H);let bi=-1,bd=1e9;for(let r=0;r<40&&bi<0;r++){for(let i=-r;i<=r;i++)for(let j=-r;j<=r;j++)for(let k=-r;k<=r;k++){if(Math.max(Math.abs(i),Math.abs(j),Math.abs(k))!==r)continue;const L=G.get((cx+i)+','+(cy+j)+','+(cz+k));if(L)for(const id of L){const d=(BP[id*3]-x)**2+(BP[id*3+1]-y)**2+(BP[id*3+2]-z)**2;if(d<bd){bd=d;bi=id;}}}if(bi>=0){/* 한 칸 더 보고 확정 */}}return bi;};
 { const s=JSON.parse(JSON.stringify(src.json));let bin=src.bin;const put=(arr)=>{const data=new Float32Array(arr),off=(bin.length+3)&~3,nb=new Uint8Array(off+data.byteLength);nb.set(bin);nb.set(new Uint8Array(data.buffer),off);bin=nb;const v=s.bufferViews.push({buffer:0,byteOffset:off,byteLength:data.byteLength})-1;return s.accessors.push({bufferView:v,componentType:5126,count:arr.length/4,type:'VEC4'})-1;};
  for(const m of s.meshes)for(const p of m.primitives){const P=R.accessor(src,p.attributes.POSITION),J=R.accessor(src,p.attributes.JOINTS_0),W=R.accessor(src,p.attributes.WEIGHTS_0),CO=gloves&&p.attributes.COLOR_0!==undefined?R.accessor(src,p.attributes.COLOR_0):null,cw=CO?CO.length/(P.length/3):4,nv=P.length/3,NJ=new Array(nv*4),NW=new Array(nv*4);
   for(let v=0;v<nv;v++){let best=0;for(let k=1;k<4;k++)if(W[v*4+k]>W[v*4+best])best=k;let g=group(V47_JOINTS[Math.round(J[v*4+best])]);/* 사용자(V2239 C): 도장 글러브 = 손(팔뚝 아님)을 따라감 */if(CO&&g.startsWith('arm')&&CO[v*cw]>.3&&CO[v*cw+1]<.2)g='hand'+g.slice(3);const id=near(g,P[v*3],P[v*3+1],P[v*3+2]);for(let k=0;k<4;k++){NJ[v*4+k]=id>=0?BJ[id*4+k]:Math.max(0,names.indexOf('Body'));NW[v*4+k]=id>=0?BW[id*4+k]:(k?0:1);}}
   p.attributes.JOINTS_0=put(NJ);p.attributes.WEIGHTS_0=put(NW);}
  s.buffers=[{byteLength:bin.length}];src={json:s,bin}; }
 const out=attachHead(model,src,'Costume_Worn','Costume worn',{costume:true},null,(J,primary)=>hideHead&&primary&&J===head?-1:J);
 if(!gloves)return out;
 /* 사용자(V2239 C): 도장 = 글러브가 손 — 광장 두더지 원래 손(손바닥·손가락·엄지)은 숨김 */
 { const g=out.json,sk=g.nodes.findIndex(n=>n.name==='Mole_Clay_Skin');let bin=out.bin;
  for(const p of g.meshes[g.nodes[sk].mesh].primitives){if(p.attributes.JOINTS_0===undefined||p.indices===undefined)continue;const J=R.accessor({json:g,bin},p.attributes.JOINTS_0),W=R.accessor({json:g,bin},p.attributes.WEIGHTS_0),I=R.accessor({json:g,bin},p.indices),isHand=v=>{let b=0;for(let k=1;k<4;k++)if(W[v*4+k]>W[v*4+b])b=k;return group(names[J[v*4+b]]).startsWith('hand');},keep=[];
   for(let k=0;k<I.length;k+=3)if(!(isHand(I[k])&&isHand(I[k+1])&&isHand(I[k+2])))keep.push(I[k],I[k+1],I[k+2]);
   if(keep.length===I.length)continue;const id=new Uint32Array(keep),o2=(bin.length+3)&~3,nb=new Uint8Array(o2+id.byteLength);nb.set(bin);nb.set(new Uint8Array(id.buffer),o2);bin=nb;const v2=g.bufferViews.push({buffer:0,byteOffset:o2,byteLength:id.byteLength})-1;p.indices=g.accessors.push({bufferView:v2,componentType:5125,count:keep.length,type:'SCALAR'})-1;}
  g.buffers=[{byteLength:bin.length}];return {...out,json:g,bin}; }
}
function rigidWorn(model,worn){
 if(!worn)return worn;const names=model.json.skins[0].joints.map(n=>model.json.nodes[n].name),body=names.indexOf('Body'),head=names.indexOf('Head');if(body<0||head<0)return worn;
 const g=JSON.parse(JSON.stringify(worn.json));let bin=worn.bin;
 const add=(data,count)=>{const off=bin.length,next=new Uint8Array(off+data.byteLength);next.set(bin);next.set(new Uint8Array(data.buffer),off);bin=next;const view=g.bufferViews.push({buffer:0,byteOffset:off,byteLength:data.byteLength,target:34962})-1;return g.accessors.push({bufferView:view,componentType:5126,count,type:'VEC4'})-1;};
 for(const mesh of g.meshes)for(const p of mesh.primitives){
  const J=R.accessor(worn,p.attributes.JOINTS_0),W=R.accessor(worn,p.attributes.WEIGHTS_0),P=R.accessor(worn,p.attributes.POSITION),n=W.length/4,nj=new Float32Array(n*4),nw=new Float32Array(n*4);
  for(let v=0;v<n;v++){let b=0;for(let k=1;k<4;k++)if(W[v*4+k]>W[v*4+b])b=k;nj[v*4]=J[v*4+b]===head&&P[v*3+1]>1.95?head:body;nw[v*4]=1;}
  p.attributes.JOINTS_0=add(nj,n);p.attributes.WEIGHTS_0=add(nw,n);
 }
 g.buffers=[{byteLength:bin.length}];return {json:g,bin};
}
const faces=new WeakMap();
function face(runtime,hurt=false){if(!faces.has(runtime)){const clip=runtime.animations.find(c=>c.name==='Smile'),smile=clip?clip.tracks.filter(t=>{const name=runtime.model.json.nodes[t.node].name;return name==='Jaw'||/^(Brow|MouthCorner|HappyEye)\.[LR]$/.test(name)||(t.path==='scale'&&/^(Eye|PainEye)\.[LR]$/.test(name))}):[];const hidden=runtime.model.json.nodes.flatMap((n,i)=>/^HappyEye\.[LR]$/.test(n.name)?[{node:i,path:'scale',times:new Float32Array([0]),values:new Float32Array([0,0,0]),width:3}]:[]);faces.set(runtime,{smile,hidden})}return faces.get(runtime)[hurt?'hidden':'smile']}
function pose(runtime,clip,time,loop,expression,windTime,id='mohawk'){return R.pose(runtime,clip,time,loop,expression,{animation:'HairWind_'+names[id],time:windTime})}
MG.MoleAppearances={styles,palettes,random,load,prepare,paint,materialColor,vertexColors,hairStyle,face,pose,arcadeRepair,wornCostume,costumeParts,vestLift,rigidWorn,outfitOn,browShape,straightBrow,permHair,strawHat,glassesOn,hatHop,hairSpring};
})(window);
