/* Actual 3D plaza mole over the existing 2D rhythm type-selection stage. */
(function(root){
  'use strict';
  const DESIGN={width:941,height:1672,stageX:470.5,stageY:1460,pixelsPerUnit:112};
  const WALK=3,ALIGN=.35,TURN=2.4;
  const VARIATION_BEATS=8, FREESTYLE_INSERT_BEAT=8, FREESTYLE_BEATS=32;
  const VARIATIONS=['DanceSideStep','DanceArmWave','DanceHop','DanceTwist','DanceRobot','DanceHeadspin','DanceBabyFreeze','DanceAirChair','DanceToprock','DanceSpinLand'];
  const ENTRY_VARIATIONS=VARIATIONS.filter(name=>name!=='DanceHeadspin'); /* V2098 C 사용자: 윈드밀 삭제, 헤드스핀은 진입 화면에서 빼고 네온 3초 롱노트 전용 */ // V1821 C 사용자: 통통 점프·허리 트위스트·로봇 춤 추가 / V2096 C 사용자: 비보이 6종(짧고 임팩트 — 2박마다 모았다가 휙, 끝 자세에서 멈춤)
  const BBOY=/Headspin|BabyFreeze|AirChair|Toprock|SpinLand/;
  const smooth=t=>{t=Math.max(0,Math.min(1,t));return t*t*(3-2*t);};
  function sequence(time,reduced){
    time=Math.max(0,time);
    if(reduced)return {phase:'idle',z:0,scale:.78,heading:0,clip:'Idle',clipTime:0};
    if(time<WALK){const k=time/WALK;return {phase:'walk',z:4.8*(1-k),scale:.95-.17*smooth(k),heading:Math.PI,clip:'WalkFwd',clipTime:time};}
    if(time<WALK+ALIGN)return {phase:'align',z:0,scale:.78,heading:Math.PI*(1-smooth((time-WALK)/ALIGN)),clip:'Idle',clipTime:time};
    if(time<WALK+ALIGN+TURN)return {phase:'turn',z:0,scale:.78,heading:2*Math.PI*smooth((time-WALK-ALIGN)/TURN),clip:'Idle',clipTime:time};
    return {phase:'idle',z:0,scale:.78,heading:0,clip:'Idle',clipTime:time};
  }
  function ringOffset(time,reduced){
    if(reduced)return 0;
    time=Math.max(0,time);const start=WALK+ALIGN,end=start+TURN;
    if(time<start)return -100*time/12;
    const base=-100*start/12;
    if(time<end)return base-100*smooth((time-start)/TURN);
    return base-100-100*(time-end)/12;
  }
  function beatAt(time,map){
    const beats=map.beats,bps=map.bpm/60;
    if(!beats.length)return time*bps;
    if(time<=beats[0])return (time-beats[0])*bps;
    let low=0,high=beats.length-1;
    while(high-low>1){const middle=(low+high)>>1;if(beats[middle]<=time)low=middle;else high=middle;}
    if(time>=beats[high])return high+(time-beats[high])*bps;
    return low+(time-beats[low])/(beats[high]-beats[low]);
  }
  function dancePose(beat,start,reduced){
    if(reduced||start===null||beat<start)return null;
    const added=VARIATION_BEATS*ENTRY_VARIATIONS.length;
    const age=(beat-start)%(FREESTYLE_BEATS+added);
    const variation=Math.floor((age-FREESTYLE_INSERT_BEAT)/VARIATION_BEATS);
    const clip=ENTRY_VARIATIONS[variation]||'DanceFreestyle';
    const clipTime=ENTRY_VARIATIONS[variation]?(age-FREESTYLE_INSERT_BEAT-variation*VARIATION_BEATS)/2:
      (age<FREESTYLE_INSERT_BEAT?age:age-added)/2;
    return {phase:'dance',z:0,scale:.78,heading:0,clip,clipTime};
  }
  function addDanceVariations(rig,R){
    const freestyle=rig.animations.find(clip=>clip.name==='DanceFreestyle');
    if(!freestyle)return;
    const duration=VARIATION_BEATS/2, fps=24;
    const times=Float32Array.from({length:duration*fps+1},(_,frame)=>frame/fps);
    const sides=[['.L',1],['.R',-1]];
    const nodes=new Map(rig.model.json.nodes.map((node,index)=>[node.name,index]));
    for(const [variant,name] of VARIATIONS.entries()){
      const tracks=freestyle.tracks.map(track=>{
        const rest=R.sample(track,FREESTYLE_INSERT_BEAT/2);
        const values=new Float32Array(times.length*track.width);
        for(let frame=0;frame<times.length;frame++)values.set(rest,frame*track.width);
        return {...track,times,values,interpolation:'LINEAR'};
      });
      const channels=new Map(tracks.map(track=>[track.node+':'+track.path,track]));
      const channel=(bone,path)=>channels.get(nodes.get(bone)+':'+path);
      rig.animations.push({name,duration,tracks});
      for(let frame=1;frame<times.length-1;frame++){
        const beat=times[frame]*2;
        const fade=smooth(Math.min(beat,VARIATION_BEATS-beat)/.65);
        const sway=Math.sin(beat*Math.PI/2), step=Math.sin(beat*Math.PI);
        const pulse=step*step;
        function shift(bone,x,y,z){
          const values=channel(bone,'translation').values, i=frame*3;
          values[i]+=x*fade; values[i+1]+=y*fade; values[i+2]+=z*fade;
        }
        function turn(bone,axis,angle){
          const values=channel(bone,'rotation').values, i=frame*4;
          const ax=Math.sin(angle*fade/2), w=Math.cos(angle*fade/2);
          const [x,y,z]=[axis===0?ax:0,axis===1?ax:0,axis===2?ax:0];
          const [a,b,c,d]=values.subarray(i,i+4);
          values.set([w*a+x*d+y*c-z*b,w*b-x*c+y*d+z*a,w*c+x*b-y*a+z*d,w*d-x*a-y*b-z*c],i);
        }
        if(variant===0){
          // Alternating crossing steps with a compact shoulder sway.
          shift('Root',.36*sway,0,0);
          turn('Body',2,-.21*sway);
          turn('Head',2,.13*sway);
          turn('Body',1,.24*step);
          for(const [side,sign] of sides){
            const swing=Math.max(0,sign*step);
            shift('Foot'+side,.51*sign*swing,.24*swing,.20*swing);
            turn('Foot'+side,1,sign*.34*swing);
            turn('UpperArm'+side,2,-sign*(.18+.75*swing));
            turn('UpperArm'+side,1,sign*.65*swing);
          }
        }else if(variant===2){
          // 통통 점프: 박자마다 제자리 뜀, 두 손을 위로 번갈아 찌름
          const hop=Math.abs(Math.sin(beat*Math.PI)),up=Math.floor(beat)%2?1:-1;
          shift('Root',0,.32*hop,0);turn('Head',0,-.12*hop);
          for(const [side,sign] of sides){const punch=sign===up?hop:0;
            turn('UpperArm'+side,2,-sign*(.35+1.5*punch));turn('UpperArm'+side,1,sign*.25*punch); /* V1847 C 사용자: 손이 얼굴까지 올라와 옷과 어색 → 조금 덜 올림(1.75 → 1.5), 네온·진입 화면 공통 */
            shift('Foot'+side,0,.10*hop,0);}
        }else if(variant===3){
          // 허리 트위스트: 몸통 좌우 비틀기 + 팔 앞뒤 펌프
          turn('Body',1,.55*sway);turn('Head',1,-.30*sway);shift('Body',0,.05*pulse,0);
          for(const [side,sign] of sides){
            turn('UpperArm'+side,2,-sign*.55);turn('UpperArm'+side,0,.85*sign*sway);
            shift('Foot'+side,0,.07*Math.max(0,sign*sway),0);}
        }else if(variant===4){
          // 로봇 춤: 팔을 직각으로 꺾어 박자마다 딱딱 끊어 움직임
          const q=Math.floor(beat)%4,snap=smooth((beat%1)/.18),poseOf=k=>[[1,-1],[-1,1],[1,1],[-1,-1]][k];
          const now=poseOf(q),prev=poseOf((q+3)%4),mix=i=>prev[i]+(now[i]-prev[i])*snap;
          turn('Head',1,.32*mix(0));turn('Body',1,.12*mix(0));
          for(const [side,sign] of sides){const k=sign>0?mix(0):mix(1);
            turn('UpperArm'+side,2,-sign*1.25);turn('UpperArm'+side,0,.55*k);
            turn('Forearm'+side,2,-sign*1.35);turn('Hand'+side,2,sign*.3*k);}
        }else if(variant>=5){
          // V2096 C 비보이: 2박 한 동작 — 0~.45 웅크려 모음, .45~.65 휙, 끝 자세 유지, .9~1 원래 자세로
          const u=(beat%2)/2,prep=smooth(u/.35)*(1-smooth((u-.35)/.15)),k=smooth((u-.35)/.15)*(1-smooth((u-.9)/.1)); /* V2097 C 사용자: 끝 자세가 정확히 둘째 박(u=.5)에 쿵 — 모으기 0~.7박, 휙 .7~1박 */
          if(name!=='DanceHeadspin')shift('Body',0,-.15*prep,0);
          if(name==='DanceHeadspin'){
            // V2098 C 사용자: 네온 3초 롱노트 전용 — 8박(4초) 한 줄: 서 있다 → 날아올라 거꾸로 → 팽이처럼 3바퀴 → 바닥에 눕기 → 일어나 원래 자세
            const p=beat/VARIATION_BEATS,up=smooth((p-.1)/.15),down=smooth((p-.72)/.1),rise=smooth((p-.86)/.12);
            const flip=Math.PI*up-Math.PI/2*down-Math.PI/2*rise,hop=Math.sin(Math.PI*Math.max(0,Math.min(1,(p-.1)/.15)))*.7;
            const lift=2.55*up-2.0*down-.55*rise+hop,legs=up*(1-down);
            shift('Body',0,-.15*smooth(p/.1)*(1-up),0);
            if(fade>1e-3){turn('Root',0,flip/fade);turn('Root',1,6*Math.PI*smooth((p-.25)/.47)/fade);} /* V2099 C: 끝부분 흐려짐(fade)이 회전에 곱해지면 마지막에 옆·뒤를 봄 → 회전은 흐려짐 없이 */shift('Root',0,lift,0);
            for(const [side,sign] of sides){turn('UpperArm'+side,2,-sign*.75*legs);shift('Foot'+side,-.45*sign*legs,0,0);}
          }else if(name==='DanceBabyFreeze'){
            // 옆으로 누워 한 손 짚고 다리 굽혀 멈춤
            turn('Root',2,2.12*k);shift('Root',.55*k,1.85*k,0); /* V2099 C 사용자: 손이 바닥 짚으면 몸은 옆으로 눕게(+50도), 손이 바닥에 잠기지 않게 높이 올림 */turn('Head',2,-.6*k);turn('Hand.L',0,2.2*k);turn('UpperArm.L',2,-.35*k); /* V2099 C 사용자: 바닥 짚는 손바닥이 바닥에 닿게 손목 꺾기(1.7 → 더 꺾어 2.2) + 팔 시계 20도 확정 */
            for(const [side,sign] of sides){turn('UpperArm'+side,2,sign>0?-.9*k:.7*k);turn('UpperArm'+side,0,-.45*k); /* V2096 C 사용자: 팔이 몸에 파묻힘 → 위 팔은 몸 밖 하늘 쪽, 두 팔 약간 앞으로 */shift('Foot'+side,-.15*sign*k,0,.35*k);}
          }else if(name==='DanceAirChair'){
            // 한 손으로 몸 띄워 의자 자세
            turn('Root',2,1.72*k);shift('Root',.35*k,1.35*k,0);turn('Head',2,-.45*k);turn('Hand.L',0,2.2*k);turn('UpperArm.L',2,-.35*k);
            for(const [side,sign] of sides){turn('UpperArm'+side,2,sign>0?-.7*k:.6*k);turn('UpperArm'+side,0,-.45*k);shift('Foot'+side,0,0,.6*k);}
          }else if(name==='DanceToprock'){
            // 서서 발차기 + 팔짱
            turn('Body',0,-.25*k);
            for(const [side,sign] of sides){turn('UpperArm'+side,2,-sign*.5*k);turn('UpperArm'+side,1,-sign*.55*k);turn('Forearm'+side,1,-sign*.45*k);} /* V2096 C 사용자: 팔짱이 몸 속으로 파묻힘 → 덜 모음 */
            shift('Foot.R',0,.2*k,.7*k);turn('Foot.R',0,-.8*k);
          }else{
            // 뛰어 한 바퀴 → 한 무릎 꿇고 손가락 위로
            const crouch=smooth(u/.05)*(1-smooth((u-.05)/.05)),j=Math.sin(Math.PI*Math.max(0,Math.min(1,(u-.05)/.4))),l=smooth((u-.4)/.1)*(1-smooth((u-.9)/.1));
            shift('Body',0,.15*prep-.15*crouch-.35*l,0);shift('Root',0,.9*j,0);turn('Root',1,2*Math.PI*smooth((u-.05)/.4));turn('Body',0,.15*l);
            shift('Foot.L',0,0,-.45*l);turn('UpperArm.R',2,1.35*l);turn('UpperArm.R',0,-.35*l);turn('UpperArm.L',2,-.75*l);turn('UpperArm.L',0,-.35*l); /* V2096 C 사용자: 오른손 머리·모자 속으로 파묻힘 → 옆 위로 비스듬히, 약간 앞으로 */
          }
        }else{
          // A rising arm wave with a two-beat weight shift and head nods.
          shift('Body',.09*sway,.12*pulse,0);
          turn('Body',2,.16*sway);
          turn('Head',0,.18*step);
          turn('Head',2,-.12*sway);
          for(const [side,sign] of sides){
            const swing=sign*sway;
            turn('UpperArm'+side,2,-sign*(.83+.38*swing+.16*pulse));
            turn('UpperArm'+side,1,sign*(.39-.22*swing));
            turn('Hand'+side,1,sign*.38*step);
            shift('Foot'+side,-.06*sign*swing,.09*Math.max(0,sign*step),0);
          }
        }
      }
      for(let frame=1;frame<times.length-1;frame++){
        const pose=R.pose(rig,name,times[frame],false);
        for(const [side] of sides){
          const raised=pose[nodes.get('Hand'+side)][13]-pose[nodes.get('UpperArm'+side)][13];
          channel('Armpit'+side,'scale').values.fill(smooth((raised-.22)/.14),frame*3,frame*3+3);
        }
      }
    }
  }
  function placement(width,height){
    const scale=Math.max(width/DESIGN.width,height/DESIGN.height);
    return {scale,x:(width-DESIGN.width*scale)/2+DESIGN.stageX*scale,
      y:(height-DESIGN.height*scale)/2+DESIGN.stageY*scale};
  }
  function beamUniforms(frame){
    // V1823 C 사용자: 조명 4개 모두 두더지에 닿으면 밝아지고, 각 조명 색이 몸에 비침
    const hex=c=>{const n=parseInt(String(c||'#ffffff').slice(1),16);return [((n>>16)&255)/255,((n>>8)&255)/255,(n&255)/255];};
    return frame.states.slice(0,4).map(state=>{
      const anchor=frame.calibration.beams[state.lamp.beam],cell=frame.calibration.beamCell;
      const apexX=anchor[0]/cell[0],apexY=anchor[1]/cell[1],height=state.distance/(anchor[2]/cell[1]-apexY);
      return {rect:[state.x,state.y,state.width,height],axes:[Math.cos(state.angle),Math.sin(state.angle),apexX,apexY],
        cell:[state.lamp.beam%2,Math.floor(state.lamp.beam/2),state.intensity,0],
        emitter:[(state.x-DESIGN.stageX)/DESIGN.pixelsPerUnit,(DESIGN.stageY-state.y)/DESIGN.pixelsPerUnit,4],color:hex(state.lamp.color)};
    });
  }
  function beamUV(beam,x,y){
    const [px,py,width,height]=beam.rect,[ux,uy,ax,ay]=beam.axes,dx=x-px,dy=y-py;
    return [(dx*uy-dy*ux)/width+ax,(dx*ux+dy*uy)/height+ay];
  }
  const api={sequence,ringOffset,beatAt,dancePose,addDanceVariations,placement,beamUniforms,beamUV,DESIGN,duration:WALK+ALIGN+TURN};
  if(typeof module!=='undefined'&&module.exports){module.exports=api;return;}
  const screen=root.document.getElementById('rhythm-screen'),panel=screen&&screen.querySelector('[data-rp-types]');
  if(!panel||!root.StudioRig)return;
  const R=root.StudioRig;
  const ring=panel.querySelector('.rp-type-floor-light');
  function releaseRing(){if(ring){ring.style.removeProperty('animation');ring.style.removeProperty('stroke-dashoffset');}}
  const modelURL=new URL('../assets/characters-v1692/mole-rhythm-dance-v2.glb',document.currentScript.src);
  const beatMap=root.MoleGame.RhythmDanceBeats||{bpm:165.56,beats:[],duration:51.96};
  const canvas=document.createElement('canvas');canvas.className='rp-type-mole';canvas.hidden=true;canvas.setAttribute('aria-hidden','true');
  panel.appendChild(canvas);
  let modelPromise=null,loading=null,renderer=null,frame=0,previous=0,elapsed=0,panelWasVisible=false,contextLost=false;
  let firstFrame=null;
  let size={width:0,height:0};
  let danceStart=null,lastSongTime=0,musicLoops=0,displayedPose=sequence(0,false),lastDanceYaw=null,danceRingTurns=0;
  function danceBeat(time){
    const audio=document.getElementById('rhythm-entry-bgm');
    if(audio&&!audio.paused&&Number.isFinite(audio.currentTime)){
      if(audio.currentTime<lastSongTime-1)musicLoops++;
      lastSongTime=audio.currentTime;
      return beatAt(audio.currentTime,beatMap)+musicLoops*Math.ceil(beatAt(beatMap.duration,beatMap));
    }
    return time*beatMap.bpm/60;
  }
  const reduced=root.matchMedia('(prefers-reduced-motion: reduce)');
  function loadModel(){
    if(!modelPromise)modelPromise=fetch(modelURL).then(response=>{if(!response.ok)throw Error('Rhythm mole model '+response.status);return response.arrayBuffer();}).then(R.parseGLB).then(model=>root.MoleGame.MoleAppearances.prepare(model,['mohawk'])).then(model=>root.MoleGame.MoleAppearances.paint(model,'mohawk')).then(model=>root.MoleGame.MoleAppearances.wornCostume('straw-hat-v1854').catch(()=>null).then(hat=>root.MoleGame.MoleAppearances.strawHat(model,hat))) /* V1860 C 사용자: 춤추는 모히칸 두더지 = 밀짚모자 */.catch(error=>{modelPromise=null;throw error;});
    return modelPromise;
  }
  // V1819 C 사용자: 브금 첫 바퀴 끝 무렵 좌우에서 가시머리(타임 키퍼)·파마머리(세이프 찬스)가 걸어와 모히칸 뒤 좌우에 서고, 두 번째 바퀴부터 같이 춤
  const AP=root.MoleGame.MoleAppearances,FRIENDS=[{style:'spiky',costume:'hold-time',side:-1,hair:[.80,.02,.02,1]},{style:'curly',costume:'safe-chance',side:1,hair:[.02,.12,.85,1]}]; // 사용자: 머리색 가시=빨강, 파마=파랑 원색(이 화면만)
  function loadFriends(){return Promise.all([fetch(modelURL).then(r=>{if(!r.ok)throw Error('friends '+r.status);return r.arrayBuffer();}).then(R.parseGLB).then(m=>Promise.all([AP.prepare(m,FRIENDS.map(f=>f.style)),AP.wornCostume('perm-hair-v1855').catch(()=>null)])).then(([m,perm])=>AP.permHair(m,perm)) /* V1855 C 사용자: 파마 친구 = 새 파마머리 */,...FRIENDS.map(f=>AP.wornCostume(f.costume))]).catch(error=>{console.warn('Rhythm stage friends unavailable',error);return null;});}
  function prepare(){return Promise.all([loadModel(),AP.arcadeRepair(),loadFriends()]);}
  function makeRenderer(model,costume,friends){
    const gl=canvas.getContext('webgl2',{alpha:true,antialias:true,premultipliedAlpha:true});
    if(!gl)throw Error('WebGL2 unavailable for rhythm stage mole');
    const rig=R.prepare(model),skin=rig.skins[0],jointCount=skin.joints.length,rootNode=model.json.nodes.findIndex(n=>n.name==='Root');
    addDanceVariations(rig,R);
    const smile=rig.animations.find(clip=>clip.name==='Smile');
    const face=smile&&smile.tracks.filter(track=>{const name=model.json.nodes[track.node].name;return name==='Jaw'||/^(Brow|MouthCorner|HappyEye)\.[LR]$/.test(name)||(track.path==='scale'&&/^(Eye|PainEye)\.[LR]$/.test(name));});
    const vertex=`#version 300 es
precision highp float;
in vec3 aPosition,aNormal;in vec4 aColor,aJoints,aWeights;in vec2 aUV;
uniform mat4 uModel,uVP,uBones[${jointCount}];uniform mat3 uNormal;uniform bool uSkin;uniform vec4 uCloth,uHem;uniform float uClothT,uLift;uniform bool uShrink;
out vec3 vNormal,vWorld;out vec4 vColor;out vec2 vUV;out float vRestY;
void main(){mat4 s=mat4(1.);if(uSkin)s=aWeights.x*uBones[int(aJoints.x)]+aWeights.y*uBones[int(aJoints.y)]+aWeights.z*uBones[int(aJoints.z)]+aWeights.w*uBones[int(aJoints.w)];
vec3 P=aPosition;if(uShrink){vec3 d=P-vec3(0.,2.25,-.10);float r=length(d);vec3 q=d/vec3(.86,.53,.76);float rs=r/max(length(q),1e-4),keep=mix(.3,1.,uLift);if(aPosition.y<2.55)keep=min(keep,.27);/* V1864 C 사용자: 가운데서 길이가 뚝 줄던 것 — 모자 뜨면 모히칸 전체가 같이 솟음 */P=vec3(0.,2.25,-.10)+d/max(r,1e-4)*(rs+max(0.,r-rs)*keep);}/* V1863 C 사용자: 광장과 같게 — 모자 쓰면 모히칸 짧게 숨김, 모자 뜨면 이마·정수리만 원래 길이 */if(uCloth.w>0.){bool hem=uCloth.w>2.5;float top=hem?uHem.x:1.75,bot=hem?uHem.y:.35,w=pow(clamp((top-P.y)/(top-bot),0.,1.),1.3);if(!hem)w*=smoothstep(.35,-.05,P.z);vec2 rad=normalize(P.xz-(hem?uHem.zw:vec2(0.,-.05))+vec2(1e-4));float wave=sin(uClothT*3.+P.y*4.+P.x*2.);vec3 L=vec3(uCloth.x,0.,hem?0.:-.04-abs(uCloth.x)*.5)*(1.+.3*wave);if(hem){float inw=dot(L.xz,rad);if(inw<0.)L.xz-=rad*inw;}/* V1864 C 사용자: 좌우로 흔들 때 반대쪽 밑단이 몸에 파묻힘 → 몸 안쪽으로 미는 부분 뺌 */P+=(L+vec3(0.,uCloth.y,0.)+vec3(rad.x,0.,rad.y)*uCloth.z)*w;}/* V1860 C 사용자: 조끼 밑단도(짧은 조끼 = 아래 0.4만) *//* V1860 C 사용자: 타임키퍼 망토 출렁임 — 몸 움직임보다 늦게 따라옴 */vec4 p=uModel*s*vec4(P,1.);vWorld=p.xyz;vNormal=normalize(uNormal*mat3(s)*aNormal);vColor=aColor;vUV=aUV;vRestY=aPosition.y;gl_Position=uVP*p;}`;
    const fragment=`#version 300 es
precision highp float;in vec3 vNormal,vWorld;in vec4 vColor;in vec2 vUV;in float vRestY;uniform vec4 uColor;uniform float uHatShade,uLift;uniform bool uShrink;uniform bool uShadow,uBeamReady;
uniform sampler2D uBeamTexture;uniform vec4 uBeamRects[4],uBeamAxes[4],uBeamCells[4],uCanvasFit;uniform vec3 uEmitters[4],uBeamColors[4];uniform int uBeamCount;uniform bool uInk;layout(location=0) out vec4 frag;layout(location=1) out vec4 inkMask;
void paintMole(){if(uShrink&&(uLift<.06||vRestY<2.42))discard;/* V1874 C 사용자: 뒤통수는 짧게 보이되(대머리 X) 모자 챙 아래로 내려가는 맨 아래 부분(높이 2.42 아래)만 뺌 — 모자 쓴 높이에서 밖으로 나오는 점 5개 이하 *//* V1873 C 사용자: 모자가 높이 떴다 내려올 때 뒤통수로 삐져나옴 → 머리 아래쪽(뒤통수) 모히칸은 모자가 거의 다 떴을 때만 *//* V1867 C 사용자: 그래도 뒤에 조금 나옴 → 모자가 충분히 뜨기 전엔 모히칸을 아예 안 그림 *//* V1866 C 사용자: 걸을 때 모자가 살짝 들썩이면 뒤통수 모히칸이 챙 밖으로 나오던 것 — 모자가 충분히 떠야(70%) 아래쪽을 보임 */if(uShadow){float r=length(vUV*2.-1.);frag=vec4(0.,0.,.03,(1.-smoothstep(.1,1.,r))*.34);return;}
vec3 n=normalize(vNormal);float key=max(0.,dot(n,normalize(vec3(-.4,.85,.65))));float rim=max(0.,dot(n,normalize(vec3(.75,.35,-.65))));
vec3 color=uColor.rgb*vColor.rgb*(.07+key*.11)+vec3(.035,.055,.10)*rim;float glow=pow(1.-max(0.,dot(n,normalize(vec3(0.,3.,8.)-vWorld))),2.4);color+=vec3(.25,.8,1.)*glow*.95;/* V2095 C 사용자: 리듬팡 첫 화면 두더지 어둡게 + 테두리 빛(네온 하늘색), 조명 받는 곳은 그대로 밝아짐 */color*=1.-.45*uHatShade*smoothstep(2.30-.28*uHatShade,2.30,vRestY);/* V1864 C 사용자: 모자가 뜰수록 그림자 작아지고 옅어짐 *//* V1860 C 사용자: 밀짚모자 챙 아래 얼굴 그림자(비치와 같은 값) */
if(uBeamReady){
  vec2 pixel=vec2(gl_FragCoord.x,uCanvasFit.w-gl_FragCoord.y),design=(pixel-uCanvasFit.yz)/uCanvasFit.x;
  for(int i=0;i<4;i++){if(i>=uBeamCount)break;
    vec2 delta=design-uBeamRects[i].xy,axis=uBeamAxes[i].xy;
    vec2 local=vec2(dot(delta,vec2(axis.y,-axis.x)),dot(delta,axis));
    vec2 uv=local/uBeamRects[i].zw+uBeamAxes[i].zw;
    if(local.y<0.||any(lessThan(uv,vec2(0.)))||any(greaterThan(uv,vec2(1.))))continue;
    vec4 light=texture(uBeamTexture,(uv+uBeamCells[i].xy)*.5);light.rgb=uBeamColors[i]*max(.7,dot(light.rgb,vec3(.3333))*1.6);
    float hit=min(1.,light.a*uBeamCells[i].z*1.6);
    vec3 direction=normalize(uEmitters[i]-vWorld);float diffuse=max(0.,dot(n,direction));
    vec3 halfVector=normalize(direction+normalize(vec3(0.,3.,8.)-vWorld));
    color+=uColor.rgb*vColor.rgb*light.rgb*hit*(.24+diffuse*1.25)+light.rgb*hit*(.22+.10*pow(max(0.,dot(n,halfVector)),20.));
  }
}
frag=vec4(pow(clamp(color,0.,1.),vec3(1./2.2)),1.);}
void main(){paintMole();inkMask=vec4(float(uInk&&!uShadow),0.,0.,frag.a);}`;
    function shader(type,source){const sh=gl.createShader(type);gl.shaderSource(sh,source);gl.compileShader(sh);if(!gl.getShaderParameter(sh,gl.COMPILE_STATUS))throw Error(gl.getShaderInfoLog(sh));return sh;}
    const program=gl.createProgram(),vs=shader(gl.VERTEX_SHADER,vertex),fs=shader(gl.FRAGMENT_SHADER,fragment);
    gl.attachShader(program,vs);gl.attachShader(program,fs);gl.linkProgram(program);gl.deleteShader(vs);gl.deleteShader(fs);
    if(!gl.getProgramParameter(program,gl.LINK_STATUS))throw Error(gl.getProgramInfoLog(program));
    const outline=root.MoleGame.MoleOutline, bounds=new Float32Array(4);
    let ink;try{ink=outline?.createPass(gl,shader,false,true);/* V2196 C 사용자: 진입 두더지 테두리 깔끔하게 = 계단 방지 */}catch(e){console.warn('Rhythm entrance outline unavailable',e);}
    const U={},A={},buffers=[],vaos=[];
    for(const name of ['Ink','Model','VP','Bones','Normal','Skin','Color','HatShade','Cloth','ClothT','Hem','Shrink','Lift','Shadow','BeamReady','BeamTexture','BeamRects','BeamAxes','BeamCells','Emitters','BeamColors','BeamCount','CanvasFit'])U[name]=gl.getUniformLocation(program,'u'+(['Bones','BeamRects','BeamAxes','BeamCells','Emitters','BeamColors'].includes(name)?name+'[0]':name));
    for(const name of ['Position','Normal','Color','Joints','Weights','UV'])A[name]=gl.getAttribLocation(program,'a'+name);
    function attribute(name,data,width){
      if(A[name]<0)return;
      const buffer=gl.createBuffer();buffers.push(buffer);gl.bindBuffer(gl.ARRAY_BUFFER,buffer);gl.bufferData(gl.ARRAY_BUFFER,data,gl.STATIC_DRAW);
      gl.enableVertexAttribArray(A[name]);gl.vertexAttribPointer(A[name],width,gl.FLOAT,false,0,0);
    }
    const parts=[];
    // V1860 C: 짧은 조끼 밑단 범위 = 가장 낮은 점부터 위로 0.4, 흔들림 중심 = 그 밑단 점들의 가운데
    function hemOf(source,p){const P=R.accessor(source,p.attributes.POSITION);let mn=1e9;for(let i=1;i<P.length;i+=3)mn=Math.min(mn,P[i]);const top=mn+.4;let cx=0,cz=0,n=0;for(let i=0;i<P.length;i+=3)if(P[i+1]<top){cx+=P[i];cz+=P[i+2];n++;}return new Float32Array([top,mn,n?cx/n:0,n?cz/n:0]);}
    function addPart(source,primitive,index,style,list=parts,jointMap=null,dropJoint=-1){
        const vao=gl.createVertexArray();vaos.push(vao);gl.bindVertexArray(vao);
        for(const [name,key,width] of [['Position','POSITION',3],['Normal','NORMAL',3],['Color','COLOR_0',4],['Joints','JOINTS_0',4],['Weights','WEIGHTS_0',4]]){
          const accessor=primitive.attributes[key];
          if(accessor!==undefined&&name==='Position'&&list===parts&&source===model&&source.json.materials?.[primitive.material]?.name==='Eyebrow')attribute(name,AP.straightBrow(source,primitive),3); /* V1844 C 사용자: 앞쪽(주황 조끼) 두더지 = 곧은 일자 눈썹 */
          else if(accessor!==undefined)attribute(name,jointMap&&name==='Joints'?Float32Array.from(R.accessor(source,accessor),v=>jointMap[v]??v):style&&name==='Color'?(AP.vertexColors(source,primitive,style)||R.accessor(source,accessor)):R.accessor(source,accessor),source.json.accessors[accessor].type==='VEC3'?3:width);
        }
        let indices=primitive.indices!==undefined?R.accessor(source,primitive.indices):null;
        // 사용자: 타입 선택 화면 파마머리는 안경 없음 → 머리 뼈에 붙은 높은 점(고글)이 있는 삼각형 빼기(목깃은 남김)
        if(indices&&dropJoint>=0){const P=R.accessor(source,primitive.attributes.POSITION),J=R.accessor(source,primitive.attributes.JOINTS_0),Wt=R.accessor(source,primitive.attributes.WEIGHTS_0),gone=v=>{let b=0;for(let q=1;q<4;q++)if(Wt[v*4+q]>Wt[v*4+b])b=q;return J[v*4+b]===dropJoint&&P[v*3+1]>1.95;},keep=[];for(let t=0;t<indices.length;t+=3)if(!gone(indices[t])&&!gone(indices[t+1])&&!gone(indices[t+2]))keep.push(indices[t],indices[t+1],indices[t+2]);indices=keep;}
        if(indices){const buffer=gl.createBuffer();buffers.push(buffer);gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER,buffer);gl.bufferData(gl.ELEMENT_ARRAY_BUFFER,new Uint32Array(indices),gl.STATIC_DRAW);}
        const material=source.json.materials?.[primitive.material];
        list.push({vao,node:index,skipInk:outline?.skipMesh(material?.name||'',source.json.nodes[index]?.name||''),indexed:!!indices,count:indices?indices.length:source.json.accessors[primitive.attributes.POSITION].count,
          color:style&&material?AP.materialColor(material,style):material?.pbrMetallicRoughness?.baseColorFactor||[1,1,1,1]});
    }
    const hasHat=model.json.nodes.some(n=>n.name==='Straw_Hat');model.json.nodes.forEach((node,index)=>{
      if((node.name!=='Mole_Clay_Skin'&&node.name!=='Straw_Hat'&&root.MoleGame.MoleAppearances.hairStyle(node)!=='mohawk')||node.mesh===undefined)return;const shrink=hasHat&&root.MoleGame.MoleAppearances.hairStyle(node)==='mohawk'; /* V1860 C 사용자: 밀짚모자 쓰면 모히칸·이마 고글 숨김 */
      for(const primitive of model.json.meshes[node.mesh].primitives){addPart(model,primitive,index);if(hasHat&&node.name==='Mole_Clay_Skin')parts[parts.length-1].hatShade=true;if(node.name==='Straw_Hat')parts[parts.length-1].hat=true;if(shrink)parts[parts.length-1].shrink=true;}
    });
    if(!parts.length)throw Error('Rhythm stage mole skin missing');
    for(const {joint,primitive} of root.MoleGame.MoleAppearances.costumeParts(model,costume)){if(hasHat&&model.json.nodes[joint].name==='Head')continue;addPart(costume,primitive,joint);if(model.json.nodes[joint].name==='Body')parts[parts.length-1].hem=hemOf(costume,primitive);parts[parts.length-1].vest=model.json.nodes[joint].name==='Body';} // V1842 C: 주황 조끼(몸통 부품)만 팔 따라 올림
    // 친구 두더지: 같은 춤 모델(머리 2종 붙임)을 따로 준비, 몸색·머리·복장은 머리 모양별로
    let rig2=null;const friendParts={};
    if(friends){
      const [model2,...worn]=friends;rig2=R.prepare(model2);addDanceVariations(rig2,R);
      const skin2=model2.json.nodes.findIndex(n=>n.name==='Mole_Clay_Skin');
      // 사용자: 세이프 찬스 조끼가 팔 올릴 때 늘어남 → 옷(소매 없음)은 팔 뼈 대신 몸통 뼈를 따라감
      const jn=skin2>=0?model2.json.skins[model2.json.nodes[skin2].skin].joints.map(n=>model2.json.nodes[n].name):[],bodyJ=jn.indexOf('Body'),clothMap=bodyJ<0?null:jn.map((name,i)=>/^(UpperArm|Forearm|Hand|Finger|Thumb|Armpit)/.test(name)?bodyJ:i);
      FRIENDS.forEach((f,k)=>{const list=friendParts[f.style]=[];
        model2.json.nodes.forEach((node,index)=>{if(node.mesh===undefined)return;const hair=AP.hairStyle(node);if(node.name!=='Mole_Clay_Skin'&&hair!==f.style)return;for(const primitive of model2.json.meshes[node.mesh].primitives){addPart(model2,primitive,index,f.style,list);if(hair===f.style&&f.hair&&node.name!=='Perm_Hair')list[list.length-1].color=f.hair;}});
        worn[k]=AP.rigidWorn(model2,worn[k]); /* V1844 C 사용자: 타임키퍼 목걸이 줄도 조끼와 같은 기준(몸통 고정 + 팔 따라 위로) */
        if(worn[k]&&skin2>=0)for(const {primitive} of R.instances(worn[k])){addPart(worn[k],primitive,skin2,null,list,clothMap,f.style==='curly'?jn.indexOf('Head'):-1);list[list.length-1].vest=true;if(f.style==='spiky')list[list.length-1].cape=true;else list[list.length-1].hem=hemOf(worn[k],primitive);}});/* V1842 C: 세이프찬스 조끼만 팔 따라 올림(홀드타임 망토 제외) */
    }
    const shadow=gl.createVertexArray();vaos.push(shadow);gl.bindVertexArray(shadow);
    attribute('Position',new Float32Array([-.85,.002,-.48,.85,.002,-.48,.85,.002,.48,-.85,.002,-.48,.85,.002,.48,-.85,.002,.48]),3);
    attribute('UV',new Float32Array([0,0,1,0,1,1,0,0,1,1,0,1]),2);
    gl.useProgram(program);gl.enable(gl.DEPTH_TEST);gl.enable(gl.BLEND);gl.blendFuncSeparate(gl.SRC_ALPHA,gl.ONE_MINUS_SRC_ALPHA,gl.ONE,gl.ONE_MINUS_SRC_ALPHA);
    if(A.Color>=0)gl.vertexAttrib4f(A.Color,1,1,1,1);
    const camera=R.lookAt([0,3,8],[0,0,0]);const hatState={},hairState={},capeState={};
    const beamTexture=gl.createTexture();let beamImage=null;
    return {
      render(time,width,height,reduce){
        if(!width||!height)return;
        const dpr=Math.min(root.devicePixelRatio||1,1.25),w=Math.round(width*dpr),h=Math.round(height*dpr);
        if(canvas.width!==w||canvas.height!==h){canvas.width=w;canvas.height=h;}
        const inkTarget=ink?.prepare(w,h);gl.bindFramebuffer(gl.FRAMEBUFFER,inkTarget||null);
        gl.viewport(0,0,w,h);gl.clearColor(0,0,0,0);gl.clear(gl.COLOR_BUFFER_BIT|gl.DEPTH_BUFFER_BIT);gl.useProgram(program);
        const fit=placement(w,h),projection=R.identity(),pixels=DESIGN.pixelsPerUnit*fit.scale;
        const lighting=root.MG&&root.MG.rhythmTypeLighting,lightFrame=lighting&&lighting.lightFrame&&lighting.lightFrame();
        gl.uniform1i(U.BeamReady,!!lightFrame);
        if(lightFrame){
          gl.activeTexture(gl.TEXTURE0);gl.bindTexture(gl.TEXTURE_2D,beamTexture);
          if(beamImage!==lightFrame.atlas){
            gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL,false);gl.texImage2D(gl.TEXTURE_2D,0,gl.RGBA,gl.RGBA,gl.UNSIGNED_BYTE,lightFrame.atlas);
            gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MIN_FILTER,gl.LINEAR);gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MAG_FILTER,gl.LINEAR);
            gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_WRAP_S,gl.CLAMP_TO_EDGE);gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_WRAP_T,gl.CLAMP_TO_EDGE);beamImage=lightFrame.atlas;
          }
          const beams=beamUniforms(lightFrame);
          gl.uniform4fv(U.BeamRects,new Float32Array(beams.flatMap(b=>b.rect)));gl.uniform4fv(U.BeamAxes,new Float32Array(beams.flatMap(b=>b.axes)));
          gl.uniform4fv(U.BeamCells,new Float32Array(beams.flatMap(b=>b.cell)));gl.uniform3fv(U.Emitters,new Float32Array(beams.flatMap(b=>b.emitter)));gl.uniform3fv(U.BeamColors,new Float32Array(beams.flatMap(b=>b.color)));gl.uniform1i(U.BeamCount,beams.length);
          gl.uniform4f(U.CanvasFit,fit.scale,(w-DESIGN.width*fit.scale)/2,(h-DESIGN.height*fit.scale)/2,h);gl.uniform1i(U.BeamTexture,0);
        }
        projection[0]=2*pixels/w;projection[5]=2*pixels/h;projection[10]=-2/50;
        projection[12]=2*fit.x/w-1;projection[13]=1-2*fit.y/h;
        gl.uniformMatrix4fv(U.VP,false,R.multiply(projection,camera));
        let state=sequence(time,reduce);
        if(state.phase==='idle'&&!reduce){
          const beat=danceBeat(time);if(danceStart===null)danceStart=Math.ceil(beat);
          /* V2159 C 사용자: 뒤 두더지 2마리가 걸어와 선 다음 바퀴부터 = 3마리 함께 GROUP_WAIT 박자 대기 → 첫 바퀴와 같은 춤 순서를 처음부터 */
          const groupStart=songClock(time).loops>=1?Math.max(danceStart,Math.ceil(beatAt(beatMap.duration,beatMap))+GROUP_WAIT):danceStart;
          state=dancePose(beat,groupStart,reduce)||state;
          if(groupStart>danceStart&&beat<groupStart&&beat>=groupStart-GROUP_WAIT)state={phase:'dance',z:0,scale:.78,heading:0,clip:'DanceSideStep',clipTime:(beat-groupStart+GROUP_WAIT)/2}; /* V2159 C 사용자: 대기 4박자 = 그냥 서 있지 않고 기존 사이드 스텝(가장 단순한 춤)을 셋이 같이 */
        }
        displayedPose=state;
        const worlds=root.MoleGame.MoleAppearances.pose(rig,state.clip,state.clipTime,true,state.phase==='dance'?null:face,time);
        if(state.phase==='dance'){
          const yaw=Math.atan2(worlds[rootNode][8],worlds[rootNode][10]);
          if(lastDanceYaw!==null)danceRingTurns+=Math.atan2(Math.sin(yaw-lastDanceYaw),Math.cos(yaw-lastDanceYaw))/(2*Math.PI);
          lastDanceYaw=yaw;
        }else{lastDanceYaw=null;if(reduce)danceRingTurns=0;}
        if(ring){ring.style.animation='none';ring.style.strokeDashoffset=String(ringOffset(time,reduce)-100*danceRingTurns);}
        const instance=R.transform({translation:[0,.105*state.scale,state.z],rotation:[0,Math.sin(state.heading/2),0,Math.cos(state.heading/2)],scale:[state.scale,state.scale,state.scale]});
        gl.bindVertexArray(shadow);gl.uniform1i(U.Shadow,1);gl.uniform1i(U.Skin,0);
        const floor=R.transform({translation:[0,0,state.z],scale:[state.scale,1,state.scale]});
        gl.uniformMatrix4fv(U.Model,false,floor);gl.uniformMatrix3fv(U.Normal,false,R.normals(floor));gl.drawArrays(gl.TRIANGLES,0,6);gl.uniform1i(U.Shadow,0);
        /* V1842 C 사용자: 광장 조끼 기준 — 점프(통통 점프)는 팔꿈치 높이 0.5배 / V1843 C 사용자: 한 손·두 손 드는 춤은 더 높이 든 팔꿈치 기준 0.45배(0.3에서 더 올림) */
        const vestWorlds=(rigX,ws,clip,dance=.45)=>{const hop=/Jump|Hop/.test(clip||'');if(BBOY.test(clip||''))dance=0;return AP.vestLift(rigX,ws,clip,hop?Math.max(.6,dance):dance,true).worlds;}; /* V2096 C 사용자: 비보이(거꾸로·누움)는 팔 높이 계산이 틀어져 조끼가 몸에 파묻힘 → 조끼는 몸통에 그대로 */ /* V1844 C 사용자: 춤 통통 점프도 팔 제일 높이 들면 조끼 더 — 더 높이 든 팔 기준, 주황 0.7·세이프찬스 0.6 */ /* V1843 C 사용자: 주황 조끼는 팔 다 올릴 때 세이프찬스 높이까지 → 손 드는 춤 0.6 */
        let hatOff=0,hatLiftN=0,hatShadeK=1,clothLag=[0,0,0],clothT=time;
        // V1860 C: 몸(Body) 이동·오르내림의 반대쪽으로 옷자락이 늦게 따라감(용수철). [좌우, 위아래, 바깥 퍼짐]
        function clothSpring(st,inst,rigX,ws,scale){const bn=rigX.model.json.nodes.findIndex(n=>n.name==='Body'),bp=R.multiply(inst,ws[bn]),dtc=Math.min(.1,Math.max(1e-3,time-(st.t??time-.016)));const vx=st.x===undefined?0:(bp[12]-st.x)/dtc,vy=st.y===undefined?0:(bp[13]-st.y)/dtc;st.t=time;st.x=bp[12];st.y=bp[13];const k=Math.min(1,dtc*6);st.lx=(st.lx||0)+(Math.max(-.25,Math.min(.25,-vx*.12))-(st.lx||0))*k;st.ly=(st.ly||0)+(Math.max(-.12,Math.min(.12,-vy*.08))-(st.ly||0))*k;const gx=-bp[1]/Math.max(1e-4,Math.hypot(bp[0],bp[1],bp[2]))*.55;/* V2100 C 사용자: 손 짚는 동작(몸이 옆으로 누움) 때 망토·조끼 밑단이 땅 쪽으로 처짐 — 세상 아래 방향을 몸 기준 옆 방향으로 */return [st.lx/scale+gx,st.ly/scale,Math.max(0,st.ly)*.8/scale];}
        function drawParts(list,inst,rigX,ws,vws=ws){for(const part of list){
          gl.uniform1i(U.Ink,!!inkTarget&&!part.skipInk);
          const pw=part.vest?vws:ws;gl.bindVertexArray(part.vao);const matrix=part.hat?R.multiply(R.transform({translation:[0,hatOff,0]}),R.multiply(inst,pw[part.node])):R.multiply(inst,pw[part.node]),bones=R.palette(rigX,pw,part.node);
          gl.uniformMatrix4fv(U.Model,false,matrix);gl.uniformMatrix3fv(U.Normal,false,R.normals(matrix));gl.uniform4fv(U.Color,part.color);gl.uniform1f(U.HatShade,part.hatShade?hatShadeK:0);gl.uniform1i(U.Shrink,!!part.shrink);gl.uniform1f(U.Lift,part.shrink?hatLiftN:0);{const mode=part.cape?2:part.hem?3:0;if(part.hem)gl.uniform4fv(U.Hem,part.hem);gl.uniform4f(U.Cloth,mode?clothLag[0]:0,mode?clothLag[1]:0,mode?clothLag[2]:0,mode);}gl.uniform1f(U.ClothT,clothT);
          gl.uniform1i(U.Skin,!!bones);if(bones)gl.uniformMatrix4fv(U.Bones,false,bones);
          if(part.indexed)gl.drawElements(gl.TRIANGLES,part.count,gl.UNSIGNED_INT,0);else gl.drawArrays(gl.TRIANGLES,0,part.count);
        }}
        {const hn=rig.model.json.nodes.findIndex(n=>n.name==='Head');hatOff=hn>=0?AP.hatHop(hatState,R.multiply(instance,worlds[hn])[13],time,state.scale*1.8):0;hatShadeK=1-Math.min(1,hatOff/(state.scale*1.8*.5));hatLiftN=AP.hairSpring(hairState,Math.min(1,hatOff/(state.scale*1.8*.35)),time);} /* V1860 C 사용자: 점프 때 모자 떴다 떨어짐 */
        clothLag=clothSpring(capeState.main=capeState.main||{},instance,rig,worlds,state.scale);
        drawParts(parts,instance,rig,worlds,vestWorlds(rig,worlds,state.clip,.7));clothLag=[0,0,0]; /* 사용자: 주황 조금만 더(0.6 → 0.7) */
        if(rig2&&!reduce)FRIENDS.forEach(f=>{const fs=friendState(time,f.side,state);if(!fs)return;
          const ws=AP.pose(rig2,fs.clip,fs.clipTime,true,fs.phase==='dance'?null:AP.face(rig2,false),time,f.style);
          const inst=R.transform({translation:[fs.x,.105*fs.scale,fs.z],rotation:[0,Math.sin(fs.heading/2),0,Math.cos(fs.heading/2)],scale:[fs.scale,fs.scale,fs.scale]});
          gl.bindVertexArray(shadow);gl.uniform1i(U.Shadow,1);gl.uniform1i(U.Skin,0);const fl=R.transform({translation:[fs.x,0,fs.z],scale:[fs.scale,1,fs.scale]});
          gl.uniformMatrix4fv(U.Model,false,fl);gl.uniformMatrix3fv(U.Normal,false,R.normals(fl));gl.drawArrays(gl.TRIANGLES,0,6);gl.uniform1i(U.Shadow,0);
          if(f.style==='spiky')AP.browShape(rig2,ws,'angry'); /* V1844 C 사용자: 왼쪽 타임키퍼 = 화난 눈썹 */
          clothLag=clothSpring(capeState[f.style]=capeState[f.style]||{},inst,rig2,ws,fs.scale);
          drawParts(friendParts[f.style],inst,rig2,ws,vestWorlds(rig2,ws,fs.clip));clothLag=[0,0,0];});
        if(inkTarget){bounds[2]=w;bounds[3]=h;ink.present(null,bounds,1,1,1.55*dpr);}
      },
      dispose(){ink?.dispose();for(const b of buffers)gl.deleteBuffer(b);for(const v of vaos)gl.deleteVertexArray(v);gl.deleteTexture(beamTexture);gl.deleteProgram(program);}
    };
  }
  // 첫 바퀴 끝 FRIEND_WALK 초 전부터 걸어 들어와, 다음 바퀴부터 모히칸과 같은 춤
  const GROUP_WAIT=4; /* V2159 C: 셋이 모인 뒤 춤 시작 전 대기 4박자(1마디) */
  const FRIEND_WALK=4.5,FRIEND_IN=5.5,FRIEND_X=1.85,FRIEND_Z=-1.5,FRIEND_FROM=4.3;
  function songClock(time){const audio=document.getElementById('rhythm-entry-bgm');if(audio&&!audio.paused&&Number.isFinite(audio.currentTime))return {t:audio.currentTime,loops:musicLoops};return {t:time%beatMap.duration,loops:Math.floor(time/beatMap.duration)};}
  function friendState(time,side,main){
    const c=songClock(time),scale=.78*.95*.9,/* 사용자: 뒤 두더지 = 앞의 95% → 10% 더 작게 */home={x:side*FRIEND_X,z:FRIEND_Z,scale};
    if(c.loops>=1)return main.phase==='dance'?{...home,phase:'dance',heading:0,clip:main.clip,clipTime:main.clipTime}:{...home,phase:'idle',heading:0,clip:'Idle',clipTime:time};
    const start=beatMap.duration-FRIEND_IN;if(c.t<start)return null;
    const k=(c.t-start)/FRIEND_WALK;
    if(k<1)return {phase:'walk',x:side*(FRIEND_FROM-(FRIEND_FROM-FRIEND_X)*k),z:FRIEND_Z,scale,heading:-side*Math.PI/2,clip:'WalkFwd',clipTime:c.t};
    return {...home,phase:'idle',heading:-side*Math.PI/2*(1-smooth((c.t-start-FRIEND_WALK)/.5)),clip:'Idle',clipTime:c.t};
  }
  function visible(){return !screen.hidden&&!panel.hidden&&!document.hidden&&!contextLost;}
  function stop(){if(frame)cancelAnimationFrame(frame);frame=0;previous=0;}
  function finishFirstFrame(rendered){
    if(!firstFrame)return;
    clearTimeout(firstFrame.timer);
    const resolve=firstFrame.resolve;
    firstFrame=null;
    resolve(rendered);
  }
  function prepareFirstFrame(){
    if(firstFrame)return firstFrame.promise;
    let resolve;
    const promise=new Promise(done=>{resolve=done;});
    firstFrame={promise,resolve,timer:setTimeout(()=>finishFirstFrame(false),10000)};
    sync();
    return promise;
  }
  function resize(){
    const bounds=panel.getBoundingClientRect();
    size={width:bounds.width,height:bounds.height};
    if(!renderer||!visible()||!size.width||!size.height)return;
    renderer.render(elapsed,size.width,size.height,reduced.matches);
    finishFirstFrame(true);
  }
  function tick(now){
    frame=0;if(!renderer||!visible())return;
    if(screen.classList.contains('asset-preparing')){
      previous=0;
      frame=requestAnimationFrame(tick);
      return;
    }
    if(!previous)previous=now;
    if(now-previous>=1000/30){elapsed+=Math.min(.1,(now-previous)/1000);previous=now;renderer.render(elapsed,size.width,size.height,reduced.matches);}
    if(!reduced.matches)frame=requestAnimationFrame(tick);
  }
  let parked=null; /* V1894 C 사용자: 모든 게임 = 팡팡캐논처럼 — 리듬팡 화면을 나가면 진입 두더지 3D 화면을 내려놓고(loseContext), 다시 들어오면 되살려 새로 준비 */
  function sync(){
    const panelVisible=!screen.hidden&&!panel.hidden;
    if(panelVisible&&!panelWasVisible){
      elapsed=0;
      danceStart=null;
      lastSongTime=0;
      musicLoops=0;
      lastDanceYaw=null;
      danceRingTurns=0;
      displayedPose=sequence(0,reduced.matches);
    }
    // Record the screen transition before WebGL can return early to park or restore.
    panelWasVisible=panelVisible;
    stop();
    canvas.hidden=!visible()||!renderer||!!parked;
    if(!panelVisible)finishFirstFrame(false);
    if(screen.hidden&&renderer&&!parked){try{parked=canvas.getContext('webgl2').getExtension('WEBGL_lose_context');}catch(e){parked=null;}if(parked){parked.loseContext();return;}}
    if(!screen.hidden&&parked){
      if(!contextLost)return;
      try{parked.restoreContext();parked=null;}catch(e){/* 되살리기 실패 — 다음 sync 에서 다시 */}
      return;
    }
    if(!visible())return;
    if(!renderer){
      if(!loading)loading=prepare().then(([model,costume,friends])=>{
        if(contextLost||screen.hidden)return;
        renderer=makeRenderer(model,costume,friends);
        sync();
      }).catch(error=>{
        canvas.hidden=true;
        releaseRing();
        finishFirstFrame(false);
        console.warn('Rhythm stage mole unavailable; selection remains usable.',error);
      }).finally(()=>{loading=null;});
      return;
    }
    resize();if(!reduced.matches)frame=requestAnimationFrame(tick);
  }
  const observer=new MutationObserver(sync);
  observer.observe(screen,{attributes:true,attributeFilter:['hidden']});observer.observe(panel,{attributes:true,attributeFilter:['hidden']});
  document.addEventListener('visibilitychange',sync);root.addEventListener('resize',resize,{passive:true});
  if(root.ResizeObserver)new ResizeObserver(resize).observe(panel);
  if(reduced.addEventListener)reduced.addEventListener('change',sync);
  if(screen._rpSelectionLightingReady)screen._rpSelectionLightingReady.then(()=>{if(renderer&&visible())resize();});
  canvas.addEventListener('webglcontextlost',event=>{
    event.preventDefault();
    contextLost=true;stop();renderer=null;canvas.hidden=true;releaseRing();
    if(parked&&!screen.hidden)queueMicrotask(sync);
  });
  canvas.addEventListener('webglcontextrestored',()=>{contextLost=false;sync();});
  root.MoleGame.RhythmTypeMole={...api,state:()=>({...displayedPose,running:!!frame,ready:!!renderer}),prepare:loadModel,prepareFirstFrame};
  sync();
})(typeof window!=='undefined'?window:globalThis);
