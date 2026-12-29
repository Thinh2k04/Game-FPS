import * as T from 'three'
import {mergeGeometries} from 'three/addons/utils/BufferGeometryUtils.js'

// Sky, moon and vegetation. Leaves are painted on canvases once, then every
// plant is assembled from instanced, wind-blown cards.
const {sin,cos,PI,sqrt,abs,min,max}=Math
export const moonDirection=new T.Vector3(.3,.43,-.9).normalize()

const skyShader=`
uniform vec3 horizon,zenith,glow,moonAt;
uniform float clock,flash,fire;
varying vec3 ray;
float hash(vec2 v){return fract(sin(dot(v,vec2(127.1,311.7)))*43758.545);}
float noise(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);
 return mix(mix(hash(i),hash(i+vec2(1,0)),f.x),mix(hash(i+vec2(0,1)),hash(i+vec2(1,1)),f.x),f.y);}
float fbm(vec2 p){float a=.5,s=0.;for(int i=0;i<5;i++){s+=a*noise(p);p=mat2(1.62,1.18,-1.18,1.62)*p+3.1;a*=.5;}return s;}
float craters(vec2 p){
 vec2 cell=floor(p);float s=0.;
 for(int j=-1;j<=1;j++)for(int i=-1;i<=1;i++){
 vec2 c=cell+vec2(i,j);float h=hash(c);
 float r=.1+.32*h*h,d=length(p-c-.5-.34*(vec2(hash(c+7.),hash(c+19.))-.5))/r;
 s+=(smoothstep(1.25,1.,d)*smoothstep(.72,1.,d)*.8-smoothstep(.95,.35,d)*.5)*step(.35,h);
 }
 return s;
}
void main(){
 vec3 r=normalize(ray);
 float up=max(r.y,0.);
 vec3 c=mix(horizon,zenith,smoothstep(0.,.55,up));
 vec3 side=normalize(cross(moonAt,vec3(0,1,0))),top=cross(side,moonAt);
 float facing=dot(r,moonAt);
 vec2 m=vec2(dot(r,side),dot(r,top))/.066;
 float d=length(m);
 // stars, only where the sky is open
 vec2 g=r.xz/(r.y+.35)*62.;float star=step(.988,hash(floor(g)))*smoothstep(.32,0.,length(fract(g)-.5));
 vec2 q=r.xz/(r.y+.22);
 float drift=clock*.011;
 float body=fbm(q*1.5+vec2(drift,drift*.4));
 float wisps=fbm(q*4.2+vec2(drift*2.1,-drift)+body*1.4);
 float cloud=smoothstep(.36,.74,body*.68+wisps*.38);
 float halo=facing>0.?exp(-d*.62)*.6+exp(-d*.17)*.2:0.;
 c+=star*(1.-cloud)*.35*up;
 // clouds: dark bellies, silver where the moon stands behind them
 vec3 belly=mix(horizon*.62,zenith*.8,.4);
 c=mix(c,belly+glow*halo*(.75+.7*wisps),cloud*.86*smoothstep(.0,.13,up));
 c+=glow*halo*(1.-cloud*.45);
 if(facing>0.&&d<1.06){
 float z=sqrt(max(0.,1.-d*d));
 vec2 s=m*(1.+.28*(1.-z));
 float maria=smoothstep(.4,.62,fbm(s*1.55+vec2(4.3,1.7)));
 float pits=craters(s*3.1+5.)*.5+craters(s*7.3)*.27;
 float rays=pow(max(0.,noise(vec2(atan(s.y+.62,s.x-.16)*7.,1.))),3.)*exp(-length(s-vec2(.16,-.62))*1.7);
 float lit=.74-.42*maria+pits*.3+rays*.3+(fbm(s*9.)-.5)*.2;
 lit*=.5+.5*pow(z,.42);
 vec3 disc=mix(vec3(.96,.93,.84),vec3(1.,.3,.14),fire)*lit*.92;
 c=mix(c,disc,smoothstep(1.03,.985,d)*(1.-cloud*.62));
 }
 c+=flash*vec3(.32,.4,.52)*(.4+cloud);
 gl_FragColor=vec4(c,1.);
 #include <tonemapping_fragment>
 #include <colorspace_fragment>
}`

