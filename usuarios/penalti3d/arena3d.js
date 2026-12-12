/* Yellup — Arena de Pênaltis 3D
   Motor visual (three.js r128). Não contém regra de jogo: só desenha o estádio e anima a cobrança.
   API: Arena3D.init(canvas,{assets,onReady,onLayout}) · setKits(batedor,goleiro) · reset() · play(chute,defesa,isGol) · goalRect() */
(function(){
"use strict";
var api={ready:false,ok:false,init:init,setKits:function(){},reset:function(){},goalRect:function(){return null;},
  play:function(){return new Promise(function(r){setTimeout(r,1800);});}};
window.Arena3D=api;
function init(canvas,opts){
  opts=opts||{};
  if(!window.THREE||!THREE.GLTFLoader||!THREE.SkeletonUtils){console.warn('Arena3D: three.js não carregou');return false;}
  try{create(canvas,opts);api.ok=true;return true;}catch(e){console.warn('Arena3D: sem WebGL',e);return false;}
}
function create(canvas,opts){
const BASE=(opts.assets||'penalti3d/');
const clamp=(v,a,b)=>Math.max(a,Math.min(b,v));
const lerp=(a,b,t)=>a+(b-a)*t;
const easeOut=t=>1-Math.pow(1-t,3);
/* ---------------- renderer / scene ---------------- */

const renderer=new THREE.WebGLRenderer({canvas,antialias:true});
renderer.setPixelRatio(Math.min(window.devicePixelRatio||1,2));
renderer.shadowMap.enabled=true; renderer.shadowMap.type=THREE.PCFSoftShadowMap;
renderer.outputEncoding=THREE.sRGBEncoding;
renderer.toneMapping=THREE.ACESFilmicToneMapping;
renderer.toneMappingExposure=1.08;
const scene=new THREE.Scene();
scene.background=new THREE.Color(0x0b1626);
scene.fog=new THREE.Fog(0x0b1626,45,120);
const camera=new THREE.PerspectiveCamera(55,1,0.1,300);
const CAM0=new THREE.Vector3(0.9,2.6,20), LOOK0=new THREE.Vector3(0.1,1.15,0);
let camZ=CAM0.z;

scene.add(new THREE.HemisphereLight(0xcfe0ff,0x24421c,0.55));
const key=new THREE.DirectionalLight(0xffffff,1.0);
key.position.set(9,26,20); key.castShadow=true;
key.shadow.mapSize.set(1024,1024); key.shadow.bias=-0.0004;
Object.assign(key.shadow.camera,{left:-14,right:14,top:14,bottom:-14,near:5,far:70});
scene.add(key);
const fill=new THREE.DirectionalLight(0xbcd0ff,0.32); fill.position.set(-12,18,-10); scene.add(fill);
const rim=new THREE.DirectionalLight(0x9bb8ff,0.5); rim.position.set(-6,12,-16); scene.add(rim);

const lam=c=>new THREE.MeshLambertMaterial({color:c});
const srgb=t=>{t.encoding=THREE.sRGBEncoding;return t;};
/* grass */
(function(){
  const c=document.createElement('canvas');c.width=512;c.height=512;const x=c.getContext('2d');
  for(let i=0;i<8;i++){x.fillStyle=i%2?'#2e7a31':'#37883a';x.fillRect(0,i*64,512,64);}
  for(let i=0;i<9000;i++){x.fillStyle=`rgba(${Math.random()<.5?'0,0,0':'255,255,255'},${Math.random()*.06})`;x.fillRect(Math.random()*512,Math.random()*512,2,2);}
  const t=srgb(new THREE.CanvasTexture(c));t.wrapS=t.wrapT=THREE.RepeatWrapping;t.repeat.set(3,3.6);
  t.anisotropy=renderer.capabilities.getMaxAnisotropy();
  const g=new THREE.Mesh(new THREE.PlaneGeometry(130,130),new THREE.MeshStandardMaterial({map:t,roughness:1,metalness:0}));
  g.rotation.x=-Math.PI/2; g.position.z=10; g.receiveShadow=true; scene.add(g);
})();

/* pitch lines */
const white=new THREE.MeshLambertMaterial({color:0xf2f2f2});
function lineX(x1,x2,z){const m=new THREE.Mesh(new THREE.PlaneGeometry(x2-x1,0.12),white);m.rotation.x=-Math.PI/2;m.position.set((x1+x2)/2,0.006,z);m.receiveShadow=true;scene.add(m);}
function lineZ(z1,z2,x){const m=new THREE.Mesh(new THREE.PlaneGeometry(0.12,z2-z1),white);m.rotation.x=-Math.PI/2;m.position.set(x,0.006,(z1+z2)/2);m.receiveShadow=true;scene.add(m);}
lineX(-34,34,0); lineX(-9.16,9.16,5.5); lineZ(0,5.5,-9.16); lineZ(0,5.5,9.16);
lineX(-20.16,20.16,16.5); lineZ(0,16.5,-20.16); lineZ(0,16.5,20.16);
{const s=new THREE.Mesh(new THREE.CircleGeometry(0.13,20),white);s.rotation.x=-Math.PI/2;s.position.set(0,0.007,11);scene.add(s);
 const a0=Math.asin(5.5/9.15);const arc=new THREE.Mesh(new THREE.RingGeometry(9.09,9.21,48,1,Math.PI+a0,Math.PI-2*a0),white);
 arc.rotation.x=-Math.PI/2;arc.position.set(0,0.006,11);scene.add(arc);}

/* goal */
const GW=3.66, GH=2.44, ND=1.8;
{const pm=new THREE.MeshStandardMaterial({color:0xffffff,roughness:0.4,metalness:0.1});
 for(const s of [-1,1]){const p=new THREE.Mesh(new THREE.CylinderGeometry(0.06,0.06,GH,14),pm);p.position.set(s*(GW+0.06),GH/2,0);p.castShadow=true;scene.add(p);
   const b=new THREE.Mesh(new THREE.CylinderGeometry(0.025,0.025,Math.hypot(ND,GH),8),lam(0x999999));b.position.set(s*(GW+0.06),GH/2,-ND/2);b.rotation.x=Math.atan2(ND,GH);scene.add(b);}
 const bar=new THREE.Mesh(new THREE.CylinderGeometry(0.06,0.06,2*GW+0.24,14),pm);bar.rotation.z=Math.PI/2;bar.position.set(0,GH+0.06,0);bar.castShadow=true;scene.add(bar);}
const netMat=new THREE.LineBasicMaterial({color:0xe9eef2,transparent:true,opacity:0.5});
function gridLines(nu,nv,fn){const pos=[],idx=[];for(let j=0;j<nv;j++)for(let i=0;i<nu;i++){const p=fn(i/(nu-1),j/(nv-1));pos.push(p[0],p[1],p[2]);}
  for(let j=0;j<nv;j++)for(let i=0;i<nu;i++){const k=j*nu+i;if(i<nu-1)idx.push(k,k+1);if(j<nv-1)idx.push(k,k+nu);}
  const g=new THREE.BufferGeometry();g.setAttribute('position',new THREE.Float32BufferAttribute(pos,3));g.setIndex(idx);return g;}
scene.add(new THREE.LineSegments(gridLines(31,9,(u,v)=>[lerp(-GW,GW,u),GH,-v*ND]),netMat));
for(const s of [-1,1])scene.add(new THREE.LineSegments(gridLines(9,12,(u,v)=>[s*GW,v*GH,-u*ND]),netMat));
const NX=31,NY=12;
const backGeo=gridLines(NX,NY,(u,v)=>[lerp(-GW,GW,u),v*GH,-ND]);
scene.add(new THREE.LineSegments(backGeo,netMat));
const netD=new Float32Array(NX*NY),netV=new Float32Array(NX*NY);let netActive=0;
function netImpulse(x,y,str){for(let j=1;j<NY-1;j++)for(let i=1;i<NX-1;i++){const k=j*NX+i;const bx=lerp(-GW,GW,i/(NX-1)),by=j/(NY-1)*GH;
  netV[k]-=str*Math.exp(-((bx-x)**2+(by-y)**2)/0.35);}netActive=3;}
function netUpdate(dt){if(netActive<=0)return;netActive-=dt;const a=backGeo.attributes.position;
  for(let k=0;k<NX*NY;k++){netV[k]+=(-70*netD[k]-5*netV[k])*dt;netD[k]+=netV[k]*dt;a.setZ(k,-ND+netD[k]);}a.needsUpdate=true;}

/* stadium */
function crowdTex(){const c=document.createElement('canvas');c.width=1024;c.height=540;const x=c.getContext('2d');
  x.fillStyle='#1b2230';x.fillRect(0,0,1024,540);
  const shirts=['#1e5bd8','#1e5bd8','#d62828','#d62828','#f2c230','#f4f4f4','#f4f4f4','#23272f','#e76f51','#3a86ff','#1f9d6b','#8d99ae'];
  const skins=['#e0b089','#8d5524','#c68642','#f1c27d','#6b4226','#d9a37a'];const hairs=['#1b1410','#3a2a1c','#6b4a2b','#111','#c9a36a','#777'];
  const RH=30,PW=34;
  for(let r=0;r<18;r++){const y0=r*RH-16;
    
    for(let i=0;i<31;i++){const cx=i*PW+(r%2?PW/2:0)+6+Math.random()*5-17;
      if(i%10===9||Math.random()<.05)continue;
      const sh=shirts[Math.random()*shirts.length|0],sk=skins[Math.random()*skins.length|0];
      const by=y0+RH-10,up=Math.random()<.28;
      x.fillStyle=sh;x.beginPath();x.moveTo(cx+3,by);x.lineTo(cx+4,by-17);x.quadraticCurveTo(cx+17,by-25,cx+30,by-17);x.lineTo(cx+31,by);x.closePath();x.fill();
      x.fillStyle='rgba(0,0,0,.18)';x.fillRect(cx+3,by-6,28,6);
      x.strokeStyle=sh;x.lineWidth=5;x.lineCap='round';
      if(up){x.beginPath();x.moveTo(cx+6,by-17);x.lineTo(cx+1,by-36);x.moveTo(cx+28,by-17);x.lineTo(cx+33,by-36);x.stroke();
        x.fillStyle=sk;x.beginPath();x.arc(cx+1,by-38,3,0,7);x.arc(cx+33,by-38,3,0,7);x.fill();}
      if(Math.random()<.12){x.fillStyle=Math.random()<.5?'#fff':'#f2c230';x.fillRect(cx+8,by-19,18,4);}
      x.fillStyle=sk;x.beginPath();x.arc(cx+17,by-27,6.5,0,7);x.fill();
      x.fillStyle=hairs[Math.random()*hairs.length|0];x.beginPath();x.arc(cx+17,by-29,6.6,Math.PI,2*Math.PI);x.fill();
    }}
  for(let i=0;i<2600;i++){x.fillStyle=`rgba(0,0,0,${Math.random()*.10})`;x.fillRect(Math.random()*1024,Math.random()*540,3,3);}
  const t=srgb(new THREE.CanvasTexture(c));t.anisotropy=renderer.capabilities.getMaxAnisotropy();return t;}
const ct=crowdTex();ct.wrapS=ct.wrapT=THREE.RepeatWrapping;
const crowdMats=[];
function stand(w,h,rx){const g=new THREE.PlaneGeometry(w,h);const uv=g.attributes.uv;for(let i=0;i<uv.count;i++)uv.setXY(i,uv.getX(i)*w/14,uv.getY(i)*h/9);
  const mat=new THREE.MeshBasicMaterial({map:ct,color:0xd8dade});crowdMats.push(mat);const m=new THREE.Mesh(g,mat);m.rotation.x=rx;return m;}
{const s=stand(120,30,-0.62);s.position.set(0,2.8+12.3,-18-8.7);scene.add(s);
 const w=new THREE.Mesh(new THREE.BoxGeometry(120,2.8,0.4),lam(0x1a2230));w.position.set(0,1.4,-18);scene.add(w);
 for(const side of [-1,1]){const g=new THREE.Group();g.rotation.y=side<0?Math.PI/2:-Math.PI/2;
   const s2=stand(90,30,-0.62);s2.position.set(side<0?-15:15,2.8+12.3,-30-8.7);g.add(s2);
   const w2=new THREE.Mesh(new THREE.BoxGeometry(90,2.8,0.4),lam(0x1a2230));w2.position.set(side<0?-15:15,1.4,-30);g.add(w2);scene.add(g);}}
/* ad boards */
{const c=document.createElement('canvas');c.width=1024;c.height=64;const x=c.getContext('2d');
 const segs=[['#1e5bd8','YELLUP'],['#12181f','PÊNALTIS'],['#d62828','YELLUP'],['#f2c230','BOA SORTE']];
 segs.forEach(([bg,tx],i)=>{x.fillStyle=bg;x.fillRect(i*256,0,256,64);x.fillStyle=bg==='#f2c230'?'#12181f':'#fff';
   x.font='800 38px "Barlow Condensed", Arial Narrow, sans-serif';x.textAlign='center';x.textBaseline='middle';x.fillText(tx,i*256+128,34);});
 const t=srgb(new THREE.CanvasTexture(c));t.wrapS=THREE.RepeatWrapping;t.repeat.set(5,1);
 const b=new THREE.Mesh(new THREE.BoxGeometry(44,0.9,0.12),[lam(0x222),lam(0x222),lam(0x222),lam(0x222),new THREE.MeshBasicMaterial({map:t}),lam(0x222)]);
 b.position.set(0,0.45,-4.2);b.castShadow=true;scene.add(b);}
/* floodlights */
for(const s of [-1,1]){const p=new THREE.Mesh(new THREE.CylinderGeometry(0.4,0.6,34,8),lam(0x3a4250));p.position.set(s*38,17,-30);scene.add(p);
  const l=new THREE.Mesh(new THREE.BoxGeometry(7,4,0.6),new THREE.MeshBasicMaterial({color:0xfdfbe8}));l.position.set(s*38,35,-29.5);l.lookAt(0,0,10);scene.add(l);}

/* ball */
function ballTexture(){
  const W=1024,H=512,c=document.createElement('canvas');c.width=W;c.height=H;const x=c.getContext('2d');const img=x.createImageData(W,H),d=img.data;
  const t=(1+Math.sqrt(5))/2,nz=v=>{const l=Math.hypot(v[0],v[1],v[2]);return [v[0]/l,v[1]/l,v[2]/l];};
  const V=[[-1,t,0],[1,t,0],[-1,-t,0],[1,-t,0],[0,-1,t],[0,1,t],[0,-1,-t],[0,1,-t],[t,0,-1],[t,0,1],[-t,0,-1],[-t,0,1]].map(nz);
  const F=[[0,11,5],[0,5,1],[0,1,7],[0,7,10],[0,10,11],[1,5,9],[5,11,4],[11,10,2],[10,7,6],[7,1,8],[3,9,4],[3,4,2],[3,2,6],[3,6,8],[3,8,9],[4,9,5],[2,4,11],[6,2,10],[8,6,7],[9,8,1]];
  const C=V.map(v=>[v[0],v[1],v[2],0.350]).concat(F.map(f=>{const v=nz([V[f[0]][0]+V[f[1]][0]+V[f[2]][0],V[f[0]][1]+V[f[1]][1]+V[f[2]][1],V[f[0]][2]+V[f[1]][2]+V[f[2]][2]]);return [v[0],v[1],v[2],0.412];}));
  for(let j=0;j<H;j++){const th=(j+.5)/H*Math.PI,st=Math.sin(th),ct=Math.cos(th);
    for(let i=0;i<W;i++){const ph=(i+.5)/W*2*Math.PI,X=st*Math.cos(ph),Y=ct,Z=st*Math.sin(ph);
      let b1=9,b2=9,k1=0;for(let k=0;k<32;k++){const q=C[k],dd=Math.acos(Math.min(1,X*q[0]+Y*q[1]+Z*q[2]))/q[3];if(dd<b1){b2=b1;b1=dd;k1=k;}else if(dd<b2)b2=dd;}
      const seam=b2-b1,pent=k1<12;let g=pent?26:240;const sh=1-0.10*b1;g*=sh;
      if(seam<0.07){const m=seam/0.07;g=g*m+(pent?60:120)*(1-m);}
      const o=(j*W+i)*4;d[o]=g;d[o+1]=g;d[o+2]=pent?g:g*0.985;d[o+3]=255;}}
  x.putImageData(img,0,0);const tx=srgb(new THREE.CanvasTexture(c));tx.anisotropy=renderer.capabilities.getMaxAnisotropy();return tx;}
const ball=(function(){
  const m=new THREE.Mesh(new THREE.SphereGeometry(0.11,40,28),new THREE.MeshStandardMaterial({map:ballTexture(),roughness:.38,metalness:0}));
  m.castShadow=true;scene.add(m);return m;})();
const BALL0=new THREE.Vector3(0,0.11,11);
/* ---------------- Mixamo players ---------------- */
let kicker=null, keeper=null; const CLIPS={}, MODELS={};
const KICK_T0=0.12, KICK_TC=0.80;                 // clip start / ball contact (s)
const ROOT_KICK=new THREE.Vector3(-0.93,0,13.8), ROOT_IDLE=new THREE.Vector3(-0.71,0,13.34);
function numTex(n){const c=document.createElement('canvas');c.width=c.height=256;const x=c.getContext('2d');x.clearRect(0,0,256,256);
  x.fillStyle='#fff';x.font='800 210px "Barlow Condensed","Arial Narrow",Arial,sans-serif';x.textAlign='center';x.textBaseline='middle';x.fillText(String(n),128,140);
  return new THREE.CanvasTexture(c);}
function paint(m,frag,U){
  m.userData.U=U;
  m.onBeforeCompile=sh=>{Object.assign(sh.uniforms,U);
    sh.vertexShader='varying vec3 vRest;varying vec3 vRestN;\n'+sh.vertexShader.replace('#include <begin_vertex>','#include <begin_vertex>\nvRest=position;vRestN=normal;');
    sh.fragmentShader='varying vec3 vRest;varying vec3 vRestN;uniform vec3 uA;uniform vec3 uB;uniform vec3 uC;uniform vec4 uP;uniform vec4 uQ;uniform sampler2D uNum;\n'+
      sh.fragmentShader.replace('#include <map_fragment>','#include <map_fragment>\n'+frag);};
}
const FRAG_BODY=`
  if(vRest.y>0.075&&vRest.y<0.47&&abs(vRest.x)<0.4){diffuseColor.rgb=(vRest.y>0.405&&vRest.y<0.45)?uB:uA;}
  if(uP.x>0.5&&vRest.y>1.1&&abs(vRest.x)>0.22){float ax=abs(vRest.x);
    diffuseColor.rgb=ax<uP.y-0.035?uC:(ax<uP.y?uB:uQ.rgb);
    if(ax>uP.y+0.03&&vRestN.y>0.35)diffuseColor.rgb=mix(uB,uQ.rgb,0.3);}`;
const FRAG_SHIRT=`
  if(vRest.y>uQ.x)discard;
  diffuseColor.rgb=uA;float ax=abs(vRest.x);
  if(uP.z>0.5&&uP.z<1.5&&ax<0.21){float st=step(0.5,fract(vRest.x*7.5+0.25));diffuseColor.rgb=mix(uA,uB,st);}
  if(uP.z>1.5&&vRest.y>uQ.y-0.085&&ax>0.075)diffuseColor.rgb=uB;
  if(ax>0.15&&ax<0.185&&vRest.y<uQ.y-0.2)diffuseColor.rgb=uB;
  if(ax>uP.x||vRest.y>uP.y)diffuseColor.rgb=uB;
  if(vRestN.z>0.3&&distance(vRest.xy,vec2(0.075,uQ.y-0.2))<0.026)diffuseColor.rgb=uC;
  if(vRestN.z<-0.25&&vRest.z<0.03){vec2 q=vec2((0.125-vRest.x)/0.25,(vRest.y-uP.w)/0.25);
    if(q.x>0.0&&q.x<1.0&&q.y>0.0&&q.y<1.0){float a=texture2D(uNum,q).a;diffuseColor.rgb=mix(diffuseColor.rgb,uC,a);}}`;
const FRAG_SHORTS=`
  diffuseColor.rgb=uA;float ax=abs(vRest.x);
  if(uP.z>0.5){if(vRest.y<0.5){diffuseColor.rgb=(vRest.y>0.405&&vRest.y<0.45)?uB:uC;}
    else if(vRest.y<0.535)diffuseColor.rgb=uB;}
  else if(vRest.y<uP.x)diffuseColor.rgb=uB;`;
const col=h=>({value:new THREE.Color(h)});
function makePlayer(num,gltf,sc){
  const inner=THREE.SkeletonUtils.clone(gltf.scene);inner.scale.setScalar(sc);
  const root=new THREE.Group(); root.add(inner); scene.add(root);
  const P={root,g:inner,s:sc,bone:{},cur:null,act:{}};
  const nt=numTex(num);
  inner.traverse(o=>{
    if(o.isBone)P.bone[o.name]=o;
    if(!o.isMesh)return;
    o.castShadow=true;o.frustumCulled=false;
    const m=o.material.clone();
    if(!o.geometry.boundingBox)o.geometry.computeBoundingBox();const bb=o.geometry.boundingBox;
    if(/Hair/i.test(m.name)){m.opacity=1;m.transparent=false;m.alphaTest=0.35;m.side=THREE.DoubleSide;m.depthWrite=true;if(/Hair/i.test(o.name))P.hair=m;}
    else{m.color.set(0xffffff);m.metalness=0;m.roughness=0.8;}
    if(/Body/i.test(o.name)){P.body=m;paint(m,FRAG_BODY,{uA:col(0xffffff),uB:col(0xffffff),uC:col(0xffffff),uP:{value:new THREE.Vector4(0,0.7,0,0)},uQ:{value:new THREE.Vector4(9,0,0,0)},uNum:{value:nt}});}
    if(/Shirt/i.test(o.name)){m.map=null;m.roughness=0.92;P.shirt=m;
      paint(m,FRAG_SHIRT,{uA:col(0xffffff),uB:col(0xffffff),uC:col(0xffffff),uP:{value:new THREE.Vector4(bb.max.x-0.035,bb.max.y-0.03,0,bb.max.y-0.44)},uQ:{value:new THREE.Vector4(9,bb.max.y,0,0)},uNum:{value:nt}});P.shirtTop=bb.max.y;}
    if(/Shorts|Pants/i.test(o.name)){m.map=null;m.roughness=0.92;P.shorts=m;
      paint(m,FRAG_SHORTS,{uA:col(0xffffff),uB:col(0xffffff),uC:col(0xffffff),uP:{value:new THREE.Vector4(bb.min.y+0.03,9,/Pants/i.test(o.name)?1:0,0)},uQ:{value:new THREE.Vector4(9,0,0,0)},uNum:{value:nt}});}
    if(/Sneakers/i.test(o.name)){m.color.set(0x2a2a2a);P.boots=m;}
    m.needsUpdate=true;o.material=m;
  });
  P.mixer=new THREE.AnimationMixer(inner);
  for(const k in CLIPS){const a=P.mixer.clipAction(CLIPS[k]);
    if(k!=='idle'){a.setLoop(THREE.LoopOnce,1);a.clampWhenFinished=true;}P.act[k]=a;}
  return P;
}
// kit = {shirt,trim,shorts,socks,num,stripes,long}
function wear(P,k){
  const S=P.shirt.userData.U,B=P.body.userData.U,H=P.shorts.userData.U;
  S.uA.value.set(k.shirt);S.uB.value.set(k.trim);S.uC.value.set(k.num);S.uP.value.z=k.long?2:(k.stripes?1:0);
  
  H.uA.value.set(k.shorts);H.uB.value.set(k.trim);H.uC.value.set(k.socks);
  B.uA.value.set(k.socks);B.uB.value.set(k.trim);B.uC.value.set(k.shirt);B.uP.value.x=k.long?1:0;
}
function play(P,name,start,fade){const a=P.act[name];a.reset();a.time=start||0;a.setEffectiveWeight(1);a.play();
  if(P.cur&&P.cur!==a&&fade)a.crossFadeFrom(P.cur,fade,false);else if(P.cur&&P.cur!==a)P.cur.stop();P.cur=a;}
function toIdle(P){P.mixer.stopAllAction();P.cur=null;play(P,'idle',Math.random()*2,0);P.g.scale.x=P.s;}

/* ---------------- torcida (folha de sprites pré-renderizada) ---------------- */
let CROWD=null,cheerUntil=0;
function buildCrowd(ac){
  const CW=96,CH=144,FR=6,NV=12,H=ac.height,sets=['clap','cheer'];
  let seed=7;const rnd=()=>{seed=(seed*16807)%2147483647;return seed/2147483647;};
  const seats=[],RH=30,PW=34;
  for(let r=0;r<18;r++)for(let i=0;i<31;i++){if(i%10===9||rnd()<.03)continue;
    seats.push({x:i*PW+(r%2?PW/2:0)-14+rnd()*6,y:r*RH-46,v:rnd()*NV|0,ph:rnd()*FR|0,fan:rnd()});}
  const TEX={clap:[],cheer:[]};
  sets.forEach(sn=>{for(let f=0;f<FR;f++){const c=document.createElement('canvas');c.width=1024;c.height=540;const x=c.getContext('2d');
    x.fillStyle='#1b2230';x.fillRect(0,0,1024,540);
    for(const st of seats){const up=sn==='cheer'?(st.fan<0.85):(st.fan<0.10);const col=(up?FR:0)+((f+st.ph)%FR);
      for(const oy of [0,540]){if(st.y+oy>540)continue;x.drawImage(ac,col*CW,H-(st.v+1)*CH,CW,CH,st.x,st.y+oy,46,69);}}
    const t=srgb(new THREE.CanvasTexture(c));t.wrapS=t.wrapT=THREE.RepeatWrapping;t.anisotropy=renderer.capabilities.getMaxAnisotropy();TEX[sn].push(t);}});
  CROWD={TEX,FR};
}
function crowdTick(time){if(!CROWD)return;const sn=time<cheerUntil?'cheer':'clap';
  const t=CROWD.TEX[sn][Math.floor(time*(sn==='cheer'?8:6))%CROWD.FR];
  if(crowdMats[0].map!==t)crowdMats.forEach(m=>{m.map=t;});}

/* ---------------- uniformes ---------------- */
const lum=c=>{const k=new THREE.Color(c);return 0.299*k.r+0.587*k.g+0.114*k.b;};
let kits={kicker:{primaria:'#2563eb',secundaria:'#ffffff',terciaria:'#1e3a5f'},keeper:{primaria:'#22aa22',secundaria:'#ffcc00',terciaria:'#111111'}};
const cdist=(a,b)=>{const x=new THREE.Color(a),y=new THREE.Color(b);return Math.hypot(x.r-y.r,x.g-y.g,x.b-y.b);};
function kitOf(c,long){
  // camisa = primária; detalhes e meião = secundária; calção = terciária (ou secundária, se a terciária for igual à primária)
  const shirt=c.primaria,trim=cdist(c.secundaria,shirt)>0.25?c.secundaria:(lum(shirt)>0.5?'#15181d':'#ffffff');
  const shorts=cdist(c.terciaria,shirt)>0.25?c.terciaria:trim;
  const num=cdist(trim,shirt)>0.5?trim:(lum(shirt)>0.6?'#15181d':'#ffffff');
  return {shirt,trim,shorts,socks:trim,num,stripes:false,long:!!long};
}
function applyKits(){
  if(!kicker)return;
  wear(kicker,kitOf(kits.kicker,false));wear(keeper,kitOf(kits.keeper,true));
  keeper.body.userData.U.uQ.value.set(0.95,0.95,0.92,0);
}
api.setKits=function(k,g){
  const f=(o,d)=>({primaria:(o&&o.primaria)||d.primaria,secundaria:(o&&o.secundaria)||d.secundaria,terciaria:(o&&o.terciaria)||d.terciaria});
  kits={kicker:f(k,kits.kicker),keeper:f(g,kits.keeper)};applyKits();};

/* ---------------- cobrança ---------------- */
let shot=null,state='idle',t=0,dirty=false;
const COLX={L:-2.55,C:0,R:2.55},ROWY={T:1.95,M:1.2,B:0.42};
function resetScene(){
  ball.position.copy(BALL0);ball.rotation.set(0,0,0);camZ=CAM0.z;shot=null;state='idle';dirty=false;
  if(!kicker)return;
  toIdle(kicker);toIdle(keeper);
  kicker.root.position.copy(ROOT_IDLE);kicker.root.rotation.set(0,Math.PI,0);
  keeper.root.position.set(0,0,0.1);keeper.root.rotation.set(0,0,0);
  kicker.mixer.update(0);keeper.mixer.update(0);
}
api.reset=function(){if(dirty)resetScene();};
api.play=function(chute,defesa,isGol){
  return new Promise(function(res){
    if(!kicker){setTimeout(res,1800);return;}
    if(dirty)resetScene();
    const c={row:chute[0],col:chute[1]},d={row:defesa[0],col:defesa[1]};
    let tx=COLX[c.col]+(Math.random()-.5)*0.3,ty=ROWY[c.row];
    if(c.col==='C'&&c.row==='B')tx=-0.35;if(c.col==='C'&&c.row==='M')ty=1.5;
    const p=0.62,S=15+p*19;
    const tgt=isGol?{x:COLX[d.col],y:ROWY[d.row]}:{x:tx,y:ty};
    shot={tx,ty,S,out:isGol?'goal':'save',T:Math.hypot(11,tx,ty)/S,curve:(Math.random()-.5)*0.3,arc:0.25,launched:false,phys:false,
      vel:new THREE.Vector3(),prev:new THREE.Vector3(),done:0,finished:false,kcol:d.col,krow:d.row,tgt,kx0:0,dive:null,resolve:res};
    state='run';t=0;dirty=true;
  });
};
function startDive(sh){
  const col=sh.kcol,row=sh.krow;let name='dive',tc=1.22,reach=2.95,k=1,sgn=1,bump=0;
  if(col==='C'&&row!=='B'){name='catch';tc=0.42;bump=row==='T'?0.35:0;}
  else if(col==='C'){k=0.12;}
  else{sgn=col==='R'?-1:1;
    if(row==='T'){tc=0.92;reach=2.4;bump=0.3;}else if(row==='M'){tc=1.05;reach=2.7;bump=0.1;}
    k=clamp(Math.abs(sh.tgt.x)/(reach*keeper.s),0.45,1.15);}
  keeper.g.scale.x=sgn*keeper.s;
  sh.dive={name,k,sgn,bump,mid:name==='catch'};sh.kx0=keeper.root.position.x;
  play(keeper,name,Math.max(name==='catch'?0:0.2,tc-sh.T),0.12);
}
function update(dt,time){
  if(!kicker)return;
  kicker.mixer.update(dt);keeper.mixer.update(dt);
  if(state==='idle'){keeper.root.position.x=Math.sin(time*1.3)*0.1;return;}
  const sh=shot;if(!sh)return;
  if(state==='run'){
    if(!sh.launched){sh.launched=true;play(kicker,'kick',KICK_T0,0.12);}
    t+=dt;kicker.root.position.lerpVectors(ROOT_IDLE,ROOT_KICK,clamp(t/0.12,0,1));
    if(t>=KICK_TC-KICK_T0){state='flight';t=0;kicker.root.position.copy(ROOT_KICK);sh.prev.copy(ball.position);startDive(sh);}
    return;
  }
  t+=dt;const dv=sh.dive;
  if(dv){
    keeper.root.position.x=sh.kx0+(dv.k-1)*dv.sgn*keeper.bone.Hips.position.x*keeper.s;
    const ct=keeper.act[dv.name].time;
    keeper.root.position.y=dv.bump*Math.sin(Math.PI*clamp(dv.mid?ct/0.9:(ct-0.6)/0.8,0,1));
  }
  if(!sh.phys){
    const s=clamp(t/sh.T,0,1);const endZ=sh.out==='save'?1.2:0;
    sh.prev.copy(ball.position);
    ball.position.set(lerp(0,sh.tx,s)+sh.curve*Math.sin(Math.PI*s),lerp(0.11,sh.ty,s)+sh.arc*4*s*(1-s),lerp(11,endZ,s));
    ball.rotation.x-=dt*sh.S*1.5;ball.rotation.y+=dt*sh.curve*20;
    if(s>=1){sh.phys=true;const v=sh.vel.copy(ball.position).sub(sh.prev).divideScalar(Math.max(dt,1e-3));
      if(sh.out==='goal'){v.multiplyScalar(0.55);cheerUntil=time+4.5;}
      else{const dx=Math.sign(sh.tx)||1;v.set(dx*(2+Math.random()*2),1.5+Math.random()*2,4+Math.random()*2);}}
  }else{
    const v=sh.vel;v.y-=9.8*dt;ball.position.addScaledVector(v,dt);ball.rotation.x-=v.z*dt*8;
    if(sh.out==='goal'&&ball.position.z<-ND+0.14&&Math.abs(ball.position.x)<GW){ball.position.z=-ND+0.14;
      if(!sh.netHit){sh.netHit=true;netImpulse(ball.position.x,ball.position.y,Math.min(4,v.length()*0.35));}v.z=Math.abs(v.z)*0.12;v.x*=0.3;}
    if(ball.position.y<0.11){ball.position.y=0.11;if(Math.abs(v.y)>0.6)v.y=-v.y*0.45;else v.y=0;v.x*=0.92;v.z*=0.92;}
    sh.done+=dt;if(sh.done>0.55&&!sh.finished){sh.finished=true;sh.resolve();}
  }
  camZ=lerp(camZ,CAM0.z-2.5,dt*1.5);
}

/* ---------------- câmera, layout e laço ---------------- */
const _v=new THREE.Vector3();
function px(x,y){_v.set(x,y,0).project(camera);return [( _v.x+1)/2*canvas.clientWidth,(1-_v.y)/2*canvas.clientHeight];}
api.goalRect=function(){camera.position.set(CAM0.x,CAM0.y,CAM0.z);camera.lookAt(LOOK0);camera.updateMatrixWorld();
  const a=px(-GW,GH),b=px(GW,0);return {left:a[0],top:a[1],width:b[0]-a[0],height:b[1]-a[1]};};
function resize(){const w=canvas.clientWidth,h=canvas.clientHeight;if(!w||!h)return;renderer.setSize(w,h,false);camera.aspect=w/h;
  const need=2*Math.atan(5.3/20);camera.fov=clamp(2*Math.atan(Math.tan(need/2)/camera.aspect)*180/Math.PI,24,70);camera.updateProjectionMatrix();
  if(opts.onLayout)opts.onLayout(api.goalRect());}
if(window.ResizeObserver)new ResizeObserver(resize).observe(canvas);else addEventListener('resize',resize);
resize();
const clock=new THREE.Clock();
(function loop(){const dt=Math.min(clock.getDelta(),0.05),time=clock.elapsedTime;
  update(dt,time);netUpdate(dt);crowdTick(time);
  camera.position.set(CAM0.x,CAM0.y,camZ);camera.lookAt(LOOK0);
  renderer.render(scene,camera);requestAnimationFrame(loop);})();

/* ---------------- carregamento ---------------- */
(function(){
  const L=new THREE.GLTFLoader(),names=['idle','kick','dive','catch'];let left=names.length+1;
  const norm=n=>n.replace(/^mixamorig\d*:?/,'');
  const fail=e=>{console.warn('Arena3D: falha ao carregar modelo',e);if(opts.onError)opts.onError(e);};
  const done=()=>{if(--left)return;
    try{kicker=makePlayer(10,MODELS.bryce,1);keeper=makePlayer(1,MODELS.bryce,1.22);
      keeper.hair.color.set(0x2a2a2a);keeper.body.color.set(0xcfa283);
      resetScene();applyKits();api.ready=true;if(opts.onReady)opts.onReady();}catch(e){fail(e);}};
  L.load(BASE+'bryce.glb',g=>{g.scene.traverse(o=>{o.name=norm(o.name);});MODELS.bryce=g;done();},undefined,fail);
  names.forEach(n=>L.load(BASE+n+'.glb',g=>{const c=g.animations[0];c.name=n;c.tracks.forEach(k=>{k.name=norm(k.name);});CLIPS[n]=c;done();},undefined,fail));
  const im=new Image();im.onload=()=>{try{buildCrowd(im);}catch(e){console.warn('Arena3D: torcida',e);}};im.src=BASE+'crowd_atlas.png';
})();
}
})();
