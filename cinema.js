import {apartment} from './apartment'
import * as T from 'three'
import {createLan} from './lan'
import {score,cue} from './audio'

export const duration=52
// Each shot ends at the start of the next one. The last cut returns to the menu.
const shots=[
 [0,'rain','Khu tập thể Bình An · Tháng Bảy, 1998'],
 [5.6,'walk','Hai giờ mười ba. Nội đàm lại reo.'],
 [11,'letter','Chị tôi mất tích từ mười hai năm trước.'],
 [16,'door','Tầng bốn chưa từng có phòng 404.'],
 [21,'altar','Vậy ai vừa thắp hương cho chị?'],
 [26,'screen','Trên cuộn băng cũ, chị nhìn thẳng vào tôi.'],
 [31,'pursuit','Tôi tắt máy. Tiếng chân vẫn đến gần.'],
 [38,'silence','“Đừng quay lại.”'],
 [40,'close','“An ơi… về nhà với chị.”'],
 [45,'silence',''],
 [47,'sting',''],
 [48,'title','']
]
const effects={1:'thunder',4:'ring',6:'steps',9:'whisper',11:'fold',14:'splash',16:'reply',19:'door',21:'toll',25:'whisper',26:'radio',29:'cry',31:'steps',34:'heart',35:'heart',36:'glimpse',37:'blackout',39:'whisper',41:'heart',43:'heart',44:'heart',47:'face',48:'thunder'}
const clamp=x=>Math.min(1,Math.max(0,x))
const smooth=x=>clamp(x)**2*(3-2*clamp(x))
const frag=`
uniform sampler2D gate,figure;
uniform vec2 feet,body;
uniform float full,showLan;
uniform vec2 size,anchor;
uniform float clock,light;
varying vec2 vUv;
float hash(vec2 v){return fract(sin(dot(v,vec2(127.1,311.7)))*43758.545);}
float noise(vec2 p){
 vec2 i=floor(p),f=fract(p);
 f=f*f*(3.-2.*f);
 return mix(mix(hash(i),hash(i+vec2(1,0)),f.x),mix(hash(i+vec2(0,1)),hash(i+vec2(1,1)),f.x),f.y);
}
float cloud(vec2 p){return noise(p)*.52+noise(2.07*p)*.27+noise(4.08*p)*.14+noise(8.11*p)*.07;}
void main(){
 vec2 uv=(vUv-anchor)*size+vec2(.716,.332);
 float wet=.19*(1.-smoothstep(.16,.28,uv.y))*exp(-abs(uv.x-.705)*11.);
 vec2 rip=vec2(uv.x*36.,uv.y*225.-clock*1.85);
 uv.y+=wet*(noise(rip)-.5)*.014;
 uv.x+=wet*(noise(rip*.47+clock)-.5)*.009;
 vec3 c=texture2D(gate,uv).rgb;
 float w=1.+sin(clock*2.2)*.14+sin(clock*4.1)*.14+sin(clock*11.)*.025;
 for(int i=0;i<2;i++){
 vec2 d=(uv-vec2(.681+.026*float(i),.924-.276*float(i)))*vec2(1.21,3.7);
 c+=vec3(.13,.74,.62)*(.016*w/(.07+dot(d,d)*75.));
 }
 vec2 mist=vec2(uv.x*6.-clock*.096,uv.y*19.+sin(clock*.27)*.36);
 float density=cloud(mist)*cloud(mist*.54-vec2(.28*clock,0.));
 c+=vec3(.059,.14,.171)*density*exp(-abs(uv.y-.334)*11.);
 c+=light*(.085+c)*vec3(.4,.67,1.);
 c*=smoothstep(-.03,.32,uv.y);
 c*=.75+.25*smoothstep(.0,.27,min(vUv.y,1.-vUv.y));
 if(showLan>.5){
 vec4 ghost=texture2D(figure,vUv);
 vec2 p=(vUv-feet)/body;
 if(full>.5){
 float r=length(vec2(p.x,p.y*5.6));
 float waves=sin(108.*r-clock*4.6+noise(p*vec2(9.,105.))*1.55);
 float flicker=noise(p*vec2(10.,252.)+clock*1.65);
 vec2 mirror=vec2(vUv.x,feet.y-p.y*body.y);
 mirror.x+=body.x*(.014*waves+.133*(flicker-.5))*(1.-p.y);
 mirror.y+=body.y*(flicker-.5)*.085;
 vec4 reflectLan=texture2D(figure,mirror);
 float blend=smoothstep(0.,.04,-p.y)*(1.-smoothstep(.04,.68,-p.y));
 c=mix(c,c*.13+reflectLan.rgb*vec3(.16,.25,.31),reflectLan.a*blend*.76);
 c*=1.-.78*exp(-r*r*17.);

 // The bottom of the gown disappears in the water. Backlit mist wraps around the hem.
 float cutoff=smoothstep(-.005,.018,p.y+.004*waves);
 float haze=cloud(vec2(p.x*1.8+clock*.122,p.y*7.2+.1*sin(clock*.49)));
 vec3 fog=vec3(.047,.119,.143)*haze;
 c=c*(1.-ghost.a*cutoff)+cutoff*(ghost.rgb*.78+ghost.a*fog*.27);
 c+=fog*exp(-abs(p.y-.177)*7.)*exp(-abs(p.x)*1.3)*1.17;
 }else{
 c=c*(1.-ghost.a)+ghost.rgb;
 }
 }
 gl_FragColor=vec4(c,1.);
 #include <colorspace_fragment>
}`
export function stage(canvas,ui){
 const renderer=new T.WebGLRenderer({canvas,antialias:true,alpha:true})
 const scene=new T.Scene(),camera=new T.PerspectiveCamera(38,1,.03,75)
 const assets=[],loader=new T.TextureLoader()
 function texture(name){
 const tex=loader.load('./'+name+(name.includes('.')?'':'.webp'))
 tex.colorSpace=T.SRGBColorSpace;tex.anisotropy=4;assets.push(tex)
 return tex
 }
 const gate=texture('block.png'),lan=createLan(texture)
 scene.add(lan.root)
 const uniforms={gate:{value:gate},clock:{value:0},light:{value:0},size:{value:new T.Vector2()},anchor:{value:new T.Vector2()}}
 const screen=new T.Mesh(new T.PlaneGeometry(2,2),new T.ShaderMaterial({
 uniforms,depthTest:false,depthWrite:false,
 vertexShader:'varying vec2 vUv;void main(){vUv=uv;gl_Position=vec4(position.xy,0.,1.);}',fragmentShader:frag
 }))
 screen.frustumCulled=false;screen.renderOrder=-10;scene.add(screen)
 const key=new T.DirectionalLight(0xbcddef,1),rim=new T.DirectionalLight(0xb5e5ff,2.2),red=new T.DirectionalLight(0xff4018,.7)
 key.position.set(-2,.75,3);rim.position.set(.87,1,-1.8);red.position.set(2,.56,-.7)
 scene.add(key,rim,red,new T.HemisphereLight(0xb5cde5,0x586c7d,.87))

 // A second physical set for the photograph and sealed letter.
 const desk=new T.Group()
 scene.add(desk)
 function card(w,h,m,x,y,z,turn){
 const o=new T.Mesh(new T.BoxGeometry(w,h,.009),m)
 o.position.set(x,y,z);o.rotation.z=turn;desk.add(o);return o
 }
 const wood=texture('materials')
 wood.repeat.set(.302,.302);wood.offset.set(.681,.68)
 card(7,5,new T.MeshPhongMaterial({map:wood}),0,0,-.05,0)
 const paper=texture('stationery');paper.offset.y=.5;paper.repeat.y=.5
 card(1.25,.94,new T.MeshLambertMaterial({map:paper}),-.39,-.085,.006,.169)
 card(.98,.76,new T.MeshLambertMaterial({color:0xb7a687}),.372,.04,.032,-.18)
 card(.9,.679,new T.MeshLambertMaterial({map:texture('sisters')}),.372,.04,.044,-.18)
 const candle=new T.PointLight(0xff9141,1.04,3)
 desk.add(candle)
 const thread=new T.CatmullRomCurve3([-2,-1.17,-.73,-.2,.13,.7,1.4].map((x,i)=>new T.Vector3(x,.3*Math.sin(i*1.58)-.31,.054)))
 desk.add(new T.Mesh(new T.TubeGeometry(thread,48,.005,7),new T.MeshLambertMaterial({color:0x990b0a})))
 // Draw Lan once. The floodwater samples her current silhouette below the waterline.
 const portrait=new T.WebGLRenderTarget(1,1,{type:T.HalfFloatType,samples:Math.min(4,renderer.capabilities.maxSamples)})
 uniforms.figure={value:portrait.texture}
 uniforms.feet={value:new T.Vector2()}
 uniforms.body={value:new T.Vector2()}
 uniforms.full={value:0}
 uniforms.showLan={value:0}
 const reduced=matchMedia('(prefers-reduced-motion: reduce)').matches
 const bufferSize=new T.Vector2()
 const roll=canvas.parentElement,veil=roll.querySelector('.veil'),sub=roll.querySelector('.subtitle'),name=roll.querySelector('.filmName')
 let flat=null
 let frame,last=0,elapsed=0,mark=-1,w=0,h=0,finished=false
 function draw(ms){
 frame=requestAnimationFrame(draw)
 if(document.hidden||!gate.image){last=ms;return}
 const dt=Math.min(.125,(ms-last)*.001)
 if(dt<.032&&ms>last)return
 last=ms
 if(w!==canvas.clientWidth||h!==canvas.clientHeight){
 w=canvas.clientWidth;h=canvas.clientHeight
 renderer.setPixelRatio(Math.min(devicePixelRatio,1.4,1920/Math.max(w,h)))
 renderer.setSize(w,h,false)
 camera.aspect=w/h
 }
 if(!w||!h)return
 elapsed+=dt
 const movie=ui.playing()&&elapsed<duration
 if(!movie&&!finished&&ui.playing()){finished=true;ui.end()}
 const t=elapsed,small=w/h<1
 const i=movie?shots.findLastIndex(([at])=>at<=t):-1
 const [at,shot,caption]=shots[i]||[0,'menu','']
 const until=shots[i+1]?.[0]??duration
 const age=t-at,progress=smooth(age/(until-at))
 const letter=shot==='letter',sting=shot==='sting'
 const close=shot==='close'||sting
 const title=shot==='title'
 const indoor=['walk','door','altar','screen','pursuit'].includes(shot)
 const seconds=Math.floor(t)
 if(seconds!==mark){
 mark=seconds
 if(movie&&shot!=='silence'&&!sting)score(seconds,close?4:indoor?3:0,close||shot==='pursuit'&&age>3,false,{inside:indoor,range:close?2:6})
 if(!movie&&seconds%3===0)score(seconds,0,false,false,{title:true,range:99})
 if(movie&&effects[seconds])cue(effects[seconds],seconds===25?1.2:-1)
 if(!movie&&seconds%15===9)cue('knock')
 }
 if(movie){
 const cut=Math.min(age,until-t)
 veil.style.opacity=title||shot==='silence'?1:sting&&!reduced?0:1-smooth(cut/(reduced?.85:.53))
 name.style.opacity=title?smooth(age/.88)*smooth((duration-t)/.66):0
 sub.textContent=caption
 sub.style.opacity=smooth((cut-.23)/.46)*(close?1-smooth((age-3.5)/.58):1)
 }
 roll.classList.toggle('interior',letter||indoor||shot==='silence')
 if((!movie||t>=38)&&flat){flat.dispose();flat=null}
 if(shot==='silence'||title)return
 if(indoor){
 flat??=apartment(canvas,renderer)
 const state={dt,film:true,low:0,site:'book',beam:1.4}
 let x=0,z=10,yaw=0,pitch=0,ghost=null
 if(shot==='walk'){
 z=11.1-6.6*progress
 yaw=-1.03*(1-smooth(age/2.5))
 if(age>3.3&&age<4.5)ghost={x:-.76+1.34*(age-3.3),z:-3}
 }else if(shot==='door'){
 x=.34-.88*progress;z=-4.42-.58*progress;yaw=-1.33-.24*progress
 pitch=.41-.51*progress
 state.site=age<3?'gate404':'altar404'
 state.beam=2
 }else if(shot==='altar'){
 x=-6.45-1.19*progress;z=-4.55-.45*progress;yaw=-1.42-.15*progress
 pitch=.08-.19*progress;state.site='altar404';state.beam=.54
 if(age>3.46&&age<4.29)ghost={x:x-.95,z:-5.46+.43*(age-3.46)}
 }else if(shot==='screen'){
 x=-6.2-1.45*progress;z=4.36-.36*progress;yaw=-1.42-.15*progress
 pitch=-.14-.14*progress;state.site=age>2.6?'fuse':'tape';state.beam=.75
 }else{
 state.site='cabinet';z=9.8+2.65*progress
 const distance=11-7*progress-(reduced?0:3.04*smooth((age-5.76)/.91))
 if(age>2.68)ghost={x:.27*Math.sin(age*2),z:z-distance}
 state.dark=!reduced&&age>4.65&&age<5.18
 state.beam=2.6
 }
 renderer.toneMapping=T.ACESFilmicToneMapping
 flat.render({x,z},yaw,pitch,ghost,state,t,reduced?0:t*3.5,null)
 renderer.toneMapping=T.NoToneMapping
 return
 }
 const spark=reduced?0:sting?.42:Math.max(0,1-Math.abs((t+12)%14-13.48)*4)
 uniforms.clock.value=t;uniforms.light.value=spark*1.56
 desk.visible=letter
 screen.visible=!letter
 lan.root.visible=!letter&&!title&&(close||!movie||t>3.8)
 camera.clearViewOffset()
 camera.rotation.set(0,0,0)
 if(letter){
 const push=progress
 desk.rotation.z=-.03+push*.114
 camera.position.set(-.18+.44*push,.02,small?2.09/camera.aspect:2.32-.69*push)
 camera.rotation.y=.02
 candle.position.set(-.52+push,.38,.64+.08*Math.sin(t*12))
 key.intensity=.18
 }else{
 const start=movie&&!close&&!title
 const shift=sting?1:close?progress:0
 const rush=sting&&!reduced?smooth(age/.48):0
 const zoom=start?1.01+.17*t/5.6:close?1.61+.91*shift:1.028+(reduced?0:.017*sinSlow(t))
 const aspect=1.777
 const bgH=Math.max(h*(small&&!movie?.72:1),w/aspect)*zoom,bgW=bgH*aspect
 const focus=movie?(start?(small?.56:.73)-.04*t:.5):(small?.648:.725)
 const fx=T.MathUtils.clamp(focus,1-.284*bgW/w,.716*bgW/w)
 const fy=small&&!movie?.495:T.MathUtils.clamp(.312,1-.668*bgH/h,.332*bgH/h)
 uniforms.anchor.value.set(fx,fy);uniforms.size.value.set(w/bgW,h/bgH)
 const walk=sinSlow(t)
 const heroH=close?(1.14+shift*1.23+rush*1.07)*h:start?.236*bgH:(small?.273:.277)*bgH*(1+.1*walk)
 const scale=h/(2*Math.tan(camera.fov*Math.PI/360))
 const z=1.76*scale/heroH
 const px=close?.5:fx+.003*walk,py=fy-(small&&!movie?.024:.073)
 camera.position.set(0,close?1.536:.123,z)
 camera.setViewOffset(w,h,(.5-px)*w,(py-.5)*h,w,h)
 if(close)camera.setViewOffset(w,h,0,-.028*h,w,h)
 const reach=sting?1:close?smooth((age-2.8)/1.8):movie?0:.33*smooth((walk-.61)*3)
 const lift=sting?1:close?smooth((age-1.26)/.93):movie?0:smooth((walk-.25)*2)
 lan.root.rotation.y=close?-.27*(1-shift)+.008:-.22+.18*Math.sin(t*.52)
 lan.pose(t,lift,reach,Math.sin(1.38*t))
 lan.uniforms.level.value=(close?1:.72)+spark*.8
 lan.uniforms.shade.value=close?.75:.5
 lan.uniforms.tint.value.setHex(0xcfe6ea)
 lan.uniforms.rim.value.setRGB(.05,.16,.16)
 key.intensity=close?1.95+spark:1.07+1.23*spark
 uniforms.feet.value.set(px,py)
 uniforms.body.value.set(heroH/w,heroH/h)
 }
 camera.updateProjectionMatrix()
 const show=lan.root.visible
 uniforms.showLan.value=Number(show);uniforms.full.value=Number(!close)
 if(show){
 const buffer=renderer.getDrawingBufferSize(bufferSize)
 portrait.setSize(buffer.x,buffer.y)
 screen.visible=false
 renderer.setRenderTarget(portrait)
 renderer.render(scene,camera)
 renderer.setRenderTarget(null)
 screen.visible=true
 lan.root.visible=false
 }
 renderer.render(scene,camera)
 }
 function sinSlow(t){return .5+.5*Math.sin(t*.56)}
 frame=requestAnimationFrame(draw)
 return ()=>{cancelAnimationFrame(frame);flat?.dispose();lan.dispose();portrait.dispose()
 scene.traverse(o=>{o.geometry?.dispose();o.material?.dispose()})
 assets.forEach(a=>a.dispose());renderer.dispose()}
}
