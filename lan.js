import * as T from 'three'
import {mergeGeometries} from 'three/addons/utils/BufferGeometryUtils.js'

const {sin,cos,exp,PI}=Math
const clamp=x=>Math.min(1,Math.max(0,x))
const smooth=x=>clamp(x)**2*(3-2*clamp(x))
const V=(...xyz)=>new T.Vector3(...xyz)
function joint(parent,x,y,z){
 const j=new T.Bone()
 parent.add(j);j.position.set(x,y,z)
 return j
}
function part(parent,geometry,material,x=0,y=0,z=0){
 const mesh=new T.Mesh(geometry,material)
 mesh.position.set(x,y,z);parent.add(mesh)
 return mesh
}
function oval(parent,m,x,y,z,w,h,d){
 const o=part(parent,new T.SphereGeometry(1,20,16),m,x,y,z)
 o.scale.set(w,h,d)
 return o
}
// Complete horizontal cross sections, interpolated between the artist's profiles.
function surface(rows,columns,point){
 const positions=[],uv=[],indices=[]
 for(let j=0;j<=rows;j++)for(let i=0;i<=columns;i++){
 const u=i/columns,v=j/rows
 const [x,y,z,s=u,t=v]=point(v,2*PI*(u-.5))
 positions.push(x,y,z);uv.push(s,t)
 if(i&&j){
 const b=j*(columns+1)+i
 indices.push(b-columns-2,b-columns-1,b,b-columns-2,b,b-1)
 }
 }
 const geo=new T.BufferGeometry()
 geo.setIndex(indices)
 geo.setAttribute('position',new T.Float32BufferAttribute(positions,3))
 geo.setAttribute('uv',new T.Float32BufferAttribute(uv,2))
 geo.computeVertexNormals()
 return geo
}
function widths(profile,h){
 const i=Math.min(profile.length-2,Math.max(0,profile.findIndex(p=>p[0]>=h)-1))
 const a=profile[i],b=profile[i+1]
 const mix=clamp((h-a[0])/(b[0]-a[0]))
 return [1,2,3].map(n=>(a[n]||0)*(1-mix)+(b[n]||0)*mix)
}
function headShape(){
 const profile=[[0,.003,.013,.05],[.011,.033,.037,.037],[.043,.061,.066,.01],[.081,.078,.091,-.004],[.12,.085,.099,-.006],[.156,.087,.099,-.007],[.192,.084,.095,-.007],[.221,.069,.083,-.01],[.24,.047,.055,-.009],[.253,.003,.004]]
 return surface(100,112,(v,a)=>{
 const y=.253*v,[w,d,offset]=widths(profile,y),x=w*sin(a)
 const bump=(cx,cy,rx,ry)=>exp(-(((Math.abs(x)-cx)/rx)**2+((y-cy)/ry)**2))
 const nose=.023*bump(0,.094,.013,.014)+.018*bump(0,.116,.009,.033)+.009*bump(.012,.091,.008,.007)
 const eye=.007*bump(.034,.141,.013,.007)-.009*bump(.034,.14,.021,.016)+.006*bump(.033,.16,.025,.011)
 const mouth=.006*bump(0,.063,.021,.006)+.005*bump(0,.043,.021,.006)-.011*bump(0,.052,.021,.006)
 const z=offset+d*cos(a)+smooth(cos(a)*2)*(nose+eye+mouth+.007*bump(.05,.104,.018,.02))
 return [x,y,z,clamp(.5+x/.182),clamp(y/.205)]
 })
}
function lock(points,r,segments=14){
 const g=new T.TubeGeometry(new T.CatmullRomCurve3(points),segments,r,5,false)
 const p=g.attributes.position
 for(let j=0;j<=segments;j++){
 const v=j/segments,c=g.parameters.path.getPointAt(v)
 for(let k=0;k<=5;k++){
 const i=j*6+k,s=.08+.92*(1-v**2)
 p.setXYZ(i,c.x+(p.getX(i)-c.x)*s,c.y+(p.getY(i)-c.y)*s,c.z+(p.getZ(i)-c.z)*s)
 }
 }
 return g
}
// The crown turns with the skull, while the tips trail down the chest.
// Curved, overlapping strips use the fine alpha strands of the wet hair map.
function wetHair(head,chest,texture){
 const map=texture('wet-hair')
 const dark=new T.MeshPhongMaterial({color:0x0a0d14,specular:0x0c1118,shininess:12})
 const wet=new T.MeshPhongMaterial({
 map,emissiveMap:map,emissive:0x53596a,specular:0x192029,shininess:24,
 side:T.DoubleSide,alphaTest:.09,transparent:true,depthWrite:false
 })
 wet.forceSinglePass=true
 // Fitted hairline and a continuous nape fill in between the locks.
 const crown=surface(38,72,(t,a)=>{
 const edge=.007+.204*smooth((cos(a)-.2)/.79)+.011*sin(a*11)*cos(a*3)
 const theta=(1-t)*Math.acos((edge-.137)/.132)
 const r=sin(theta)
 return [.104*r*sin(a),.137+.132*cos(theta),-.014+.125*r*cos(a)]
 })
 part(head,crown,dark)
 // Combed contours hug the temples all the way around to the nape.
 const scalp=[]
 for(const side of [-1,1])for(let i=0;i<26;i++){
 const n=i/25
 scalp.push(lock([
 V(.004*side,.26,-.035+n*.083),
 V(.061*side,.23+n*.006,-.067+n*.128),
 V((.096+.004*sin(i))*side,.168,-.084+n*.149),
 V((.11+.008*sin(i*4))*side,.067,-.088+n*.154),
 V((.127+.008*cos(i))*side,-.07,-.113+n*.199),
 V((.144+.021*sin(i))*side,-.197-.13*n,-.142+n*.24)
 ],.0075,23))
 }
 part(head,mergeGeometries(scalp),dark);scalp.forEach(g=>g.dispose())
 const cards=[]
 function strand(side,layer,front=false){
 const back=side===0
 const width=back?.35:front?.022:.111
 const length=back?1.07:front?.41+.068*layer:.71+.087*layer+.074*side
 const geo=new T.PlaneGeometry(1,1,8,36)
 const strip=part(chest,geo,wet)
 strip.frustumCulled=false
 strip.renderOrder=back?1:front?7:2+layer
 const u=layer/3
 const edge=side*(.088+.022*u)
 const depth=.079-u*.112
 const anchor=back?[V(0,.247,-.055),V(0,.19,-.118),V(0,.026,-.127)]:
 front?[V(side*.01,.239,.053),V(side*(.042+.016*layer),.183,.099),V(side*(.063+.016*layer),.087,.089)]:
 [V(side*.012,.251,.021),V(side*.063,.211,.029+depth*.55),V(edge,.103,depth)]
 const guides=Array.from({length:7},()=>V(0,0,0))
 const curve=new T.CatmullRomCurve3(guides)
 cards.push({side,layer,geo,width,length,front,back,anchor,guides,curve})
 }
 for(const side of [-1,1]){
 for(let j=0;j<4;j++)strand(side,j)
 strand(side,1,true)
 }
 strand(0,0)
 // Narrow wisps crossing the forehead and cheeks.
 const wisps=[]
 for(let i=0;i<18;i++){
 const s=i%2?1:-1,v=i/18
 wisps.push(lock([V(-.017,.229,.071),V(s*(.018+.048*v),.174,.103),V(s*(.022+.049*v),.105,.119),V(s*(.022+.069*v),.05,.107),V(s*(.041+.071*v),-.055-.137*v,.128)],.00032+.00039*v))
 }
 part(head,mergeGeometries(wisps),dark);wisps.forEach(g=>g.dispose())
 const localHead=new T.Matrix4(),pt=V()
 return time=>{
 localHead.multiplyMatrices(head.parent.matrix,head.matrix)
 for(const {geo,front,side:s,layer:k,width,length,anchor,guides:g,curve,back} of cards){
 for(let i=0;i<3;i++)g[i].copy(anchor[i]).applyMatrix4(localHead)
 const wind=.018*sin(time*1.73+k*.91+s)
 const shoulder=back?-.162:.164+.014*k
 const x=back?0:s*(front?.079:.088+.009*k)
 g[3].set(.71*g[2].x+.29*x,g[2].y-.155,back?-.136:Math.max(g[2].z+.006,shoulder-.019))
 const end=g[0].y-length
 g[4].set(x+wind*.41,g[3].y*.68+end*.32,shoulder+(back?-.01:.038))
 g[5].set(x*1.11+wind*1.26,g[3].y*.33+end*.67,shoulder+(back?-.02:.05)+wind*.76)
 g[6].set(x*.91+wind*1.81,end,shoulder+.066+wind*1.31)
 const pos=geo.attributes.position
 for(let row=0;row<=36;row++){
 const t=row/36
 curve.getPoint(t,pt)
 const span=width*(.29+.68*smooth(t*3.4))*(1-.23*t)
 const angle=back?0:s*(.76-.59*smooth((t-.21)*3)+k*.11)
 for(let col=0;col<=8;col++){
 const q=col/8-.5,dx=span*q+.006*sin(15*t+2*k)*sin(PI*t)
 const arch=.017*(1-4*q*q)*Math.min(1,span/.11)
 pos.setXYZ(row*9+col,pt.x+dx*cos(angle),pt.y-.034*q*q,pt.z-dx*sin(angle)+(back?-arch:arch))
 }
 }
 pos.needsUpdate=true
 geo.computeVertexNormals()
 }
 }
}
export function createLan(texture){
 const root=new T.Group(),pelvis=joint(root,0,.89,0),chest=joint(pelvis,0,.197,0)
 const neck=joint(chest,0,.343,0),head=joint(neck,0,.063,.017)
 const skin=new T.MeshPhongMaterial({color:0x736a66,specular:0x262627})
 const face=texture('lan-face'),silk=texture('brocade')
 const dress=new T.MeshPhongMaterial({map:silk,color:0xd6dce2,emissiveMap:silk,emissive:0x383c40,bumpMap:silk,bumpScale:.0018,side:T.DoubleSide,specular:0x161a1c})
 const hair=new T.MeshPhongMaterial({color:0x07070b,specular:0x131924,shininess:22})
 const cord=new T.MeshPhongMaterial({color:0xb40f0a,emissive:0x210302})
 const faceMat=new T.MeshPhongMaterial({map:face,bumpMap:face,bumpScale:.0016,emissiveMap:face,emissive:0x696a79,specular:0x14141b})
 const visage=headShape()
 const facePos=visage.attributes.position,shadow=[]
 for(let i=0;i<facePos.count;i++){
 const x=Math.abs(facePos.getX(i)),y=facePos.getY(i)
 const ao=.48+.52*smooth((.094-x)/.034)*smooth((.224-y)/.054)*smooth((y+.009)/.041)
 shadow.push(ao,ao,ao)
 }
 visage.setAttribute('color',new T.Float32BufferAttribute(shadow,3))
 faceMat.vertexColors=true
 part(head,visage,faceMat)
 oval(neck,skin,0,.021,0,.053,.091,.053)
 const updateHair=wetHair(head,chest,texture)
 const eyes=new T.MeshPhongMaterial({color:0x657584,emissive:0x374458,specular:0xffffff,transparent:true,opacity:.48,shininess:27})
 const glint=new T.MeshBasicMaterial({color:0xb7d6e3})
 for(const s of [-1,1]){
 oval(head,eyes,s*.034,.141,.082,.011,.007,.004)
 oval(head,glint,s*.034-.0016,.143,.087,.00082,.00082,.0008)
 }
 const hemL=joint(pelvis,-.12,-.24,0),hemR=joint(pelvis,.12,-.24,0)
 const profile=[[-.046,.32,.225],[.14,.278,.188],[.54,.216,.161],[.81,.19,.145],[.95,.168,.123],[1.087,.137,.102],[1.209,.155,.119],[1.273,.173,.123],[1.335,.18,.103],[1.368,.174,.092],[1.394,.146,.079],[1.42,.089,.062],[1.439,.055,.054],[1.474,.054,.052]]
 const indices=[],weights=[]
 const fabric=surface(94,112,(v,a)=>{
 const y=-.046+1.52*v,[w,d]=widths(profile,y)
 const folds=sin(12*a+.82*sin(y*4.1))+.41*sin(21*a+1.7*y)+.16*sin(39*a-2*y)
 const ripple=(.001+.013*(1-v)**1.5)*folds+.0023*sin(y*74+a*5)*exp(-((y-1.075)**2)/.013)
 const upper=smooth((y-.959)/.38),lower=1-smooth((y-.11)/.773),left=smooth(.5-sin(a)*.92)
 indices.push(0,1,2,3);weights.push(1-upper-lower,upper,lower*left,lower*(1-left))
 const bottom=(1-v)**9
 return [(w+ripple)*sin(a),y+.016*sin(7*a)*bottom,(d+ripple)*cos(a)-.059*bottom,.5+a/(2*PI),v]
 })
 fabric.setAttribute('skinIndex',new T.Uint16BufferAttribute(indices,4))
 fabric.setAttribute('skinWeight',new T.Float32BufferAttribute(weights,4))
 const shade=[]
 const xyz=fabric.attributes.position
 for(let i=0;i<xyz.count;i++){
 const x=xyz.getX(i),y=xyz.getY(i)
 const ao=1-.55*smooth((y-1.315)/.156)-.33*exp(-(((Math.abs(x)-.112)/.052)**2))*smooth((y-.54)/.44)
 shade.push(ao,ao,ao)
 }
 fabric.setAttribute('color',new T.Float32BufferAttribute(shade,3))
 const silkBody=dress.clone()
 silkBody.vertexColors=true
 const gown=new T.SkinnedMesh(fabric,silkBody)
 root.add(gown);root.updateMatrixWorld()
 gown.bind(new T.Skeleton([pelvis,chest,hemL,hemR]))
 gown.frustumCulled=false
 // Tailored standing collar with a fine piping edge and cloth fasteners.
 const seam=new T.MeshPhongMaterial({color:0x807268,specular:0x33302b})
 for(const y of [.344,.389]){
 const trim=part(chest,new T.TorusGeometry(.055,.0017,6,44),seam,0,y,0)
 trim.rotation.x=PI/2
 }
 const edge=[V(.009,.39,.055),V(.011,.349,.055),V(.068,.325,.055),V(.129,.286,.068),V(.156,.213,.061)]
 part(chest,new T.TubeGeometry(new T.CatmullRomCurve3(edge),24,.0017,6),seam)
 for(const p of edge.slice(0,-1))oval(chest,seam,p.x,p.y,p.z,.004,.003,.004)
 const arms=[],sleeves=[]
 for(const s of [-1,1]){
 const shoulder=joint(chest,s*.159,.251,.001),elbow=joint(shoulder,0,-.294,0),wrist=joint(elbow,0,-.254,0)
 // Blend shoulder, upper arm, and forearm instead of intersecting rigid parts.
 const sw=[],si=[]
 const sleeve=surface(53,40,(v,a)=>{
 const y=v*.632-.56
 const [r,d]=widths([[-.56,.038,.044],[-.52,.036,.039],[-.422,.046,.048],[-.30,.051,.054],[-.16,.058,.06],[-.046,.065,.073],[.001,.062,.07],[.033,.053,.058],[.059,.034,.038],[.072,.003,.004]],y)
 const wrinkles=.003*sin(134*y+3*a)*exp(-((y+.31)**2)/.008)+.002*cos(9*a+5*y)
 const top=smooth((y+.065)/.128),bend=1-smooth((y+.354)/.134)
 si.push(0,1,2,0);sw.push(top,1-top-bend,bend,0)
 return [(r+wrinkles)*sin(a)+s*(.159-.039*top),.251+y,.001+(d+wrinkles)*cos(a),.5+a/(2*PI),.19+.8*v]
 })
 sleeve.setAttribute('skinIndex',new T.Uint16BufferAttribute(si,4))
 sleeve.setAttribute('skinWeight',new T.Float32BufferAttribute(sw,4))
 const cloth=new T.SkinnedMesh(sleeve,dress)
 chest.add(cloth);root.updateMatrixWorld()
 cloth.bind(new T.Skeleton([chest,shoulder,elbow]))
 cloth.frustumCulled=false;sleeves.push(cloth)
 oval(wrist,skin,0,-.041,0,.04,.066,.021)
 const fingers=[]
 for(let i=0;i<5;i++){
 const thumb=i===0,len=[.064,.088,.102,.092,.073][i]
 const base=joint(wrist,s*(i-2.42)*.018,thumb?-.04:-.085,.003)
 const tip=joint(base,0,-len*.55,0)
 oval(base,skin,0,-len*.27,0,.009,len*.35,.01)
 oval(tip,skin,0,-len*.25,0,.0075,len*.31,.008)
 oval(tip,hair,0,-len*.51,-.004,.0056,.013,.003)
 base.rotation.z=s*(i-2.55)*(thumb?.194:.074)
 fingers.push({base,tip})
 }
 if(s===-1){
 for(let i=0;i<3;i++)part(wrist,new T.TorusGeometry(.038,.0018,5,28),cord,0,-.019+i*.005,0).rotation.x=1.58
 part(wrist,lock([V(-.027,-.02,0),V(-.08,-.16,-.04),V(-.126,-.27,-.16),V(-.165,-.48,-.18)],.0026),cord)
 }
 arms.push({shoulder,elbow,wrist,fingers,s})
 }
 return {root,dispose(){gown.skeleton.dispose();sleeves.forEach(m=>m.skeleton.dispose())},pose(time,lift,reach,stride=0){
 const breath=sin(time*2.56),wind=sin(time*1.42),f=sin(19*time)*.009
 pelvis.rotation.y=.049*wind;pelvis.position.y=.89+.007*breath
 chest.rotation.set(.084+.012*breath+.108*reach,.1*wind-.15*reach,.038*wind-.031)
 neck.rotation.y=.099*sin(time*.92)
 head.rotation.set(.39*(1-lift)-.088*reach+.032*wind,.066*wind,-.052-.164*lift+.029*breath+f)
 hemL.rotation.z=.04*wind+stride*.08;hemR.rotation.x=-.06*sin(time*1.5)-stride*.12
 neck.updateMatrix();head.updateMatrix()
 updateHair(time)
 for(const {shoulder,elbow,wrist,fingers,s} of arms){
 const extend=s===-1?reach:reach*.31
 shoulder.rotation.set(-.14-extend*1.24+.088*wind+s*stride*.08,0,s*(.12-.21*extend+.014*breath))
 elbow.rotation.set(-.22-.24*extend+.07*s,-.38*s,-.035*s)
 wrist.rotation.set(.17-.49*extend,-s*.79*(1-extend),-s*.117)
 fingers.forEach(({base,tip},i)=>{
 base.rotation.x=-.31+.2*sin(time*2+i)+.39*extend
 tip.rotation.x=-.59+.21*extend+.15*sin(i+time*3)
 })
 }
 }}
}