function painter(w,h,resources,draw){
 const el=document.createElement('canvas');el.width=w;el.height=h
 const c=el.getContext('2d');draw(c)
 // Bleed leaf colour under the transparent area so distant mipmaps have no pale rim.
 const map=new T.CanvasTexture(el);map.colorSpace=T.SRGBColorSpace;map.anisotropy=4
 resources.push(map);return map
}

// A leaf card that leaves the stem, arches and droops. It points along +z.
function blade(width,rise,droop,fold,rows=12){
 const g=new T.PlaneGeometry(1,1,4,rows),p=g.attributes.position
 for(let i=0;i<p.count;i++){
 const u=p.getX(i),v=p.getY(i)+.5
 const a=rise-(rise+droop)*v*.5
 p.setXYZ(i,u*width,sin(a)*v-abs(u)*fold*width+.012*sin(v*21+u*9),cos(a)*v)
 }
 g.computeVertexNormals();return g
}
export function createNature({scene,area,atHome,homes,block,rand,resources}){
 const R=(a,b)=>a+rand()*(b-a),pick=a=>a[Math.floor(rand()*a.length)]
 const clock={value:0}
 // ---- sky
 const uniforms={horizon:{value:new T.Color()},zenith:{value:new T.Color()},glow:{value:new T.Color()},moonAt:{value:moonDirection},clock,flash:{value:0},fire:{value:0}}
 const dome=new T.Mesh(new T.SphereGeometry(95,40,24),new T.ShaderMaterial({uniforms,side:T.BackSide,depthWrite:false,fog:false,
 vertexShader:'varying vec3 ray;void main(){ray=position;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',fragmentShader:skyShader}))
 dome.renderOrder=-20;dome.frustumCulled=false;dome.visible=area!=='well';scene.add(dome)
 function update(t,cam,state,flash){
 clock.value=t
 if(!dome.visible)return
 dome.position.copy(cam.position)
 const red=state.rite||area==='past'
 uniforms.fire.value=red?.85:0
 uniforms.horizon.value.copy(scene.fog.color)
 if(state.rite&&area!=='past')uniforms.horizon.value.multiplyScalar(1.25)
 uniforms.zenith.value.setHex(red?0x140606:0x07131f)
 uniforms.glow.value.setHex(red?0xa03a20:0x86a9b8)
 uniforms.flash.value=state.blink?0:flash
 if(state.blink){uniforms.horizon.value.multiplyScalar(.06);uniforms.zenith.value.multiplyScalar(.06);uniforms.glow.value.multiplyScalar(.05)}
 }
 if(area==='well')return {update}

 // ---- painted textures
 const hsl=(h,s,l,a=1)=>`hsla(${h},${s}%,${l}%,${a})`
 const bananaMap=painter(256,1024,resources,c=>{
 const half=y=>112*sqrt(max(0,sin(PI*min(1,(y+.02)/1.02)**.8)))
 for(const side of [-1,1]){
 let y=0
 while(y<1){
 // the wind has torn the blade into strips between the veins
 const strip=.012+rand()*.05,end=min(1,y+strip),torn=rand()<.42?R(.35,.9):1
 const w0=half(y)*(.93+rand()*.07),w1=half(end)*(.93+rand()*.07),sag=26+rand()*16
 const grad=c.createLinearGradient(128,0,128+side*115,0),hue=R(88,112),dry=rand()<.13
 grad.addColorStop(0,hsl(hue,38,32));grad.addColorStop(.75,hsl(hue,42,dry?24:25));grad.addColorStop(1,hsl(dry?34:58,38,dry?22:27))
 c.fillStyle=grad;c.beginPath();c.moveTo(128,1024*(1-y))
 c.lineTo(128+side*w0,1024*(1-y)-sag);c.lineTo(128+side*w1,1024*(1-end)-sag+(torn<1?9:-1));c.lineTo(128,1024*(1-end)-1);c.fill()
 y=end
 }
 c.lineWidth=1
 for(let i=0;i<150;i++){
 const v=i/150,w=half(v);c.strokeStyle=hsl(90,30,i%2?18:40,.38)
 c.beginPath();c.moveTo(128,1024*(1-v));c.quadraticCurveTo(128+side*w*.5,1024*(1-v)-8,128+side*w*.96,1024*(1-v)-30);c.stroke()
 }
 }
 c.strokeStyle='#a5a869';c.lineWidth=9;c.beginPath();c.moveTo(128,1024);c.lineTo(128,30);c.stroke()
 c.strokeStyle='#5d6a37';c.lineWidth=3;c.beginPath();c.moveTo(131,1024);c.lineTo(130,30);c.stroke()
 })
 const frondMap=painter(256,1024,resources,c=>{
 for(const side of [-1,1])for(let i=0;i<74;i++){
 const v=.06+.93*i/74,len=118*sin(PI*(.12+.86*v))**.6,y=1024*(1-v),lift=30+58*v
 c.fillStyle=hsl(R(82,108),R(28,42),R(19,33));c.beginPath();c.moveTo(128,y+6)
 c.quadraticCurveTo(128+side*len*.5,y-lift*.75,128+side*len,y-lift+R(-6,14));c.quadraticCurveTo(128+side*len*.45,y-lift*.35,128,y-5);c.fill()
 }
 c.strokeStyle='#7f7b45';c.lineWidth=8;c.beginPath();c.moveTo(128,1024);c.lineTo(128,20);c.stroke()
 })
 const sprayMap=painter(512,512,resources,c=>{
 const leaf=(x,y,a,s)=>{
 c.save();c.translate(x,y);c.rotate(a);c.fillStyle=hsl(R(80,118),R(24,40),R(13,31))
 c.beginPath();c.moveTo(0,0);c.quadraticCurveTo(s*.42,-s*.5,0,-s);c.quadraticCurveTo(-s*.42,-s*.5,0,0);c.fill()
 c.strokeStyle=hsl(90,20,38,.5);c.beginPath();c.moveTo(0,0);c.lineTo(0,-s*.9);c.stroke();c.restore()
 }
 for(let b=0;b<13;b++){
 const a=-1.25+2.5*b/12+R(-.1,.1),len=R(260,440)
 c.strokeStyle='#30291d';c.lineWidth=4;c.beginPath();c.moveTo(256,506);c.quadraticCurveTo(256+sin(a)*len*.3,506-len*.55,256+sin(a)*len*.62,506-cos(a)*len);c.stroke()
 for(let i=0;i<30;i++){
 const k=R(.18,1),x=256+sin(a)*len*(.6*k*k+.02),y=506-len*k*(cos(a)*k+(1-k)*.95)
 leaf(x+R(-16,16),y+R(-14,14),a+R(-1.5,1.5),R(24,50))
 }
 }
 })
 const bambooMap=painter(512,512,resources,c=>{
 for(let b=0;b<10;b++){
 const x0=256+R(-20,20),x1=R(40,472),y1=R(20,300)
 c.strokeStyle='#58613a';c.lineWidth=2;c.beginPath();c.moveTo(x0,508);c.quadraticCurveTo(x0,y1+60,x1,y1);c.stroke()
 for(let i=0;i<21;i++){
 const k=R(.25,1),x=x0+(x1-x0)*k*k,y=508+(y1-508)*k*(1.5-.5*k),a=R(-2.3,2.3),s=R(38,82)
 c.save();c.translate(x,y);c.rotate(a);c.fillStyle=hsl(R(66,98),R(24,40),R(20,36));c.beginPath();c.moveTo(0,0);c.quadraticCurveTo(s*.12,-s*.4,0,-s);c.quadraticCurveTo(-s*.12,-s*.4,0,0);c.fill();c.restore()
 }
 }
 })
 const grassMap=painter(256,256,resources,c=>{
 for(let i=0;i<74;i++){
 const x=R(48,208),h=R(70,245)*(1-abs(x-128)/190),lean=(x-128)*.6+R(-34,34),w=R(3,7)
 const g=c.createLinearGradient(0,256,0,256-h);g.addColorStop(0,hsl(84,30,9));g.addColorStop(1,hsl(R(62,100),R(22,38),R(24,37)))
 c.fillStyle=g;c.beginPath();c.moveTo(x-w/2,256);c.quadraticCurveTo(x+lean*.2,256-h*.6,x+lean,256-h);c.quadraticCurveTo(x+lean*.3+w,256-h*.5,x+w/2,256);c.fill()
 }
 })
 const barkMap=painter(256,512,resources,c=>{
 c.fillStyle='#4b4238';c.fillRect(0,0,256,512)
 for(let i=0;i<620;i++){
 const x=R(0,256),y=R(-40,512);c.strokeStyle=rand()<.55?hsl(28,16,R(8,18),.7):hsl(R(35,80),12,R(28,42),.5);c.lineWidth=R(1,5)
 c.beginPath();c.moveTo(x,y);c.bezierCurveTo(x+R(-9,9),y+25,x+R(-9,9),y+50,x+R(-8,8),y+R(40,110));c.stroke()
 }
 for(let i=0;i<60;i++){c.fillStyle=hsl(95,26,R(18,30),.2);c.beginPath();c.ellipse(R(0,256),R(0,512),R(6,26),R(8,40),0,0,7);c.fill()}
 })
 const stemMap=painter(128,512,resources,c=>{
 c.fillStyle='#5f6439';c.fillRect(0,0,128,512)
 for(let i=0;i<190;i++){c.fillStyle=hsl(pick([28,42,75,88]),R(20,36),R(12,40),.32);c.fillRect(R(0,128),R(-60,512),R(2,15),R(60,330))}
 for(let i=0;i<8;i++){c.strokeStyle='#241b10b0';c.lineWidth=R(2,4);const y=R(0,512);c.beginPath();c.moveTo(0,y);c.quadraticCurveTo(64,y-R(30,80),128,y-R(0,20));c.stroke()}
 })
 const ringMap=painter(64,512,resources,c=>{
 c.fillStyle='#77756a';c.fillRect(0,0,64,512)
 for(let i=0;i<18;i++){const y=i*28.4;c.fillStyle='#38362f';c.fillRect(0,y,64,4);c.fillStyle='#a19e8d66';c.fillRect(0,y+4,64,5)}
 for(let i=0;i<150;i++){c.fillStyle=hsl(R(50,100),14,R(15,48),.28);c.fillRect(R(0,64),R(0,512),R(2,12),R(3,18))}
 })
 // ---- materials with wind; the free end of every card moves the most
 function leafy(map,power,color=0xffffff,along='position.z'){
 const m=new T.MeshLambertMaterial({map,color,alphaTest:.36,side:T.DoubleSide,emissiveMap:map,emissive:0x1c2b26})
 m.onBeforeCompile=s=>{
 s.uniforms.clock=clock
 // Leaves let light through: do not flip the normal on the far side.
 s.fragmentShader=s.fragmentShader.replace('#include <normal_fragment_begin>','#include <normal_fragment_begin>\n normal=normalize(vNormal);')
 s.vertexShader=s.vertexShader.replace('#include <common>','#include <common>\nuniform float clock;').replace('#include <begin_vertex>',`#include <begin_vertex>
 #ifdef USE_INSTANCING
 float seed=instanceMatrix[3].x*.7+instanceMatrix[3].z*.9+instanceMatrix[0].x*3.;
 float loose=clamp(${along},0.,1.);loose*=loose;
 float gust=.65+.35*sin(clock*.37+instanceMatrix[3].x*.12);
 transformed.y+=loose*gust*${power.toFixed(3)}*sin(clock*1.55+seed);
 transformed.x+=loose*gust*${(power*.8).toFixed(3)}*sin(clock*2.1+seed*1.7);
 #endif`)
 }
 m.customProgramCacheKey=()=>along+power
 return m
 }
 const banana=leafy(bananaMap,.05),withered=leafy(bananaMap,.02,0x8a6238),frond=leafy(frondMap,.055)
 const spray=leafy(sprayMap,.05,0xffffff,'uv.y'),bambooLeaf=leafy(bambooMap,.07,0xffffff,'uv.y'),grass=leafy(grassMap,.09,0xffffff,'uv.y')
 const fernMap=new T.TextureLoader().load('./undergrowth.png')
 fernMap.colorSpace=T.SRGBColorSpace;fernMap.anisotropy=4;resources.push(fernMap)
 const fern=leafy(fernMap,.045,0xb9ccc0,'uv.y')
 const solid=(map,color=0xffffff)=>new T.MeshLambertMaterial({map,color})
 const bark=solid(barkMap),deadBark=solid(barkMap,0x8b8a90),stem=solid(stemMap),ringed=solid(ringMap),culm=solid(ringMap,0x7d8a4c),bud=new T.MeshLambertMaterial({color:0x4a1626})
 // ---- instancing
 const groups=new Map(),o=new T.Object3D()
 function put(geo,mat,x,y,z,sx,sy,sz,rx=0,ry=0,rz=0){
 if(!groups.has(geo))groups.set(geo,new Map())
 const g=groups.get(geo);if(!g.has(mat))g.set(mat,[])
 o.position.set(x,y,z);o.rotation.set(rx,ry,rz,'YXZ');o.scale.set(sx,sy,sz);o.updateMatrix();g.get(mat).push(o.matrix.clone())
 }
 // ---- plants
 const arches=[blade(.29,.95,.75,.5),blade(.31,1.15,1.35,.6),blade(.28,.6,1.6,.7)]
 const fronds=[blade(.34,.8,1.1,.55),blade(.32,.35,1.7,.7)]
 const hanging=blade(.24,-1.1,1.5,1.1,8)
 const trunk=new T.CylinderGeometry(.62,1,1,12,4);trunk.translate(0,.5,0)
 const budShape=new T.SphereGeometry(1,10,8)
 function bananaClump(x,z,n=3,size=1){
 for(let k=0;k<n;k++){
 const a=k*2.3+rand(),d=k?R(.35,.75):0,px=x+sin(a)*d,pz=z+cos(a)*d,h=(k?R(1.1,2.2):R(2.3,3))*size,r=(.09+.035*h)
 const tx=k?R(-.12,.12):0,tz=k?R(-.12,.12):0
 put(trunk,stem,px,0,pz,r,h,r,tx,0,tz)
 const topX=px-sin(tz)*h,topZ=pz+sin(tx)*h,leaves=k?6:9
 for(let j=0;j<leaves;j++){const L=R(1.35,2.05)*size*(k?.8:1);put(arches[j%3],banana,topX,h-.12-.05*j,topZ,L,L,L,-.32*(1-j/leaves),a+j*2.4+R(-.2,.2),R(-.25,.25))}
 for(let j=0;j<3;j++){const L=R(.9,1.4)*size;put(hanging,withered,topX,h-.25,topZ,L,L,L,.25,j*2.1+rand(),0)}
 if(!k&&rand()<.5){put(trunk,stem,topX+.33,h-.62,topZ,.025,.6,.025,0,0,-.45);put(budShape,bud,topX+.36,h-.72,topZ,.075,.15,.075)}
 }
 }
 function areca(x,z,h){
 const lx=R(-.05,.05),lz=R(-.05,.05)
 put(trunk,ringed,x,0,z,.13,h,.13,lx,0,lz)
 const tx=x-sin(lz)*h,tz=z+sin(lx)*h,n=11
 for(let j=0;j<n;j++){const L=R(1.9,2.6);put(fronds[j%2],frond,tx,h-.05,tz,L,L,L,j%2?.1:-.25,j*2.4+rand()*.3,R(-.15,.15))}
 }
 // Branching skeletons, shared by the banyan, garden trees and dead trees.
 function skeleton(depth,spread,gnarl,seedLength){
 const parts=[],tips=[],Y=new T.Vector3(0,1,0),q=new T.Quaternion()
 const limb=(a,b,r0,r1)=>{
 const l=a.distanceTo(b),g=new T.CylinderGeometry(r1,r0,l*1.06,depth>3&&r0<.03?4:7,1,true)
 q.setFromUnitVectors(Y,b.clone().sub(a).normalize());g.applyQuaternion(q);g.translate((a.x+b.x)/2,(a.y+b.y)/2,(a.z+b.z)/2);parts.push(g)
 }
 ;(function grow(at,dir,len,r,d){
 let p=at,v=dir.clone()
 for(let s=0;s<3;s++){
 v.add(new T.Vector3(R(-1,1),R(-.5,.7),R(-1,1)).multiplyScalar(gnarl)).normalize()
 const next=p.clone().addScaledVector(v,len/3);limb(p,next,r*(1-s*.13),r*(1-(s+1)*.13));p=next
 }
 if(!d){tips.push(p);return}
 const n=d===depth?4:R(0,1)<.6?3:2
 for(let i=0;i<n;i++){
 const a=i*2*PI/n+R(-.6,.6),w=v.clone().multiplyScalar(1-spread*.5).add(new T.Vector3(cos(a)*spread,R(.05,.35),sin(a)*spread)).normalize()
 grow(p,w,len*R(.6,.82),r*.58,d-1)
 }
 if(d<depth)tips.push(p)
 })(new T.Vector3(),new T.Vector3(0,1,0),seedLength,.17,depth)
 const geo=mergeGeometries(parts);parts.forEach(g=>g.dispose());return {geo,tips}
 }
 const card=new T.PlaneGeometry(1,1,2,2);card.translate(0,.42,0)
 const living=[skeleton(3,.85,.16,2.1),skeleton(3,1,.2,1.8)],dead=[skeleton(4,.95,.36,1.7),skeleton(4,1.1,.42,1.5),skeleton(3,.8,.4,2.2)]
 function broadleaf(x,z,s){
 const {geo,tips}=pick(living),turn=rand()*6
 put(geo,bark,x,0,z,s,s,s,0,turn)
 tips.forEach((p,i)=>{
 const a=turn,px=x+s*(p.x*cos(a)+p.z*sin(a)),pz=z+s*(p.z*cos(a)-p.x*sin(a))
 for(let k=0;k<2;k++){const L=R(1.1,1.7)*s;put(card,spray,px+R(-.2,.2),p.y*s-.25*L,pz+R(-.2,.2),L,L,L,R(-.7,.7),i*2.1+k*1.6,R(-.7,.7))}
 })
 }
 function deadTree(x,z,s){put(pick(dead).geo,deadBark,x,-.1,z,s,s*R(.9,1.15),s,0,rand()*6)}
 const cane=[0,1,2].map(i=>new T.TubeGeometry(new T.QuadraticBezierCurve3(new T.Vector3(),new T.Vector3(0,.62,.03),new T.Vector3(0,.95+.02*i,.2+.09*i)),9,.0065,5))
 function bambooClump(x,z,h){
 for(let i=0;i<9;i++){
 const a=i*2.4+rand(),d=R(.1,.6),H=h*R(.75,1.05),px=x+sin(a)*d,pz=z+cos(a)*d
 put(cane[i%3],culm,px,0,pz,H,H,H,0,a)
 for(let j=0;j<4;j++){
 const k=.5+j*.15,out=H*(.2+.09*(i%3))*k*k,L=R(1.1,1.8)
 put(card,bambooLeaf,px+sin(a)*out,H*k*.97-.4,pz+cos(a)*out,L,L,L,R(.1,.9),a+R(-1.2,1.2),R(-.5,.5))
 }
 }
 }
 function banyan(x,z){
 const old=skeleton(3,1.25,.24,2.3)
 put(old.geo,bark,x,0,z,2.1,1.5,2.1)
 for(let i=0;i<9;i++){const a=i*.7;put(trunk,bark,x+sin(a)*.62,-.12,z+cos(a)*.62,.16,R(1.1,2.1),.2,-.4*cos(a),0,.4*sin(a))}
 old.tips.forEach((p,i)=>{
 const px=x+p.x*2.1,py=p.y*1.5,pz=z+p.z*2.1
 for(let k=0;k<3;k++){const L=R(1.6,2.5);put(card,spray,px+R(-.5,.5),py-.4*L,pz+R(-.5,.5),L,L,L,R(-.8,.8),i*2.1+k*1.3,R(-.8,.8))}
 // aerial roots, stopping above head height
 if(i%2===0&&py>2.8)for(let k=0;k<3;k++){const l=min(py-2.15,R(.7,2.2));put(trunk,bark,px+R(-.4,.4),py-l,pz+R(-.4,.4),.012,l,.012)}
 })
 }
 // ---- planting
 const free=(x,z,r=0)=>!homes.some(([a,b])=>abs(x-a)<5.35+r&&abs(z-b)<5.3+r)
 const lane=new T.Vector2(moonDirection.x,moonDirection.z).normalize()
 const underMoon=(x,z)=>{const dx=x,dz=z-8,l=Math.hypot(dx,dz);return (dx*lane.x+dz*lane.y)/l>.975}
 const tuft=mergeGeometries([0,1,2].map(i=>{const g=new T.PlaneGeometry(1,1,1,3);g.translate(0,.5,0);g.rotateY(i*PI/3);return g}))
 for(let i=0,n=tuft.attributes.normal;i<n.count;i++)n.setXYZ(i,0,1,0)
 if(atHome){
 for(const [x,z,kind] of [[-7,-3,'b'],[7,-5,'a'],[8,3,'b'],[-9,2,'a'],[12,12,'big'],[-18,11,'b'],[5,14,'t'],[-13,-8,'t']]){
 const w=kind==='big'?1.5:.42;block(x,z,w,w)
 if(kind==='b')bananaClump(x,z,3);else if(kind==='a')areca(x,z,R(5.6,6.8));else if(kind==='big')banyan(x,z);else broadleaf(x,z,.95)
 }
 for(let i=0;i<1750;i++){
 const x=R(-23,23),z=R(-17,17);if(abs(x)<1.75||abs(z-7)<1.75||!free(x,z)||abs(abs(x)-15)<1.7&&z>3&&z<7)continue
 if(i%5===0)put(tuft,fern,x,-.045,z,1.1+.36*sin(i),.48+.18*cos(i*3),1.1,0,i*2.4)
 const s=R(.32,.78);put(tuft,grass,x,-.02,z,s*1.1,s*R(.65,1.15),s*1.1,0,rand()*6)
 }
 }else for(let i=0;i<520;i++){
 const x=R(-22,22),z=R(-17,17)
 if(area==='grave'?abs(x)<1.5:abs(x)<3.4||abs(z-4)<3)continue
 if(i%6===0)put(tuft,fern,x,-.055,z,1.25,.53+.22*sin(i*2),1.2,0,i*2.4)
 const s=R(.4,.95);put(tuft,grass,x,-.04,z,s,s*R(.9,1.5),s,0,rand()*6)
 }
 // beyond the wall
 for(let i=0;i<120;i++){
 const a=i*2.39996,far=1+rand()*.42,x=cos(a)*26*far,z=sin(a)*20*far
 if(abs(x)<24.6&&abs(z)<18.8)continue
 const low=z<0&&underMoon(x,z)
 if(area==='grave'){deadTree(x,z,low?.6:R(.9,1.6));if(i%3===0)bambooClump(x+1.5,z,low?3:R(5,7));continue}
 const k=low?0:i%5
 if(k===0)bananaClump(x,z,2,low?.8:1.15);else if(k===1)areca(x,z,R(6,9.5));else if(k===2||k===3)bambooClump(x,z,R(5.5,8.5));else if(area==='river')deadTree(x,z,1.3);else broadleaf(x,z,R(1.1,1.6))
 }
 if(area==='grave')for(const [x,z] of [[-17,4.4],[-12.4,-7],[7.4,-7.2],[12.6,5.2],[-7.6,5.2]]){deadTree(x,z,1.15);block(x,z,.4,.4)}
 for(const [geo,byMat] of groups)for(const [mat,list] of byMat){
 const mesh=new T.InstancedMesh(geo,mat,list.length)
 list.forEach((m,i)=>mesh.setMatrixAt(i,m));scene.add(mesh)
 }
 return {update}
}
