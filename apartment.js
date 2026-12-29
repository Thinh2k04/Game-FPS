import {balcony} from './balcony'
import {offerings} from './offerings'
import * as T from 'three'
import {createLan} from './lan'
import {cue} from './audio'
import {prologue} from './blockStory'

// Floor 4. Coordinates are metres, the open balcony runs along +X.
export function apartment(canvas,sharedRenderer){
 const renderer=sharedRenderer??new T.WebGLRenderer({canvas,antialias:true})
 if(!sharedRenderer)renderer.setPixelRatio(Math.min(devicePixelRatio,1.3))
 if(!sharedRenderer)renderer.toneMapping=T.ACESFilmicToneMapping
 const scene=new T.Scene(),cam=new T.PerspectiveCamera(70,1,.045,82)
 scene.background=new T.Color(0x081921)
 scene.fog=new T.FogExp2(0x15282a,.058)
 const walls=[],assets=[],batches=new Map(),mats=new Map(),loader=new T.TextureLoader()
 const cube=new T.BoxGeometry(),round=new T.CylinderGeometry(1,1,1,14)
 const texture=file=>{
 const m=loader.load('./'+file);m.colorSpace=T.SRGBColorSpace;m.anisotropy=4;assets.push(m);return m
 }
 function image(file,x=0,y=0,w=1,h=1){
 const map=texture(file)
 map.offset.set(x,y);map.repeat.set(w,h)
 return new T.MeshPhongMaterial({map,specular:0x191817,shininess:19})
 }
 const plaster=image('tenement.png',.017,.509,.47,.475)
 const iron=image('tenement.png',.511,.511,.477,.47)
 const floor=image('tenement.png',.011,.012,.477,.478)
 for(const surface of [plaster,iron,floor]){surface.bumpMap=surface.map;surface.bumpScale=.008}
 floor.specular.setHex(0x555753)
 const lift=image('tenement.png',.51,.011,.479,.471)
 const wood=image('materials.webp',.68,.687,.30,.29)
 const tile=image('materials.webp',.015,.015,.30,.301)
 const metal=0x273030,cream=0xc2bca5,black=0x111719
 const flat=color=>new T.MeshBasicMaterial({color})
 const amber=flat(0xff9935),red=flat(0xff2411),cyan=flat(0xbffff4)
 const tmp=new T.Object3D()
 function box(m,x,y,z,w,h,d,rx=0,ry=0,rz=0,g=cube){
 if(typeof m==='number'){
 if(!mats.has(m))mats.set(m,new T.MeshLambertMaterial({color:m}))
 m=mats.get(m)
 }
 if(!batches.has(m))batches.set(m,new Map())
 const shapes=batches.get(m)
 if(!shapes.has(g))shapes.set(g,[])
 tmp.position.set(x,y,z);tmp.scale.set(w,h,d);tmp.rotation.set(rx,ry,rz,'YXZ')
 tmp.updateMatrix();shapes.get(g).push(tmp.matrix.clone())
 }
 function prop(m,x,y,z,w,h,d){
 const o=new T.Mesh(cube,m);o.position.set(x,y,z);o.scale.set(w,h,d);scene.add(o);return o
 }
 function block(x,z,w,d){const rec={x,z,w:w/2,d:d/2};walls.push(rec);return rec}
 function solid(m,x,z,w,h,d){box(m,x,h/2,z,w,h,d);return block(x,z,w,d)}
 function label(text,x,y,z,width,height,angle=0,bg='#14343e',fg='#f5e9ce'){
 const el=document.createElement('canvas');el.width=512;el.height=192
 const ctx=el.getContext('2d')
 ctx.fillStyle=bg;ctx.fillRect(0,0,512,192);ctx.fillStyle=fg
 ctx.lineWidth=6;ctx.strokeStyle=fg;ctx.strokeRect(9,9,494,174)
 ctx.textAlign='center';ctx.textBaseline='middle'
 ctx.font='bold 110px Arial';ctx.fillText(text,256,101,461)
 const map=new T.CanvasTexture(el);map.colorSpace=T.SRGBColorSpace;assets.push(map)
 const o=prop(new T.MeshBasicMaterial({map}),x,y,z,width,height,.021)
 o.rotation.y=angle;return o
 }
 const wallSign=(title,x,y,z,w,h,bg,fg)=>label(title,x,y,z,w,h,Math.PI/2,bg,fg)
 function light(c,x,y,z,level,r){
 const l=new T.PointLight(c,level,r);l.position.set(x,y,z);scene.add(l);return l
 }
 const house=new T.HemisphereLight(0xa7cfdf,0x443d34,.56)
 const torch=new T.SpotLight(0xffe6ba,9,13,.72,.82,1.42)
 scene.add(cam,house);cam.add(torch,torch.target);torch.position.set(.095,-.18,.36);torch.target.position.set(0,-.17,-2)
 // Cracked floor, beams, exposed pipework, drains and box railings.
 for(let i=-5;i<=5;i++){
 const z=i*2.62
 box(floor,0,-.052,z,4.18,.108,2.62)
 box(0x484b45,0,3.27,z,4.3,.18,2.62)
 box(0x555047,0,3.09,z,4.3,.2,.17)
 box(plaster,1.94,.38,z,.23,.76,2.62)
 for(let n=0;n<7;n++)box(metal,1.95,.94,z-1.15+n*.38,.032,.44,.032)
 if(i%2===0)box(plaster,1.94,1.6,z,.28,3.2,.29)
 for(let k=0;k<5;k++)box(metal,-1.78+k*.136,3.013,z,.032,.032,2.65)
 }
 block(1.94,0,.31,29)
 box(0x555250,1.95,1.17,0,.32,.113,29)
 for(let i=0;i<7;i++){
 const points=[]
 for(let k=0;k<=6;k++)points.push(new T.Vector3(-1.74+i*.064,2.89-.1*Math.sin(i+k*2),-14+k*4.7))
 scene.add(new T.Mesh(new T.TubeGeometry(new T.CatmullRomCurve3(points),75,.012,5),new T.MeshLambertMaterial({color:0x151414})))
 }
 // Block across the courtyard and scattered lit apartments
 for(let j=-3;j<4;j++)for(let i=-7;i<=7;i++){
 const y=1.6+j*3.4,z=i*3.62
 box(plaster,13,y,z,.3,3.4,3.62)
 box(Math.cos(i*41+j*7)>.53?amber:black,12.81,y,z,.08,1.42,1.7)
 for(let k=-2;k<=2;k++)box(metal,12.74,y,z+k*.316,.04,1.43,.043)
 box(0x3b4542,12.42,y-1.04,z,1.61,.16,3.62)
 }
 const gates=[]
 function gate(z,name,live){
 const gate=prop(iron,-1.97,1.214,z,.11,2.43,1.98)
 const rec=block(-1.97,z,.16,2)
 const number=wallSign(name,-1.83,2.69,z,.72,.31)
 if(live)gates.push({gate,rec,z,number,f:0})
 box(plaster,-2,2.82,z,.26,.78,2.02)
 for(const dir of [-1,1])box(metal,-1.9,1.24,z+dir, .21,2.48,.077)
 box(metal,-1.89,2.44,z,.23,.1,2.13)
 }
 gate(4,'402',true);gate(-5,'405',true);gate(8,'401');gate(-1.98,'403');gate(-10,'406')
 let bottom=-14.45
 for(const top of [-11,-6,-2.98,3,7,14.45]){
 const span=top-bottom
 if(span>0)solid(plaster,-2,top-span/2,.24,3.18,span)
 bottom=top+2
 }
 const hidden=wallSign('404',-1.854,2.69,-5,.72,.31,'#4a1613','#ffc793')
 hidden.visible=false
 // Lift and service phone
 solid(plaster,0,14.45,4.1,3.2,.25)
 box(lift,0,1.245,14.26,1.98,2.49,.13)
 box(metal,0,2.55,14.23,2.21,.13,.21)
 label('▲ 04',0,2.79,14.27,.7,.25,Math.PI,'#100f0d','#f25730')
 box(metal,1.25,1.43,14.18,.23,.64,.15)
 box(red,1.25,1.5,14.095,.084,.084,.025)
 wallSign('LIÊN LẠC',-1.81,2.01,10.4,.81,.25)
 box(cream,-1.74,1.48,10.4,.25,.72,.42)
 box(black,-1.57,1.5,10.53,.104,.49,.084)
 for(const y of [1.27,1.7])box(black,-1.52,y,10.53,.163,.14,.142)
 for(let i=0;i<9;i++)box(metal,-1.6,1.39+Math.floor(i/3)*.062,10.31+i%3*.06,.043,.046,.041)
 box(red,-1.591,1.75,10.358,.043,.038,.072)
 const wire=[]
 for(let i=0;i<=30;i++)wire.push(new T.Vector3(-1.51-.021*Math.sin(i*3),1.29-.62*Math.sin(i*Math.PI/30),10.53-i*.01))
 scene.add(new T.Mesh(new T.TubeGeometry(new T.CatmullRomCurve3(wire),62,.012,5),new T.MeshLambertMaterial({color:black})))
 // Landing at the boarded stairwell. Steps continue behind the fence.
 block(0,-14,4.3,.21)
 for(let j=0;j<14;j++)box(0x50534c,0,j*.174,-14-j*.31,4,.18,.32)
 for(let j=0;j<23;j++)box(metal,-1.97+.18*j,1.5,-14,.023,3,.03)
 box(metal,0,1.23,-14,4,.05,.05)
 label('CẦU THANG',0,2.28,-13.91,1.68,.4)
 label('CẤM LÊN',0,1.31,-13.9,1.25,.354,0,'#772619')
 solid(wood,-.55,-12.49,1.96,.89,.88)
 box(cream,-.55,.93,-12.33,.56,.081,.42,0,.2)
 box(0x773b31,-.56,.975,-12.34,.54,.021,.408,0,.2)
 label('TRỰC ĐÊM',-.55,.62,-12.03,1.18,.33)
 // Fuse box
 box(0x455453,-1.72,1.57,-.55,.32,1.01,.83)
 wallSign('ĐIỆN TẦNG 4',-1.53,1.88,-.55,.72,.221,'#a77721','#211810')
 for(let i=-1;i<=1;i++)box(black,-1.53,1.46,-.55+i*.189,.11,.245,.13)
 const circuit=prop(red,-1.534,1.16,-.54,.1,.06,.061)
 const lights=[],fixtures=[]
 for(let j=0;j<5;j++){
 const z=10.5-j*5.24
 box(metal,0,3.024,z,1.55,.114,.25)
 fixtures.push(prop(cyan,0,2.943,z,1.38,.063,.105))
 lights.push(light(j===3?0x98b9b1:0x73eed7,0,2.74,z,10,6.5))
 }
 for(const z of [4,-5]){
 const dir=z===4?1:-1
 for(let i=-1;i<=1;i++){
 for(let j=-1;j<=1;j++)box(tile,-5.8+i*2.53,-.05,z+j*2.75,2.53,.11,2.75)
 solid(plaster,-9.46,z+i*2.74,.18,3.2,2.74)
 for(const side of [-1,1])solid(plaster,-5.8+i*2.53,z+side*4.1,2.53,3.2,.2)
 }
 box(0x444843,-5.8,3.24,z,7.65,.16,8.23)
 box(wood,-7.77,1.7,z+dir*3.97,2.1,1.77,.09)
 box(black,-7.77,1.7,z+dir*3.9,1.94,1.54,.06)
 for(let n=-4;n<=4;n++)box(0x494d42,-7.77+n*.221,1.7,z+dir*3.84,.036,1.54,.045)
 solid(wood,-8.12,z+dir*2.78,2.26,.38,1.68)
 box(0x786b55,-8.12,.48,z+dir*2.78,2.24,.19,1.65)
 box(0x7b3632,-7.76,.608,z+dir*2.78,1.49,.099,1.63)
 box(cream,-8.91,.69,z+dir*2.78,.43,.2,.97)
 solid(wood,-8.85,z-dir*2.85,.8,2.24,1.82)
 box(image('materials.webp',.35,.68,.296,.298),-8.424,1.16,z-dir*2.85,.09,2.1,1.71)
 solid(wood,-8.93,z,.81,.84,2.11)
 solid(wood,-5.17,z-dir*2.41,1.44,.71,1.1)
 for(const i of [-1,0,1])box(cream,-5.17+i*.29,.76,z-dir*2.41,.125,.11,.125)
 light(0x7b9cb9,-7.77,2.51,z+dir*3.31,3,5)
 }
 solid(wood,-6.48,6.92,.55,.56,.56)
 box(0x8f2116,-6.48,.7,6.92,.51,.28,.412)
 box(black,-8.84,1.28,4,.65,.9,1.3)
 const television=new T.ShaderMaterial({
 uniforms:{film:{value:texture('lan.webp')},clock:{value:0},signal:{value:0}},
 vertexShader:'varying vec2 st;void main(){st=uv;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
 fragmentShader:`
 uniform sampler2D film;
 uniform float clock,signal;
 varying vec2 st;
 void main(){
  vec2 cell=floor(st*vec2(240.,176.));
  float grain=fract(sin(dot(cell,vec2(41.23,73.71))+floor(clock*18.))*43758.55);
  float band=exp(-abs(fract(st.y-clock*.25)-.5)*23.);
  float line=.86+.14*sin(st.y*575.);
  vec3 snow=vec3(.48,.61,.62)*(.16+.62*grain+.23*band);
  vec3 tape=texture2D(film,st+vec2(.012*band,0.)).rgb;
  float edge=1.-.93*dot(st-.5,st-.5);
  gl_FragColor=vec4(mix(snow,tape*1.32+snow*.14,signal)*edge*line,1.);
  #include <colorspace_fragment>
 }`
 })
 prop(television,-8.48,1.31,4,.05,.71,.97)
 box(image('shrine.webp'),-9.28,1.82,-5,.11,1.94,2.36)
 box(0x7c461c,-9.174,1.85,-5,.17,.884,1.118)
 box(image('sisters.webp'),-9.15,1.85,-5,.14,.81,1.04)
 for(const s of [-1,1]){
 box(0x8a160e,-8.72,1.08,-5+s*.76,.043,.48,.043,0,0,0,round)
 box(amber,-8.72,1.38,-5+s*.76,.017,.115,.017,0,0,0,new T.SphereGeometry(1,10,8))
 }
 const ritual=offerings(scene,assets,true)
 const candles=light(0xff6025,-8.15,1.68,-5,3.6,4.5)
 for(const z of [11.8,6,1.18,-3.57,-8.21]){
 box(0x545449,-1.76,1.6,z,.083,3.2,.083,0,0,0,round)
 for(const y of [.3,1.43,2.8])box(metal,-1.76,y,z,.107,.114,.107,0,0,0,round)
 }
 wallSign('KHU B · TẦNG 4',-1.82,2.22,5.62,1.01,.36)
 wallSign('GIỮ IM LẶNG',-1.84,1.78,-7.53,1.05,.32,'#792c1d')
 const updateBalcony=balcony({box,texture,light,block,wood,assets})
 const steps=[]
 for(let j=0;j<14;j++){
 const o=prop(new T.MeshBasicMaterial({color:0x130901,transparent:true,opacity:.66}),.11*(-1)**j,.016,1-j*.436,.107,.006,.239)
 o.rotation.y=.15*(-1)**j;steps.push(o)
 }
 // Corridor grime, numbered fuses, hanging clothes, and pools of tube light.
 const soot=document.createElement('canvas');soot.width=soot.height=128
 const ctx=soot.getContext('2d'),falloff=ctx.createRadialGradient(64,64,0,64,64,64)
 falloff.addColorStop(0,'white');falloff.addColorStop(.25,'#ffffff85');falloff.addColorStop(1,'#ffffff00')
 ctx.fillStyle=falloff;ctx.fillRect(0,0,128,128)
 const alpha=new T.CanvasTexture(soot);assets.push(alpha)
 const shadowMat=new T.MeshBasicMaterial({map:alpha,color:0x010507,depthWrite:false,transparent:true,opacity:.9})
 const smog=new T.SpriteMaterial({map:alpha,color:0x7effef,depthWrite:false,transparent:true,opacity:.25,blending:T.AdditiveBlending})
 const shade=(x,z,w,d,y=.014)=>{
 const m=new T.Mesh(new T.PlaneGeometry(w,d),shadowMat)
 m.position.set(x,y,z);m.rotation.x=-Math.PI/2;scene.add(m);return m
 }
 const silhouette=shade(0,0,1.34,.81)
 for(const j of fixtures){
 const halo=new T.Sprite(smog)
 halo.position.y=-2;halo.scale.set(2.24,20,1);j.add(halo)
 }
 for(const {x,z,w,d} of walls){
 if(w>.16&&d>.14)shade(x,z,2*w+1,2*d+1)
 }
 const sheets=image('brocade.png')
 for(const z of [4,-5]){
 const sign=z>0?1:-1
 const pillow=prop(sheets,-8.9,.693,z+sign*2.78,.452,.238,.866)
 pillow.rotation.y=.062
 box(sheets,-7.76,.625,z+sign*2.78,1.51,.102,1.64)
 for(let i=0;i<3;i++)box(wood,-7.18+i*.4,.266,z+sign*1.93,.128,.54,.106)
 // Faded Lunar New Year calendar with a single page left.
 label('1998',-4.33,2.09,z+sign*3.96,.636,.208,z>0?Math.PI:0,'#801711')
 label('13',-4.33,1.7,z+sign*3.96,.634,.55,z>0?Math.PI:0,'#c4b092','#6c170d')
 for(let k=0;k<5;k++){
 box(0x514536,-5.8,2.93,z-2.8+k*1.35,7.5,.076,.087)
 }
 box(black,-5.6,2.75,z-.17,.031,.86,.031)
 box(0x534531,-5.6,2.49,z-.17,.16,.103,.16,0,0,0,round)
 for(let k=0;k<3;k++){
 const a=2*Math.PI*k/3
 box(0x2c3330,-5.6+.42*Math.cos(a),2.5,z-.17+.42*Math.sin(a),.812,.026,.152,0,-a,.011)
 }
 // Paper offerings and the tea tin on the table.
 box(0x622922,-5.39,.827,z-sign*2.12,.082,.244,.082,0,0,0,round)
 box(0xad905c,-5.39,.955,z-sign*2.12,.085,.022,.085,0,0,0,round)
 for(let j=0;j<3;j++)box(0xb19972,-5.03,.735+j*.013,z-sign*2.74,.367,.014,.259,0,.14*j)
 }
 for(let j=0;j<4;j++){
 box(0x211916,-1.665,1.05+j*.06,10.57,.012,.018,.073)
 box(0x20201a,-1.608,1.71+j*.019,10.3,.014,.009,.137)
 }
 box(0x373534,-1.598,1.29,10.31,.022,.023,.177)
 const bowls=image('pottery.webp')
 for(const s of [-1,1]){
 box(bowls,-8.998,.956,-5+s*.573,.096,.23,.096,0,0,0,round)
 }
 for(let j=0;j<6;j++){
 const y=2.37+j*.046
 box(black,-1.74,y,-12,.06,.041,.24)
 }
 for(const [m,shapes] of batches)for(const [g,matrices] of shapes){
 const obj=new T.InstancedMesh(g,m,matrices.length)
 matrices.forEach((matrix,i)=>obj.setMatrixAt(i,matrix));scene.add(obj)
 }
 const girl=createLan(texture)
 scene.add(girl.root)
 const key=light(0x99bbdd,0,1.9,0,1,3.7)
 const reduced=matchMedia('(prefers-reduced-motion: reduce)').matches
 let last='',since=0,ring=1
 const index=key=>prologue.findIndex(r=>r[0]===key)
 return {walls,doors:[],straw:[],
 render(p,yaw,pitch,ghost,state,t,bob,target){
 const w=canvas.clientWidth,h=canvas.clientHeight
 if(!w||!h)return
 if(cam.aspect!==w/h||canvas.width!==Math.floor(w*renderer.getPixelRatio())){
 renderer.setSize(w,h,false);cam.aspect=w/h;cam.fov=w<h?89:72;cam.updateProjectionMatrix()
 }
 const task=state.site,rank=index(task)
 if(task!==last){last=task;since=t}
 const age=t-since,power=rank>index('box')
 if(t>ring&&rank===0){cue('ring');ring=t+6.2}
 cam.position.set(p.x,1.56+Math.sin(bob)*.029-(state.low||0)*1.1,p.z)
 cam.rotation.set(pitch,-yaw,0,'YXZ')
 hidden.visible=power;gates[1].number.visible=!power;circuit.material=power?cyan:red
 for(const [i,d] of gates.entries()){
 const opened=rank>index(i?'gate404':'gate402')
 d.f=Math.min(1,d.f+(opened?state.dt*1.36:0))
 const f=d.f*d.f*(3-2*d.f)
 d.gate.scale.z=1.98-f*1.77;d.gate.position.z=d.z+.885*f
 if(!d.rec.off&&f>=.99){d.rec.off=true;state.rebuild=true}
 }
 steps.forEach((o,j)=>o.visible=power&&(rank>6||j<age*4))
 const pulse=!state.film&&!reduced&&(t%12.2<.15||t%12.2>.26&&t%12.2<.36)
 const out=state.blink||state.dark
 const blink=!state.film&&!reduced&&rank===6&&age<2.8&&[0,.24,1.04,1.93,2.17,2.41].some(n=>age>n&&age<n+.13)
 fixtures.forEach((lamp,i)=>{
 const on=!out&&!blink&&(!pulse||i!==2)&&(power||i!==3)
 lamp.visible=on;lights[i].intensity=on?(power?11:7.4):.02
 })
 television.uniforms.clock.value=reduced?0:t
 television.uniforms.signal.value=rank>=4?1:0
 torch.intensity=out?0:state.film?state.beam:state.hide?1.5:state.vision?.57:8.6
 house.intensity=out?.04:.65
 let apparition=ghost
 if(!ghost&&rank===0&&p.z>6&&t>1.2&&t<6.4)apparition={x:.26,z:-2}
 if(!state.film&&!ghost&&rank===6&&age>.96&&age<2.43&&p.x> -1.95)apparition={x:-.72,z:-4.83}
 girl.root.visible=!!apparition&&!out
 silhouette.visible=girl.root.visible&&!state.hang
 updateBalcony(t,reduced)
 ritual(t,true)
 candles.intensity=state.vision?.18:out?.41:3.6+.19*Math.sin(t*13)
 key.intensity=0
 if(apparition&&girl.root.visible){
 const {x,z}=apparition
 silhouette.position.set(x,.017,z)
 const range=Math.hypot(x-p.x,z-p.z)
 const lunge=state.vision?Math.max(0,Math.min(1,1.47-state.life)):Math.max(0,1-range*.41)
 girl.root.position.set(x,state.hang?3.05+state.drop*1.4:0,z)
 girl.root.rotation.set(state.low*.22,Math.atan2(p.x-x,p.z-z),state.hang?Math.PI:0,'YXZ')
 girl.pose(t,Math.min(1,.38+lunge+.22*Math.sin(t*2)),lunge,ghost?Math.sin(4*t):0)
 girl.uniforms.tint.value.setHex(0xcde9e4)
 girl.uniforms.shade.value=.8
 girl.uniforms.level.value=(state.vision?1:Math.max(.42,.95-range*.06))*(power?1:.85)
 key.position.lerpVectors(girl.root.position,cam.position,.39);key.position.y=1.88
 key.intensity=state.vision?.49:1.11
 }
 renderer.render(scene,cam)
 },
 dispose(){
 scene.traverse(o=>{o.geometry?.dispose();o.material?.dispose();if(o.isInstancedMesh)o.dispose()})
 assets.forEach(a=>a.dispose());girl.dispose();if(!sharedRenderer)renderer.dispose()
 }}
}
