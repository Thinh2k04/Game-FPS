import * as T from 'three'

// Lan is a photographic figure in relief: a dense sheet carries the picture,
// a depth map gives it volume, and the shaders move the head, jaw, arm and cloth.
// Coordinates inside the shaders are pixels of the 887 x 1774 source picture.
// Rebuild the picture with tools/make-ghost.py.
const HEIGHT=1.76,WIDTH=HEIGHT/2

const vertex=`
uniform sampler2D relief;
uniform float clock,lift,reach,stride,roll,bow;
varying vec2 vPhoto;
const float M=${(HEIGHT/1774).toFixed(8)};
vec3 deform(vec2 st){
 vec2 p=vec2(st.x*887.,(1.-st.y)*1774.);
 float d=texture2D(relief,st).r;
 vec3 q=vec3((p.x-443.5)*M,(1774.-p.y)*M,d*.3);
 // ribs and shoulders breathe
 float breath=sin(clock*2.1);
 float chest=exp(-pow((p.y-470.)/150.,2.));
 q.z+=chest*breath*.007;
 q.y+=(1.-smoothstep(300.,700.,p.y))*breath*.003;
 // the reaching forearm
 float arm=smoothstep(470.,690.,p.y)*(1.-smoothstep(730.,860.,p.y))*(1.-smoothstep(330.,400.,p.x));
 q.z+=arm*reach*.06;
 q.y+=arm*(reach*.07+.006*sin(clock*1.7));
 q.x+=arm*.008*sin(clock*1.1);
 // wet hair and skirt drag behind the body, feet stay planted
 float hang=smoothstep(330.,1000.,p.y)*(1.-smoothstep(1580.,1730.,p.y));
 q.x+=hang*(.009*sin(clock*1.35-p.y*.004)+.011*stride);
 q.z+=hang*.012*sin(clock*1.05+p.x*.011-p.y*.003);
 // head on the neck: bow, then roll
 float side=abs(p.x-455.);
 float head=1.-smoothstep(230.,400.,p.y);
 head*=1.-smoothstep(130.,215.,side)*smoothstep(230.,300.,p.y);
 vec3 neck=vec3((425.-443.5)*M,(1774.-335.)*M,.06);
 vec3 k=q-neck;
 float b=bow*head,r=roll*head;
 k.yz=mat2(cos(b),sin(b),-sin(b),cos(b))*k.yz;
 k.xy=mat2(cos(r),sin(r),-sin(r),cos(r))*k.xy;
 return neck+k;
}`
const fragment=`
uniform sampler2D relief;
uniform float clock,lift,jaw,glow,level,shade;
uniform vec3 tint,rim;
varying vec2 vPhoto;
const vec2 DOWN=vec2(-.443,.896),ACROSS=vec2(.896,.443);
vec2 openMouth(vec2 p){
 vec2 m=p-vec2(425.,266.);
 float d=dot(m,DOWN),r=dot(m,ACROSS);
 float pull=smoothstep(0.,32.,d)*(1.-smoothstep(46.,120.,d))*exp(-r*r/2600.);
 return p-DOWN*pull*jaw*9.;
}
float spot(vec2 p,vec2 c,float r){vec2 d=(p-c)/r;return exp(-dot(d,d));}`

export function createLan(texture){
 const root=new T.Group()
 const relief=texture('ghost-depth.png')
 relief.colorSpace=T.NoColorSpace;relief.generateMipmaps=false;relief.minFilter=T.LinearFilter
 const uniforms={
 relief:{value:relief},clock:{value:0},lift:{value:0},reach:{value:0},stride:{value:0},
 roll:{value:0},bow:{value:0},jaw:{value:0},glow:{value:0},level:{value:1},shade:{value:1},
 tint:{value:new T.Color(1,1,1)},rim:{value:new T.Color(.1,.02,.015)}
 }
 const material=new T.MeshBasicMaterial({map:texture('ghost.webp'),transparent:true,alphaTest:.05,side:T.DoubleSide})
 material.onBeforeCompile=shader=>{
 Object.assign(shader.uniforms,uniforms)
 shader.vertexShader=shader.vertexShader
 .replace('#include <common>','#include <common>\n'+vertex)
 .replace('#include <begin_vertex>','vec3 transformed=deform(uv);vPhoto=vec2(uv.x*887.,(1.-uv.y)*1774.);')
 shader.fragmentShader=shader.fragmentShader
 .replace('#include <common>','#include <common>\n'+fragment)
 .replace('#include <map_fragment>',`
 vec2 at=openMouth(vPhoto);
 vec2 st=vec2(at.x/887.,1.-at.y/1774.);
 diffuseColor*=texture2D(map,st);
 // soft form lighting taken from the relief
 vec2 e=vec2(7./887.,7./1774.);
 vec2 slope=vec2(texture2D(relief,st-vec2(e.x,0.)).r-texture2D(relief,st+vec2(e.x,0.)).r,
 texture2D(relief,st-vec2(0.,e.y)).r-texture2D(relief,st+vec2(0.,e.y)).r);
 float inner=(1.-smoothstep(370.,430.,at.x))*smoothstep(440.,500.,at.y)*(1.-smoothstep(800.,880.,at.y));
 float edge=clamp(slope.x*9.,0.,1.)*(1.-inner);
 vec3 photo=diffuseColor.rgb;
 float grey=dot(photo,vec3(.3,.59,.11));
 // a lowered head keeps its face in the shadow of the hair
 float faceArea=smoothstep(1.35,.55,length(vec2(dot(at-vec2(452.,212.),ACROSS)/78.,dot(at-vec2(452.,212.),DOWN)/112.)));
 photo*=mix(1.,mix(.2,1.,lift),faceArea);
 photo*=level*tint*(1.+.35*clamp(slope.y*6.,-1.,1.)*(1.-inner));
 // one weak lamp from the left: the far half of the face and the legs are lost to the dark
 float across=dot(at-vec2(452.,212.),ACROSS);
 float up=1.-smoothstep(330.,520.,at.y);
 float key=mix(smoothstep(520.,250.,at.x)*.75+.25,smoothstep(48.,-38.,across)*.93+.07,up);
 key*=mix(1.,.34,smoothstep(420.,1250.,at.y));
 photo=mix(vec3(dot(photo,vec3(.3,.59,.11))),photo,.72)*mix(1.,key,shade);
 photo+=rim*edge*edge*(.03+grey*2.2);
 float eyes=spot(at,vec2(431.,154.),13.)+spot(at,vec2(514.,193.),13.);
 photo+=vec3(.5,.56,.58)*eyes*smoothstep(.05,.3,grey)*glow;
 diffuseColor.rgb=photo;`)
 }
 const sheet=new T.Mesh(new T.PlaneGeometry(WIDTH,HEIGHT,110,220),material)
 sheet.frustumCulled=false
 root.add(sheet)
 return {root,uniforms,dispose(){},pose(time,lift,reach,stride=0){
 // Long stillness broken by short, wrong-looking twitches of the neck.
 const beat=time%2.9
 const twitch=beat<.34?Math.sin(beat*56)*(1-beat/.34):0
 uniforms.clock.value=time
 uniforms.lift.value=lift
 uniforms.reach.value=reach
 uniforms.stride.value=stride
 uniforms.bow.value=.36*(1-lift)-.05*reach+.012*Math.sin(time*1.9)
 uniforms.roll.value=.16*(1-lift)-.07*lift+.025*Math.sin(time*.8)+twitch*.05*lift
 uniforms.jaw.value=Math.min(1,.12*lift+.88*reach+.05*Math.sin(time*7)*reach)
 uniforms.glow.value=lift*.07
 }}
}
