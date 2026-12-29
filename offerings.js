import * as T from 'three'

// Coordinates relative to the incense bowl, looking towards the photograph.
export function offerings(scene,resources,apartment=false){
 const group=new T.Group()
 scene.add(group)
 if(apartment){
  group.position.set(-8.84,.84,-5)
  group.rotation.y=Math.PI/2
  group.scale.setScalar(.76)
 }else group.position.set(0,.924,-9.4)
 const items=[],o=new T.Object3D()
 function bead(color,x,y,z,w,h,d,angle=0,tilt=0){
  o.position.set(x,y,z);o.scale.set(w,h,d);o.rotation.set(tilt,0,angle);o.updateMatrix()
  items.push([o.matrix.clone(),new T.Color(color)])
 }
 for(const side of [-1,1]){
  const x=side*.754
  if(apartment){
   bead(0xb4b5ad,x,.16,-.21,.132,.18,.132)
   bead(0x49637a,x,.335,-.21,.058,.092,.058)
   bead(0xd7c695,x,.397,-.21,.079,.021,.079)
  }
  for(let k=0;k<5;k++){
   const a=(k-2)*.235,dx=Math.sin(a)*.42,dy=.31+.07*Math.sin(k*4+side)
   const fx=x+dx,fy=.386+dy,z=-.21+.065*Math.cos(k*4)
   bead(0x54611e,x+dx*.5,.386+dy*.5,z,.005,Math.hypot(dx,dy)*.55,.005,-Math.atan2(dx,dy))
   bead(0x355320,x+dx*.6,.40+dy*.52,z,.022,.084,.013,-a*2.5-.39)
   for(let i=0;i<33;i++){
    const turn=i*2.4+k,r=.041*Math.sqrt(i/33)
    bead(i<7?0xc4650a:i<20?0xf6a319:0xffce48,fx+r*Math.cos(turn),fy+r*Math.sin(turn),z+.045-r,.011,.021,.013,turn-1.57,.48)
   }
  }
  const tray=side*.49
  bead(0xa48651,tray,.03,.135,.182,.034,.158)
  bead(0xe9dac2,tray,.052,.135,.193,.018,.17)
  for(let i=0;i<6;i++){
   const a=i*1.257,cx=tray+(i===5?0:.105*Math.cos(a)),cz=.135+(i===5?0:.092*Math.sin(a)),y=i===5?.214:.121
   bead(side>0?0x923610:0x52642a,cx,y,cz,.064,.057,.064)
   bead(0x3c521d,cx+.014,y+.053,cz,.033,.008,.015,.32)
  }
 }
 if(apartment){
  bead(0x665039,0,.14,0,.213,.14,.213)
  bead(0xba8c49,0,.228,0,.21,.031,.21)
  bead(0x837161,0,.251,0,.179,.015,.179)
  for(let i=-1;i<=1;i++)bead(0x9b3617,i*.054,.42,0,.005,.195,.005,-i*.1)
 }
 const bundle=new T.InstancedMesh(new T.SphereGeometry(1,10,8),new T.MeshPhongMaterial({shininess:14,specular:0x21170c}),items.length)
 items.forEach(([m,c],i)=>{bundle.setMatrixAt(i,m);bundle.setColorAt(i,c)})
 group.add(bundle)
 const el=document.createElement('canvas');el.width=el.height=128
 const ctx=el.getContext('2d'),g=ctx.createRadialGradient(64,64,0,64,64,64)
 ;[1,.47,.18,.046,0].forEach((v,i)=>g.addColorStop([0,.09,.24,.55,1][i],'rgba(255,255,255,'+v+')'))
 ctx.fillStyle=g;ctx.fillRect(0,0,128,128)
 const map=new T.CanvasTexture(el);resources.push(map)
 const shade=new T.InstancedMesh(new T.PlaneGeometry(),new T.MeshBasicMaterial({map,transparent:true,opacity:.88,color:0x150903,depthWrite:false}),7)
 ;[[0,0,.85],...[-1,1].flatMap(s=>[[s*.49,.125,.76],[s*.754,-.21,.57],[s*(apartment?1:1.16),apartment?.16:0,.49]])].forEach(([x,z,w],i)=>{
  o.position.set(x,.004,z);o.scale.set(w,w*.81,1);o.rotation.set(-Math.PI/2,0,0);o.updateMatrix()
  shade.setMatrixAt(i,o.matrix)
 })
 group.add(shade)
 const halos=[-1,1].map(side=>{
  const sprite=new T.Sprite(new T.SpriteMaterial({map,color:0xff781f,transparent:true,blending:T.AdditiveBlending,depthWrite:false}))
  sprite.position.set(side*(apartment?1:1.16),apartment?.71:.56,apartment?.18:.034)
  group.add(sprite);return sprite
 })
 const trail=new T.BufferGeometry(),pos=new T.BufferAttribute(new Float32Array(96*3),3)
 trail.setAttribute('position',pos)
 const smoke=new T.Points(trail,new T.PointsMaterial({size:.104,map,color:0xdddbd2,transparent:true,opacity:.16,depthWrite:false}))
 smoke.frustumCulled=false;group.add(smoke)
 return (t,lit)=>{
  halos.forEach((s,i)=>s.scale.setScalar(.52+.042*Math.sin(t*12+i*3)+.026*Math.sin(t*29)))
  smoke.visible=lit
  if(!lit)return
  for(let i=0;i<96;i++){
   const j=i%3-1,u=(Math.floor(i/3)/32+t*.18)%1
   pos.setXYZ(i,j*.073+u*(.09*Math.sin(u*9-t*1.5+j)+.07*Math.cos(u*6-t)),.6+u*.72,.02+u*.047*Math.sin(t*2+j+u*14))
  }
  pos.needsUpdate=true
 }
}
