import {createLan} from './lan'
import * as T from 'three'
import {dolls} from './story'

export const maze=['###################','#........#........#','#.####.#.#.#.####.#','#.#....#...#....#.#','#.#.####.#.####.#.#','#...#....#....#...#','###.#.##.#.##.#.###','#...#....#....#...#','#.#.####...####.#.#','#.#......#......#.#','#.####.#####.####.#','#........S........#','###################']
export const homes=[[0,-7,'NHÀ TỔ'],[-15,0,'NHÀ BẾP'],[15,0,'NHÀ MAY']]
export function village(canvas,area='home'){
 const atHome=area==='home'||area==='past'
 const scene=new T.Scene(), cam=new T.PerspectiveCamera(72,1,.04,110)
 const renderer=new T.WebGLRenderer({canvas,antialias:true})
 renderer.toneMapping=T.ACESFilmicToneMapping
 renderer.toneMappingExposure=1.12
 renderer.setPixelRatio(Math.min(devicePixelRatio,1.35))
 const sky=new T.Color(0x254457)
 scene.background=sky
 scene.fog=new T.FogExp2(0x213e4d,.036)
 const moon=new T.HemisphereLight(0x9cc9ee,0x554444,1.18)
 const sun=new T.DirectionalLight(0xb0d6fe,1.1)
 sun.position.set(-8,16,-12)
 scene.add(moon,sun,cam)
 const torch=new T.SpotLight(0xffedcb,28,19,.77,.78,1.24)
 cam.add(torch,torch.target)
 torch.position.set(.12,-.17,.36);torch.target.position.set(0,-.12,-2)
 const cube=new T.BoxGeometry(),ball=new T.SphereGeometry(1,14,12),rod=new T.CylinderGeometry(1,1,1,10)
 const resources=[],walls=[],doors=[],lamps=[],batches=new Map(),colors=new Map()
 const flat=color=>new T.MeshBasicMaterial({color})
 const material=m=>{
 if(typeof m!=='number')return m
 if(!colors.has(m))colors.set(m,new T.MeshLambertMaterial({color:m}))
 return colors.get(m)
 }
 const image=new Image()
 const tiles=Array.from({length:9},(_,i)=>{
 const el=document.createElement('canvas');el.width=el.height=512
 const ctx=el.getContext('2d');ctx.fillStyle='#776558';ctx.fillRect(0,0,512,512)
 const map=new T.CanvasTexture(el)
 map.colorSpace=T.SRGBColorSpace;map.anisotropy=4
 resources.push(map)
 image.addEventListener('load',()=>{
 const s=image.width/3
 ctx.drawImage(image,s*(i%3+.035),s*(Math.floor(i/3)+.035),s*.93,s*.93,0,0,512,512)
 map.needsUpdate=true
 })
 return new T.MeshPhongMaterial({map,shininess:12,specular:i===4||i===6?0x505050:0x111111})
 })
 image.src='./materials.webp'
 const [plaster,door,wood,grass,road,tile,floor,windowMat,altar]=tiles
 const dark=0x191819,stain=0x42231a,red=flat(0xff3920),gold=flat(0xffca71)
 function mesh(parent,geo,m,x,y,z,w,h,d){
 const obj=new T.Mesh(geo,material(m));parent.add(obj)
 obj.position.set(x,y,z);obj.scale.set(w,h,d);return obj
 }
 const temp=new T.Object3D()
 function box(m,x,y,z,w,h,d,rx=0,ry=0,rz=0,geo=cube){
 if(!batches.has(m))batches.set(m,new Map())
 const shapes=batches.get(m)
 if(!shapes.has(geo))shapes.set(geo,[])
 temp.position.set(x,y,z);temp.rotation.set(rx,ry,rz,"YXZ");temp.scale.set(w,h,d)
 temp.updateMatrix();shapes.get(geo).push(temp.matrix.clone())
 }
 function post(m,x,y,z,r,h){box(m,x,y,z,r,h,r,0,0,0,rod)}
 function block(x,z,w,d){const rect={x,z,w:w/2,d:d/2};walls.push(rect);return rect}
 function solid(m,x,z,w,h,d){box(m,x,h/2,z,w,h,d);block(x,z,w,d)}
 function sign(str,x,y,z,w,h,bg='#341513',fg='#ffd887'){
 const el=document.createElement('canvas');el.width=512;el.height=160
 const c=el.getContext('2d')
 c.fillStyle=bg;c.fillRect(0,0,512,160);c.strokeStyle=fg;c.lineWidth=4;c.strokeRect(8,8,496,144)
 c.font='bold 78px serif';c.fillStyle=fg;c.textBaseline='middle';c.textAlign='center';c.fillText(str,256,87,462)
 const map=new T.CanvasTexture(el);map.colorSpace=T.SRGBColorSpace;resources.push(map)
 const m=new T.MeshBasicMaterial({map})
 return mesh(scene,cube,m,x,y,z,w,h,.045)
 }
 function lamp(x,z,y=2.56){
 post(dark,x,y+.44,z,.018,.6)
 box(red,x,y,z,.23,.28,.23,0,0,0,ball)
 for(let j=-2;j<=2;j++)post(0x962411,x,y+j*.103,z,Math.sqrt(1-j*j*.13)*.235,.019)
 post(gold,x,y-.38,z,.025,.23)
 lamps.push(new T.Vector3(x,y,z))
 }
 const glowCanvas=document.createElement('canvas');glowCanvas.width=glowCanvas.height=128
 const g=glowCanvas.getContext('2d'),fade=g.createRadialGradient(64,64,0,64,64,64)
 fade.addColorStop(0,'#ff9944');fade.addColorStop(.21,'#ff2d0166');fade.addColorStop(1,'#ff100000')
 g.fillStyle=fade;g.fillRect(0,0,128,128)
 const glow=new T.CanvasTexture(glowCanvas);resources.push(glow)
 const lights=Array.from({length:4},()=>{
 const l=new T.PointLight(0xff4116,9,5)
 const sprite=new T.Sprite(new T.SpriteMaterial({map:glow,blending:T.AdditiveBlending,depthWrite:false}))
 sprite.scale.setScalar(2.6);l.add(sprite);scene.add(l);return l
 })
 for(let i=-8;i<=8;i++)for(let j=-7;j<=7;j++){
 box(grass,i*4,-.075,j*4,4,.15,4)
 }
 const pages=[],bulbs=[],flames=[]
 const loader=new T.TextureLoader()
 function texture(name){
 const tex=loader.load('./'+name+(name.includes('.')?'':'.webp'))
 tex.colorSpace=T.SRGBColorSpace;tex.anisotropy=4
 resources.push(tex)
 return tex
 }
 const brass=new T.MeshPhongMaterial({color:0x7a4932,specular:0x85613d,shininess:26})
 const bronze=new T.MeshPhongMaterial({color:0x483224,specular:0xba8950,shininess:18})
 let incense,switchLight,dial
 const water=mesh(scene,cube,new T.MeshPhongMaterial({color:0x14303b,transparent:true,opacity:.71,shininess:60,specular:0x9aa5b2}),0,0,0,68,.05,54)
 water.visible=area!=='home'
 if(atHome){
 for(let j=-2;j<=9;j++)box(road,0,-.03,j*2,2.9,.09,2)
 for(let i=-9;i<=9;i++)box(road,i*2,-.02,7,2,.09,3)
 for(const x of [-15,15])box(road,x,-.03,4.5,3,.09,3)
 // Courtyard wall and village gate
 for(const side of [-1,1]){
 for(let i=-5;i<=5;i++)solid(plaster,side*24,i*3.5,.3,2.4,3.5)
 for(let i=-6;i<=6;i++)solid(plaster,i*3.7,side*18,3.7,2,.3)
 solid(plaster,side*2,16,.65,4,.62)
 lamp(side*1.55,15.52,3)
 }
 box(wood,0,3.67,16,5,.7,.7)
 sign('LỐI RA',0,3.65,15.59,2,.5).rotation.y=Math.PI
 for(const side of [-1,1])box(tile,0,4.24,16+side*.55,5.6,.2,1.4,side*.5)
 const panels=[0,1].map(i=>{
 const tex=texture('carving')
 tex.repeat.x=.5;tex.offset.x=i*.5
 return new T.MeshPhongMaterial({map:tex,bumpMap:tex,bumpScale:.014,shininess:12,specular:0x22160e})
 })
 const sealed=texture('stationery');sealed.repeat.y=.499;sealed.offset.y=.5
 const stationery=new T.MeshLambertMaterial({map:sealed,emissiveMap:sealed,emissive:0x39281b})
 solid(new T.MeshLambertMaterial({map:texture('carving')}),0,16,3.5,3.4,.15)

 for(const [x,z,title] of homes){
 for(let a=-2;a<=2;a++){
 solid(plaster,x+a*2,z-4,2,3.6,.22)
 for(let j=-2;j<=2;j++)box(floor,x+a*2,.006,z+j*1.6,2,.07,1.6)
 }
 for(const s of [-1,1]){
 for(let j=-1;j<=1;j++)solid(plaster,x+s*5,z+j*2.68,.24,3.6,2.68)
 solid(plaster,x+s*3,z+4,4,3.6,.22)
 box(wood,x+s*3.14,1.77,z+4.14,2.07,1.96,.13)
 box(windowMat,x+s*3.14,1.77,z+4.23,1.89,1.76,.09)
 box(wood,x+s*1.04,1.48,z+4.1,.17,3,.25)
 for(let a=-2;a<=2;a++)box(tile,x+a*2.22,4.34,z+s*2.55,2.23,.19,5.53,s*.37)
 for(let j=0;j<3;j++)box(wood,x,3.36,z+s*j*1.65,10.2,.24,.19)
 post(stain,x+s*4.58,1.6,z+4.87,.13,3.2);block(x+s*4.58,z+4.87,.25,.25)
 lamp(x+s*1.51,z+4.66)
 }
 box(wood,x,3.48,z,10,.12,8)
 box(tile,x,5.4,z,11.5,.24,.24)
 box(stain,x,3.19,z+4.08,10.6,.42,.49)
 box(plaster,x,3.05,z+4,2,1.1,.22)
 sign(title,x,2.99,z+4.39,2.46,.59)
 // Two bookmatched leaves swing into the room around the outer stiles.
 const hinges=[]
 for(const side of [-1,1]){
 const pivot=new T.Group()
 pivot.position.set(x+side*.95,0,z+3.99)
 scene.add(pivot);hinges.push(pivot)
 mesh(pivot,cube,wood,-side*.473,1.32,0,.944,2.53,.086)
 for(const face of [-1,1]){
 const panel=panels[side*face===-1?0:1]
 const front=mesh(pivot,new T.PlaneGeometry(),panel,-side*.473,1.32,face*.044,.944,2.53,1)
 if(face===-1)front.rotation.y=Math.PI
 const pull=new T.Group()
 pull.position.set(-side*.848,1.28,face*.046)
 if(face===-1)pull.rotation.y=Math.PI
 pivot.add(pull)
 mesh(pull,ball,bronze,0,0,0,.074,.102,.014)
 mesh(pull,ball,brass,0,0,.009,.057,.079,.014)
 mesh(pull,ball,bronze,0,.009,.033,.028,.023,.027)
 mesh(pull,new T.TorusGeometry(.061,.008,8,28),brass,0,-.046,.044,1,1.1,1)
 }
 for(const h of [.35,1.27,2.32])mesh(pivot,rod,bronze,0,h,0,.026,.18,.026)
 }
 box(wood,x,.053,z+4,2.08,.064,.29)
 box(wood,x,2.65,z+4.06,2.35,.17,.32)
 doors.push({x,z:z+4,hinges,rect:block(x,z+4,2,.12),open:false,phase:0})
 // Bedroom screen, wardrobe and bed
 solid(wood,x+2.1,z-2.38,.13,3.4,3.2)
 solid(wood,x+2.1,z+3.33,.13,3.4,1.3)
 solid(wood,x-4.05,z-3.22,1.55,2.36,1.02)
 box(door,x-4.05,1.22,z-2.69,1.47,2.17,.048)
 box(wood,x-4.05,2.38,z-3.22,1.66,.085,1.1)
 box(wood,x-4.05,.1,z-3.22,1.61,.16,1.09)
 solid(wood,x+3.7,z-2.45,1.97,.52,2.68)
 box(0x8c8373,x+3.7,.56,z-2.45,1.97,.16,2.68)
 box(0x553132,x+3.7,.665,z-1.91,1.99,.09,1.52)
 box(0xb2a58d,x+3.7,.74,z-3.34,1.3,.2,.52)
 const tx=x-3.93,tz=z+1.6
 block(tx,tz,1.62,1.06)
 box(wood,tx,.822,tz,1.62,.096,1.06)
 box(wood,tx,.69,tz,1.5,.19,.95)
 for(const a of [-1,1])for(const b of [-1,1]){
 post(stain,tx+a*.68,.35,tz+b*.414,.065,.7)
 post(brass,tx+a*.68,.19,tz+b*.414,.072,.034)
 }
 const page=new T.Group()
 page.position.set(tx,.88,tz);page.rotation.y=x===0?-1.28:.28
 scene.add(page);pages.push(page)
 mesh(page,cube,0xc9a478,0,0,0,.545,.016,.406)
 mesh(page,new T.PlaneGeometry(),stationery,0,.009,0,.545,.406,1).rotation.x=-Math.PI/2
 mesh(page,cube,0x442019,0,-.009,0,.574,.001,.435)
 mesh(scene,rod,bronze,tx-.56,.952,tz-.27,.081,.165,.081)
 mesh(scene,rod,brass,tx-.56,1.046,tz-.27,.056,.028,.056)
 mesh(scene,rod,0x241e1b,tx+.27,.888,tz+.22,.014,.42,.014).rotation.set(1.57,.15,.7)
 const bulb=new T.PointLight(0xffad65,10,7)
 bulb.position.set(x,2.56,z+.5);scene.add(bulb);bulbs.push(bulb)
 post(dark,x,3,z+.5,.025,.8)
 box(gold,x,2.56,z+.5,.09,.14,.09,0,0,0,ball)
 }
 // Offerings
 const shrineMap=texture('shrine')
 const carving=new T.MeshPhongMaterial({map:shrineMap,bumpMap:shrineMap,bumpScale:.01,shininess:15})
 solid(wood,0,-10.31,2.8,2.86,.98)
 box(carving,0,1.897,-9.798,2.8,1.93,.052)
 solid(wood,0,-9.41,2.8,.92,.84)
 box(wood,0,.87,-9.41,2.92,.11,.95)
 box(brass,0,.793,-9.41,2.86,.027,.92)
 const frameMap=texture('sisters')
 box(wood,0,1.879,-9.74,1.133,.878,.093)
 box(brass,0,1.879,-9.685,1.073,.819,.023)
 box(new T.MeshLambertMaterial({map:frameMap,color:0xbeb4a3}),0,1.879,-9.666,1.027,.775,.018)
 const ceramic=new T.MeshPhongMaterial({color:0xaba299,map:texture('pottery'),specular:0x352e23,shininess:23})
 function lathe(shape,x,y,z,mat){
 const geometry=new T.LatheGeometry(shape.map(([r,h])=>new T.Vector2(r,h)),48)
 mesh(scene,geometry,mat,x,y,z,1,1,1)
 }
 lathe([[.11,0],[.17,.014],[.175,.04],[.201,.078],[.208,.119],[.202,.169],[.182,.207],[.192,.22],[.195,.23],[.191,.239],[.18,.239],[.177,.212]],0,.924,-9.4,ceramic)
 post(0x78695c,0,1.15,-9.4,.179,.015)
 for(const side of [-1,1]){
 lathe([[.09,0],[.085,.045],[.12,.124],[.126,.194],[.106,.245],[.047,.322],[.046,.408],[.069,.448]],side*.754,.929,-9.61,ceramic)
 lathe([[.149,0],[.137,.029],[.09,.05],[.037,.063],[.029,.128],[.07,.162],[.061,.173],[.107,.203],[.114,.226]],side*1.16,.926,-9.39,brass)
 }
 incense=new T.Group();scene.add(incense)
 for(let i=-1;i<=1;i++){
 const stick=new T.Group();scene.add(stick);stick.position.set(.038*i,1.13,-9.4)
 stick.rotation.z=-i*.091
 mesh(stick,rod,0xc82519,0,.049,0,.004,.098,.004)
 mesh(stick,rod,0x854725,0,.24,0,.0055,.3,.0055)
 mesh(incense,ball,red,.073*i,1.52,-9.4,.006,.008,.006)
 }
 for(const s of [-1,1]){
 post(0x8d1911,s*1.16,1.289,-9.39,.033,.28)
 post(dark,s*1.16,1.443,-9.39,.004,.031)
 const flame=mesh(scene,ball,gold,s*1.16,1.483,-9.39,.014,.044,.014)
  const light=new T.PointLight(0xff883d,.6,1.74)
 light.position.copy(flame.position);light.position.y+=.055;scene.add(light)
 flames.push({flame,light})
 }
 solid(wood,3.65,-4.5,1.58,.65,.86)
 box(0xad8148,3.65,.55,-4.04,.26,.3,.05)
 // Kitchen and old sewing room
 solid(wood,-15,-3.38,3,.9,1)
 for(const i of [-1,0,1]){
 post(dark,-15+i,1.07,-3.4,.32,.36)
 post(0x626262,-15+i,1.27,-3.4,.36,.05)
 }
 box(0x274138,-15,1.84,-3.77,.95,1.1,.21)
 switchLight=mesh(scene,ball,red,-15,2.19,-3.63,.075,.075,.06)
 box(dark,-15,1.77,-3.56,.23,.37,.22,.42)
 solid(wood,15,-3.26,3,.86,1.13)
 box(0x6a381c,15,1.25,-3.1,1.28,.78,.6)
 box(dark,14.81,1.25,-2.78,.77,.62,.04)
 for(let i=-3;i<=3;i++)box(0x92775c,14.81,1.25+i*.08,-2.75,.73,.017,.02)
 post(0xb09159,15.39,1.23,-2.74,.09,.2)
 dial=mesh(scene,cube,gold,15.38,1.46,-2.78,.35,.1,.04)
 for(let i=-2;i<=2;i++)post([0x653f43,0x846a51,0x35483c,0x60505b,0x525357][i+2],10.72+i*.23,1,0,.19,2+i*.16)
 // Old stone well with rope and bucket
 block(-7,10,2.23,2.23)
 for(let i=0;i<18;i++){
 const a=i*Math.PI/9
 box(road,-7+Math.sin(a),.5,10+Math.cos(a),.37,1,.28,0,a)
 }
 post(0x071419,-7,.66,10,.93,.03)
 for(const s of [-1,1]){post(stain,-7+s,1.5,10,.088,3);box(tile,-7,3.02,10+s*.49,3,.14,1.26,s*.52)}
 box(wood,-7,2.52,10,2.4,.15,.15)
 post(0xbba683,-7,1.8,10,.018,1.56)
 post(wood,-7,1,10,.28,.45)
 lamp(-6,10.25,2.14)

 }else if(area==='well'){
 // The house at the bottom of the well: looping corridors, 2.2 m per cell
 maze.forEach((row,r)=>[...row].forEach((c,k)=>{
 const x=(k-9)*2.2,z=(r-6)*2.2
 if(c==='#'){solid((k*7+r*3)%4?plaster:road,x,z,2.2,3.4,2.2);return}
 box(floor,x,-.02,z,2.2,.07,2.2);box(wood,x,3.44,z,2.2,.1,2.2)
 const n=(k*31+r*17)%23
 for(let i=0;i<n%5;i++)post(0x8c0f0c,x+Math.sin(i*9+n)*.85,2.6,z+Math.cos(i*5+n)*.85,.004,1.7)
 if(n===4||n===13)lamp(x,z,2.75)
 }))
 lamp(-7.2,6.6,2.6);lamp(0,10.4,2.6)
 const at=([k,r])=>[(k-9)*2.2,(r-6)*2.2]
 {const [x,z]=at([1,1]);box(wood,x,.42,z-.45,1.1,.09,.6);for(let i=-4;i<=4;i++)for(const s of [-1,1])post(0x7a5c38,x+i*.13,.66,z-.45+s*.29,.016,.5);box(0x9d8c6c,x,.56,z-.45,.75,.2,.36)}
 {const [x,z]=at([17,1]);box(wood,x,1.35,z-1.02,1.2,1.9,.08);box(new T.MeshBasicMaterial({map:texture('lan'),color:0x3b454c}),x,1.35,z-.97,1.02,1.7,.02)}
 {const [x,z]=at([13,9]);for(const s of [-1,1])box(0x6d5a58,x+s*.13,.13,z-.2,.1,.05,.28,0,s*.3)}
 {const [x,z]=at([9,3]);for(const s of [-1,1])post(stain,x+s*.9,1.3,z-.7,.06,2.6);box(wood,x,2.5,z-.7,2,.1,.1);box(wood,x,.7,z-.7,2,.1,.1);for(let i=-20;i<=20;i++)post(0x9c100d,x+i*.04,1.6,z-.7,.003,1.8)}
 {const [x,z]=at([9,8]);box(altar,x,1.35,z-1.08,1.5,2.3,.09)}
 }else{
 // Flooded memories
 const grave=area==='grave'
 for(const side of [-1,1]){
 block(side*20,0,1,40);block(0,side*16,42,1)
 }
 function shrine(x,z,name){
 solid(plaster,x,z,2.4,2.2,1.4)
 box(altar,x,1.5,z+.72,1.58,1.24,.08)
 sign(name,x,2.38,z+.75,2.38,.44)
 for(const s of [-1,1]){
 box(tile,x,2.76,z+s*.63,3.6,.19,1.6,s*.54)
 lamp(x+s*1.34,z+.77,2.03)
 }
 }
 function tomb(x,z,name){
 solid(road,x,z,1.52,.44,2.38)
 solid(plaster,x,z-.8,1.07,1.4,.36)
 box(dark,x,1.48,z-.8,1.25,.14,.5)
 if(name){
 sign(name,x,1.04,z-.59,1,.35,'#292927')
 lamp(x+.7,z,1.48)
 }
 }
 if(grave){
 for(const x of [-15,-10,-5,5,10,15])for(const z of [-10,-4,2,8]){
 const name=x===-15&&z===2?'HẠNH':x===10&&z===-4?'LỢI':x===-5&&z===-10?'SEN':''
 tomb(x,z,name)
 }
 tomb(0,5,'XÓM BÃI')
 shrine(3,-12,'MIẾU ÂM')
 for(let i=-6;i<=6;i++)box(road,0,.07,i*2,2,.1,2)
 }else{
 // Water around a cross-shaped jetty
 for(const s of [-1,1]){
 block(12*s,-7.75,19,19.5)
 block(12*s,11.75,19,11.5)
 }
 for(let i=-14;i<=14;i++){
 box(wood,0,.08,i,5,.14,.97)
 if(Math.abs(i)>2)box(wood,i,.08,4,.97,.14,4)
 }
 block(0,-15,5,.64);block(0,15,5,.64)
 for(const side of [-1,1]){
 block(side*15,4,1,4)
 for(let j=-12;j<=12;j+=4){
 post(wood,side*2.3,.76,j,.154,1.7)
 if(j%8===0)lamp(side*2.3,j,1.65)
 }
 for(let k=4;k<15;k+=3)post(wood,side*k,.61,5.78,.135,1.6)
 const x=side*13
 solid(wood,x,3.43,.8,1.46,.74)
 lamp(x,3.43,1.9)
 sign(side<0?'NGUỒN':'BẾN',x,1.24,3.86,1.39,.41)
 }
 sign('BẾN ĐÒ',0,1.56,7,2,.58)
 post(wood,0,.7,7,.09,1.4);block(0,7,.18,.18)
 shrine(-1,-6,'CHUÔNG')
 box(wood,0,.19,-14,3,.16,5)
 for(const s of [-1,1])box(wood,1.4*s,.53,-14,.16,.7,5,0,0,-s*.28)
 box(wood,0,1.94,-14,3,.16,2)
 for(const s of [-1,1])post(stain,1.27*s,1,-13,.08,2)
 lamp(.98,-12.7,1.6)
 }
 for(let i=0;i<44;i++){
 const a=i*.94,x=Math.cos(a)*23,z=Math.sin(a)*18
 post(dark,x,4,z,.23,8)
 for(let k=-1;k<=1;k+=2)box(dark,x+k,5+i%3,z,.16,4,.16,0,i,k*.6)
 }
 }
 let seed=123
 const rand=()=>((seed=seed*16807%2147483647)/2147483647)
 const leaf=new T.PlaneGeometry(1,1,4,12),verts=leaf.attributes.position
 for(let i=0;i<verts.count;i++){
 const y=verts.getY(i)
 verts.setXYZ(i,verts.getX(i)*Math.sqrt(Math.max(0,1-y*y*4))*(.8+rand()*.3),y,-y*y*.85)
 }
 leaf.computeVertexNormals()
 const leaves=[0x173d28,0x304831,0x375934].map(color=>new T.MeshLambertMaterial({color,side:T.DoubleSide}))
 if(area!=='well')for(let i=0;i<155;i++){
 const x=rand()*58-29,z=rand()*45-24
 if(Math.abs(x)<24&&z>-18&&z<18)continue
 const h=4+rand()*7
 post(0x242825,x,h/2,z,.14,h)
 for(let j=0;j<7;j++)box(leaves[j%3],x,h-.9+j*.24,z,1.5,6,3,-.9,j*2.4,0,leaf)
 }
 if(atHome){
 for(const [x,z] of [[-7,-3],[7,-5],[8,3],[-9,2],[12,12],[-18,11],[5,14],[-13,-8]]){
 post(0x453425,x,1.75,z,.21,3.5);block(x,z,.4,.4)
 for(let j=0;j<13;j++){
 const a=j*2.4
 box(leaves[j%3],x+Math.sin(a),3.5+rand(),z+Math.cos(a),.72,3.5,2,1.23+rand()*.75,a,0,leaf)
 }
 }
 for(let i=0;i<2400;i++){
 const x=rand()*46-23,z=rand()*34-17
 if(Math.abs(x)<1.8||Math.abs(z-7)<1.7||homes.some(([a,b])=>Math.abs(x-a)<5.35&&Math.abs(z-b)<5.3))continue
 box(leaves[i%3],x,.15,z,.12,.26+rand()*.46,.19,.5,rand()*6,.4,leaf)
 }
 for(let i=0;i<4;i++){
 const x=i*13-19.5
 post(dark,x,3.3,5.5,.105,6.6);block(x,5.5,.22,.22)
 box(wood,x,6.22,5.5,.15,.15,2)
 if(i===3)break
 for(let k=0;k<4;k++){
 const z=4.8+k*.42
 const path=new T.CatmullRomCurve3([new T.Vector3(x,6.28,z),new T.Vector3(x+6,5.1+k*.23,z),new T.Vector3(x+13,6.28,z)])
 scene.add(new T.Mesh(new T.TubeGeometry(path,12,.025,4),material(dark)))
 }
 }
 }
 for(const [m,shapes] of batches)for(const [geo,matrices] of shapes){
 const inst=new T.InstancedMesh(geo,material(m),matrices.length)
 matrices.forEach((matrix,i)=>inst.setMatrixAt(i,matrix));scene.add(inst)
 }
 // Straw dolls
 const straw=dolls.map(([realm,x,z])=>{
 const g=new T.Group();g.visible=realm===area;scene.add(g);g.position.set(x,.1,z);g.scale.setScalar(1.35)
 mesh(g,ball,0xa88848,0,.36,0,.062,.07,.06);mesh(g,rod,0x9a7a3c,0,.19,0,.05,.24,.05)
 mesh(g,rod,0x9a7a3c,0,.25,0,.02,.3,.02).rotation.z=1.57
 for(const s of [-1,1])mesh(g,rod,0x86682f,s*.035,.04,0,.02,.13,.02)
 mesh(g,rod,red,0,.25,0,.053,.012,.053)
 const l=new T.PointLight(0xffa050,g.visible?.5:0,1.6);l.position.y=.5;if(g.visible)g.add(l)
 return g
 })
 const disc=mesh(scene,ball,flat(0xbbe3e9),14,19,-46,2.33,2.33,2.33)
 disc.material.fog=false
 const drops=new Float32Array(1500*6)
 for(let i=0;i<drops.length;i+=6){
 const x=rand()*48-24,y=rand()*20,z=rand()*36-18
 if(atHome&&homes.some(([u,v])=>Math.abs(u-x)<5.4&&Math.abs(v-z)<5))continue
 drops.set([x,y,z,x-.035,y+.42,z],i)
 }
 if(area==='well')drops.fill(-50)
 const rainGeo=new T.BufferGeometry()
 rainGeo.setAttribute('position',new T.BufferAttribute(drops,3))
 scene.add(new T.LineSegments(rainGeo,new T.LineBasicMaterial({color:0xa9c2d0,transparent:true,opacity:.29})))
 const lan=createLan(texture),spirit=lan.root
 scene.add(spirit)
 // In the village the ferryman hunts wearing Lan's shape.
 // At the graves and on the river he shows his own.
 const man=new T.Group(),coat=0x18232a
 scene.add(man)
 const limbs=[]
 mesh(man,new T.CylinderGeometry(.24,.21,.84,12),coat,0,1.21,0,1,1,.69)
 mesh(man,ball,coat,0,1.51,0,.335,.16,.18)
 mesh(man,ball,0x171412,0,1.79,0,.158,.22,.17)
 mesh(man,new T.ConeGeometry(.49,.33,30),0x9a8051,0,2.036,.05,1,1,1).rotation.x=.24
 for(const side of [-1,1]){
 const leg=new T.Group(),arm=new T.Group()
 leg.position.set(side*.122,.92,0);arm.position.set(side*.3,1.48,0)
 man.add(leg,arm);limbs.push({leg,arm,side})
 mesh(leg,rod,0x111718,0,-.412,0,.112,.84,.115)
 mesh(leg,ball,0x28211f,0,-.845,.063,.088,.074,.173)
 mesh(arm,rod,coat,0,-.23,0,.091,.475,.095)
 mesh(arm,rod,coat,0,-.568,.076,.08,.33,.083).rotation.x=-.49
 mesh(arm,ball,0x504033,0,-.724,.169,.061,.117,.079)
 mesh(man,ball,gold,.063*side,1.807,.154,.018,.009,.014)
 if(side===1){
 mesh(arm,rod,wood,0,-.42,.215,.032,2.06,.032).rotation.x=.38
 mesh(arm,cube,wood,0,-1.34,-.145,.18,.66,.05).rotation.x=.38
 }
 }
 // soft contact shadow so the figure stands on the floor
 const pool=document.createElement('canvas');pool.width=pool.height=64
 const ink=pool.getContext('2d'),soft=ink.createRadialGradient(32,32,2,32,32,32)
 soft.addColorStop(0,'#000e');soft.addColorStop(1,'#0000');ink.fillStyle=soft;ink.fillRect(0,0,64,64)
 const poolMap=new T.CanvasTexture(pool);resources.push(poolMap)
 const shadow=new T.Mesh(new T.PlaneGeometry(1.5,1.1),new T.MeshBasicMaterial({map:poolMap,transparent:true,depthWrite:false}))
 shadow.rotation.x=-Math.PI/2;scene.add(shadow)
 const aura=new T.PointLight(0xff1122,5,3);scene.add(aura);aura.position.y=1

 const marker=mesh(scene,new T.OctahedronGeometry(.038),gold,0,1,0,1,1.35,1)
 return {walls,doors,pages,straw,
 render(p,yaw,pitch,ghost,state,t,bob,target){
 const w=canvas.clientWidth,h=canvas.clientHeight
 if(!w||!h)return
 if(cam.aspect!==w/h||canvas.width!==Math.floor(w*renderer.getPixelRatio())){
 renderer.setSize(w,h,false);cam.aspect=w/h;cam.fov=w<h?87:72;cam.updateProjectionMatrix()
 }
 cam.position.set(p.x,1.57+Math.sin(bob)*.032-(state.low||0)*1.12,p.z)
 cam.rotation.set(pitch,-yaw,0,'YXZ')
 const inside=atHome&&homes.some(([x,z])=>Math.abs(p.x-x)<5&&Math.abs(p.z-z)<4)
 const flash=!matchMedia('(prefers-reduced-motion: reduce)').matches&&t%23>22.53&&!inside?Math.max(0,Math.sin(t*49))*2:0
 moon.intensity=(inside?.53:1.02)+flash
 sun.intensity=inside?.05:.8+flash
 sky.setHex(area==='well'?0x020304:area==='past'?0x24130f:state.rite?0x823529:0x254457).multiplyScalar(1+flash*3)
 torch.intensity=state.dark||state.blink?0:state.hide?2.2:state.vision?2.6:19*(ghost?(inside?.4:.76)+.2*Math.sin(t*5):1)
 for(const d of doors){
 const eased=d.phase*d.phase*(3-2*d.phase)
 d.hinges[0].rotation.y=eased*Math.PI/2
 d.hinges[1].rotation.y=-eased*Math.PI/2
 }
 for(const {flame,light} of flames){
 const v=Math.sin(t*12+flame.position.x)+.43*Math.sin(28*t)
 flame.scale.y=.045+.008*v;flame.rotation.z=.108*v;light.intensity=.5+v*.074
 }
 for(const b of bulbs)b.intensity=state.blink?0:state.vision?.7:state.power?16+Math.sin(t*42):1.8
 if(state.blink){moon.intensity=.04;sun.intensity=0}else if(state.vision){moon.intensity*=.5;sun.intensity*=.6}
 for(const l of lights)l.visible=!state.blink
 if(switchLight){switchLight.material=state.power?gold:red
 dial.visible=state.power;incense.visible=state.rite}
 water.position.y=.067+.018*Math.sin(t*1.7)
 if(area==='well'){scene.fog.color.setHex(0x030607);moon.intensity=.28;sun.intensity=0}else if(area==='past')scene.fog.color.setHex(0x1f1512)
 scene.fog.density=area==='well'?.15:area==='past'?.055:area==='grave'?.063:area==='river'?.05:.036
 marker.visible=!!target&&!state.hide&&Math.hypot(target.x-p.x,target.z-p.z)>2.15
 if(target)marker.position.set(target.x,target.y+.09*Math.sin(t*3),target.z)
 marker.rotation.y=t*2
 if(area==='well'){torch.intensity*=.42;for(const l of lights){l.intensity=1.5+.5*Math.sin(t*3.7+l.id);l.children[0].scale.setScalar(1.5)}}
 lamps.sort((a,b)=>a.distanceToSquared(cam.position)-b.distanceToSquared(cam.position))
 lights.forEach((l,i)=>{l.position.copy(lamps[i]);l.lookAt(cam.position);l.children[0].position.z=.32})
 spirit.visible=!!ghost&&(state.vision||state.watched||atHome||area==='well')
 man.visible=!!ghost&&!spirit.visible
 aura.intensity=man.visible?2.5:0
 shadow.visible=spirit.visible&&!state.hang
 if(ghost)shadow.position.set(ghost.x,.075,ghost.z)
 if(ghost){
 spirit.position.set(ghost.x,state.hang?3.19+state.drop*2.6:.018*Math.sin(t*4),ghost.z)
 if(state.vision){
 const lift=state.hang||state.low?1:Math.min(1,Math.max(0,(1.81-state.life)*3))
 lan.pose(t,lift,Math.min(1,Math.max(0,1.43-state.life)))
 }
 else if(spirit.visible){
 // The hunter moves in broken steps, like missing frames of a film.
 const range=Math.hypot(p.x-ghost.x,p.z-ghost.z),jerk=Math.floor(t*9)/9
 lan.pose(jerk,Math.min(1,Math.max(.12,1.5-range*.13)),Math.min(1,Math.max(0,1.5-range*.3)),Math.sin(jerk*5))
 }
 const near=Math.hypot(p.x-ghost.x,p.z-ghost.z)
 lan.uniforms.shade.value=state.vision?1:.78
 lan.uniforms.tint.value.setHex(inside||area==='well'?0xffe2c0:0xd2e6ff)
 lan.uniforms.level.value=(state.blink?0:state.vision?(area==='well'?1.45:1.15):state.hide?1.9:Math.max(state.watched?.5:.3,1.1-near*.09)*(.82+.18*Math.sin(t*5)))*(state.dark?.4:1)+flash*.4
 spirit.rotation.set(state.vision?(state.low||0)*.2:.07,Math.atan2(cam.position.x-ghost.x,cam.position.z-ghost.z),state.hang?Math.PI+.09*Math.sin(t*3.1):state.vision?0:.04*Math.sin(Math.floor(t*9)/9*5),'YXZ')
 
 man.position.set(ghost.x,.065+.033*Math.cos(t*14),ghost.z)
 man.rotation.set(.095,spirit.rotation.y,.032*Math.cos(t*7),'YXZ')
 for(const {leg,arm,side} of limbs){
 leg.rotation.x=.48*Math.sin(t*7)*side
 arm.rotation.x=side===1?-.4+.11*Math.cos(t*7):-.39*Math.sin(t*7)
 }
 aura.position.set(ghost.x,1.2,ghost.z)
 }
 for(let i=1;i<drops.length;i+=6){if(area==='well')break;drops[i]=(drops[i]+20-state.dt*10)%20;drops[i+3]=drops[i]+.42}
 rainGeo.attributes.position.needsUpdate=true
 renderer.render(scene,cam)
 },
 dispose(){
 scene.traverse(o=>{o.geometry?.dispose();o.material?.dispose();if(o.isInstancedMesh)o.dispose()})
 lan.dispose();resources.forEach(r=>r.dispose());renderer.dispose()
 }}
}
