import * as T from 'three'

// Static objects share the corridor's instancing and disposal paths.
export function balcony({box,texture,light,block,wood,assets}){
 const {sin,cos,PI}=Math
 const phong=(color,map,shine=12)=>new T.MeshPhongMaterial({color,map,specular:0x282019,shininess:shine})
 const brass=phong(0xa97737,null,34)
 const china=phong(0xd7cfb8,texture('pottery.webp'),28)
 const lacquer=phong(0x692318,wood.map)
 const globe=new T.SphereGeometry(1,16,12)
 const lathe=profile=>new T.LatheGeometry(profile.map(([r,y])=>new T.Vector2(r,y)),40)
 const place=(g,m,x,y,z,s=1)=>box(m,x,y,z,s,s,s,0,0,0,g)
 const rod=new T.CylinderGeometry(1,1,1,12)
 const disk=(m,x,y,z,r,h)=>box(m,x,y,z,r,h,r,0,0,0,rod)
 // Soft contact beneath objects, including the unlit side of each pot.
 const canvas=document.createElement('canvas');canvas.width=canvas.height=96
 const ctx=canvas.getContext('2d'),fade=ctx.createRadialGradient(48,48,0,48,48,48)
 fade.addColorStop(0,'#000');fade.addColorStop(.44,'#000c');fade.addColorStop(1,'#0000')
 ctx.fillStyle=fade;ctx.fillRect(0,0,96,96)
 const shadowMap=new T.CanvasTexture(canvas)
 assets.push(shadowMap)
 const shade=new T.MeshBasicMaterial({map:shadowMap,transparent:true,depthWrite:false})
 const plane=new T.PlaneGeometry()
 function shadow(x,y,z,w){box(shade,x,y+.002,z,w,w,1,-PI/2,0,0,plane)}

 const z=6.46
 const carving=texture('kham.png')
 const panel=phong(0xc7b59c,carving,18)
 panel.bumpMap=carving;panel.bumpScale=.006
 box(wood,1.66,1.32,z,.58,.093,.86)
 box(brass,1.66,1.35,z,.586,.009,.866)
 box(lacquer,1.84,1.697,z,.12,.67,.67)
 box(panel,1.774,1.705,z,.59,.59,.019,0,-PI/2)
 const pillar=lathe([[.042,0],[.045,.024],[.034,.04],[.027,.065],[.026,.505],[.044,.54],[.044,.567]])
 const lamp=lathe([[.053,0],[.056,.014],[.031,.028],[.017,.067],[.026,.099],[.058,.126],[.052,.137]])
 const glass=new T.MeshPhongMaterial({color:0x9a1308,emissive:0x8a1206,specular:0x452219,shininess:25})
 const wick=new T.MeshBasicMaterial({color:0xffde8a})
 for(const side of [-1,1]){
  const u=z+side*.31
  place(pillar,lacquer,1.704,1.395,u)
  for(const y of [1.416,1.451,1.89,1.932])disk(brass,1.704,y,u,.038,.009)
  box(wood,1.704,1.224,u,.35,.042,.047,0,0,-.34)
  box(brass,1.81,1.22,u,.025,.157,.051)
  place(lamp,brass,1.508,1.367,z+side*.245)
  shadow(1.508,1.367,z+side*.245,.19)
  box(glass,1.508,1.531,z+side*.245,.048,.049,.048,0,0,0,globe)
  box(wick,1.508,1.596,z+side*.245,.011,.03,.011,0,0,.08*side,globe)
 }
 for(const [y,w,h,m] of [[1.964,.75,.045,lacquer],[1.993,.793,.013,brass],[2.014,.82,.033,wood],[2.054,.71,.055,lacquer],[2.089,.65,.016,brass]]){
  box(m,1.777,y,z,w*.51,h,w)
 }
 const bowl=lathe([[.075,0],[.078,.012],[.072,.021],[.105,.043],[.117,.092],[.106,.136],[.116,.148],[.115,.159],[.101,.158],[.099,.137]])
 place(bowl,china,1.535,1.367,z)
 shadow(1.535,1.367,z,.31)
 disk(brass,1.535,1.52,z,.117,.006)
 disk(0x544437,1.535,1.525,z,.103,.004)
 const ember=new T.MeshBasicMaterial({color:0xff6323})
 for(let j=-1;j<=1;j++){
  box(0x753419,1.535,1.635,z+j*.04,.0023,.23,.0023,j*.105,0,0,rod)
  place(globe,ember,1.535,1.749,z+j*.052,.003)
 }
 const warm=light(0xff904b,1.313,1.68,z,.16,1.68)

 // Curled blades with raised ridges, attached to individual arching stems.
 const leafMap=texture('la.png')
 const leaf=phong(0xaaba85,leafMap,25)
 leaf.alphaTest=.42;leaf.side=T.DoubleSide
 leaf.bumpMap=leafMap;leaf.bumpScale=.0013
 const blades=[.18,.49,.8].map(bend=>{
  const g=new T.PlaneGeometry(1,1,8,12),{position:p,uv}=g.attributes
  for(let i=0;i<p.count;i++){
   const u=uv.getX(i)-.5,v=uv.getY(i)
   p.setXYZ(i,u*.77,.35+v*.72-v*v*bend-.23*u*u+.04*sin(7*v)*u,v*.75)
  }
  g.computeVertexNormals()
  return g
 })
 const clay=phong(0xb57146,wood.map)
 clay.bumpMap=wood.map;clay.bumpScale=.004
 const pot=lathe([[.113,0],[.12,.014],[.118,.032],[.164,.247],[.171,.257],[.176,.26],[.18,.302],[.176,.314],[.158,.314],[.154,.301],[.15,.257]])
 const rim=lathe([[.15,.177],[.153,.186],[.151,.19]])
 const soil=lathe([[0,.286],[.084,.29],[.157,.281]])
 const stem=0x3a5424
 for(const row of [-9,-3,3,8])for(let i=0;i<2;i++){
  const x=1.42,u=row+i*.46,s=i?.86:1
  block(x,u,.39,.39)
  shadow(x,.005,u,.58*s)
  place(pot,i?china:clay,x,0,u,s)
  place(rim,i?brass:0x623727,x,0,u,s)
  place(soil,0x261b10,x,0,u,s)
  for(let j=0;j<20;j++){
   const a=j*2.4+row+i,h=(.168+.105*(.5+.5*sin(j*7+row)))*s
   const k=j%3,spread=.028+.029*k
   const bx=x+sin(a)*spread,bz=u+cos(a)*spread,y=.28*s+(2-k)*.057*s
   disk(stem,bx,(y+.35*h+.266*s)/2,bz,.003,y+.35*h-.266*s)
   box(leaf,bx,y,bz,h,h,h,0,a,.24*sin(j*9),blades[k])
  }
 }
 return (t,reduced)=>{
  warm.intensity=reduced?.16:.16+.018*sin(t*12)+.009*cos(t*17)
 }
}
