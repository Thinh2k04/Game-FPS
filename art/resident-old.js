import * as T from 'three'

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
 h=Math.min(h,profile.at(-1)[0])
 const i=Math.min(profile.length-2,Math.max(0,profile.findIndex(p=>p[0]>=h)-1))
 const a=profile[i],b=profile[i+1]
 const mix=clamp((h-a[0])/(b[0]-a[0]))
 return [1,2,3].map(n=>(a[n]||0)*(1-mix)+(b[n]||0)*mix)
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
// Coordinates in the portrait study (440 x 660). Each ring closes behind the skull.
function portrait(head,chest,map,hairMap){
 const scale=.00073
 const rings=[[0,1,0],[12,61,.046],[43,97,.079],[91,120,.101],[160,134,.111],[218,135,.109],[272,122,.105],[308,94,.096],[338,55,.084],[355,22,.069],[361,1,.061]]
 const material=new T.MeshPhongMaterial({map,emissiveMap:map,emissive:0x838990,specular:0x040405,shininess:18,alphaTest:0,vertexColors:true})
 const colors=[]
 const skull=surface(154,184,(v,a)=>{
  const p=361*(1-v),[w,d]=widths(rings,p),x=w*sin(a),r=Math.abs(x),front=cos(a)
  const g=(cx,cy,rx,ry)=>exp(-(((r-cx)/rx)**2+((p-cy)/ry)**2))
  const nose=.016*g(0,228,14,46)+.019*g(0,253,15,14)+.007*g(16,258,9,7)
  const orbit=.008*g(43,170,35,12)-.012*g(43,198,29,22)+.006*g(43,197,16,8)
  const lips=.009*g(0,294,32,7)+.01*g(0,309,30,8)+.013*g(0,338,31,17)
  const z=d*front-.013+smooth(front*2)*(nose+orbit+lips+.009*g(58,235,26,27)+.012*g(0,310,68,60))
  const shade=.09+.91*smooth((front+.15)*2)
  colors.push(shade,shade,shade)
  return [x*scale,(359-p)*scale,z,(230+x*(1-.18*smooth((r-78)/45)))/440,1-(p+19*smooth((130-p)/100))/660]
 })
 skull.setAttribute('color',new T.Float32BufferAttribute(colors,3))
 part(head,skull,material)
 const throat=surface(32,64,(v,a)=>{
  const r=.048+.003*v
  return [r*sin(a),.34+.123*v,r*cos(a)+.004*v,(230+60*sin(a))/440,1-(398-39*v)/660]
 })
 const skin=material.clone();skin.vertexColors=false;skin.emissive.setHex(0x50555a)
 part(chest,throat,skin)
 // Curved hair cards anchored along the part. Lengths and fall differ on each shoulder.
 const wet=new T.MeshPhongMaterial({map:hairMap,side:T.DoubleSide,alphaTest:.24,
  emissiveMap:hairMap,emissive:0x636473,specular:0x010102,shininess:24})
 const locks=[]
 for(const side of [-1,1]){
  const heavy=side===1
  // lateral position, width, length, front/back, depth offset
  const layers=[
   [.043,.137,.68,-1,0],[.076,.089,.59,-1,.025],[.091,.058,.52,-1,-.024],
   [.079,heavy?.092:.078,heavy?.67:.58,heavy?1:-1,0],
   [.061,heavy?.050:.034,heavy?.55:.47,1,.017],
   [.097,.039,heavy?.61:.38,heavy?1:-1,-.012],
   [.052,.009,.41,1,.024],[.104,.016,.56,-1,.012],
   [.081,.038,.36,1,.011],[.074,.022,.33,1,.027],[.092,.019,.42,heavy?1:-1,.002]
  ]
  layers.forEach(([center,width,length,dir,offset],layer)=>{
   const points=[]
   const geo=surface(42,10,(v,a)=>{
    const t=1-v,u=a/PI,h=length*t
    const fall=smooth(h/(dir<0?.215:.155)),spread=smooth(h/.17)
    const w=width*(.18+.82*spread)
    const x=side*(.039+(center-.039)*fall+w*u*.5+.007*sin(h*26+layer*.9)*fall+.003*sin(h*46+layer)*spread)
    const y=.622-h
    const z=dir*((dir<0?.049:.058)+offset*fall-.024*u*u*spread-.013*u*fall)
    points.push({point:V(x,y-.406,z-.017),x,y,z,h,t})
    return [x,y,z,.5+side*u*.5,v]
   })
   part(chest,geo,wet).frustumCulled=false
   locks.push({geo,points,layer,side,dir})
  })
 }
 const transform=new T.Matrix4(),q=V()
 return time=>{
  transform.multiplyMatrices(head.parent.matrix,head.matrix)
  for(const {geo,points,layer,side,dir} of locks){
   const pos=geo.attributes.position
   points.forEach(({point,t,x,y,z,h},i)=>{
    q.copy(point).applyMatrix4(transform)
    const blend=smooth((h-.095)/.27)
    const drift=.013*sin(time*1.62-5*t+layer*.47)*t
    const depth=z+dir*(.098*smooth((h-.15)/.16)-.021*smooth((h-.46)/.18))
    pos.setXYZ(i,q.x+(x+side*.018*smooth((h-.17)/.21)+drift-q.x)*blend,q.y+(y-q.y)*blend,q.z+(depth-q.z)*blend)
   })
   pos.needsUpdate=true
   geo.computeVertexNormals()
  }
 }
}
export function resident(texture){
 const root=new T.Group(),pelvis=joint(root,0,.89,0),chest=joint(pelvis,0,.197,0)
 const neck=joint(chest,0,.343,0),head=joint(neck,0,.063,.017)
 const skin=new T.MeshPhongMaterial({color:0x736a66,specular:0x262627})
 const face=texture('lan-portrait.png'),silk=texture('brocade.png')
 const dress=new T.MeshPhongMaterial({map:silk,color:0xd6dce2,emissiveMap:silk,emissive:0x383c40,bumpMap:silk,bumpScale:.0018,side:T.DoubleSide,specular:0x161a1c})
 const hair=new T.MeshPhongMaterial({color:0x07070b,specular:0x131924,shininess:22})
 const cord=new T.MeshPhongMaterial({color:0xb40f0a,emissive:0x210302})
 const updateHair=portrait(head,chest,face,texture('wet-hair.png'))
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
 const twitch=Math.max(0,1-(time%4.7)*4)*sin(time*57)
 const breath=sin(time*2.56),wind=sin(time*1.42),f=sin(19*time)*.009
 pelvis.rotation.y=.049*wind;pelvis.position.y=.89+.007*breath
 chest.rotation.set(.084+.012*breath+.108*reach,.1*wind-.15*reach,.038*wind-.031)
 neck.rotation.y=.099*sin(time*.92)+.11*twitch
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
