import {village,homes} from './village'
import {story} from './story'
import {cue,score} from './audio'
export const saveKey='ngoam-thread-v1'
const sites={
 graveStone:[0,5,1.78],graveWest:[-15,2,1.8],graveEast:[10,-4,1.8],graveBack:[-5,-10,1.8],graveShrine:[3,-11,1.8],
 riverPier:[0,7,2],riverWest:[-13,3.43,1.73],riverBridge:[0,0,1.25],riverEast:[13,3.43,1.73],riverBell:[-1,-5,1.8],riverEnd:[0,-13,1.42],
 letter:[-3.9,-5.4,1.2,0],altar:[0,-9.24,1.8,0],kitchen:[-18.9,1.6,1.2,1],
 power:[-15,-3.1,1.94,1],radio:[15,-2.67,1.55,2],sew:[11.1,1.6,1.2,2],
 chest:[3.65,-4.5,.94,0],well:[-7,10,1.55],gate:[0,15.66,1.71]
}
homes.forEach(([x,z],i)=>sites['bed'+i]=[x+3.7,z-2.23,1,i])
const dist=(a,b)=>Math.hypot(a.x-b.x,a.z-b.z)
const cell=(x,z)=>Math.round(x*2)+50+101*(Math.round(z*2)+38)
const pos=i=>({x:(i%101-50)*.5,z:(Math.floor(i/101)-38)*.5})
function navigation(walls){
 function clear(x,z,r=.24){
 return Math.abs(x)<23.7&&Math.abs(z)<17.7&&!walls.some(b=>!b.off&&Math.abs(b.x-x)<b.w+r&&Math.abs(b.z-z)<b.d+r)
 }
 const free=new Uint8Array(101*77)
 function rebuild(){
 for(let i=0;i<free.length;i++){
 const {x,z}=pos(i);free[i]=Number(clear(x,z,.19))
 }
 }
 rebuild()
 const near=p=>{
 const n=cell(p.x,p.z)
 if(free[n])return n
 return [1,-1,101,-101,102,100,-100,-102].map(i=>n+i).filter(i=>free[i]).sort((i,j)=>dist(pos(i),p)-dist(pos(j),p))[0]
 }
 const route=new Int32Array(free.length),queue=new Int32Array(free.length)
 function seek(from,to){
 const start=near(from),end=near(to)
 if(start===end)return to
 if(start==null||end==null)return
 route.fill(-1);route[end]=end;queue[0]=end
 for(let i=0,len=1;i<len;i++){
 const n=queue[i]
 for(const k of [n-1,n+1,n-101,n+101]){
 if(!free[k]||route[k]!==-1)continue
 route[k]=n;queue[len++]=k
 if(k===start)return pos(n)
 }
 }
 }
 return {clear,rebuild,seek}
}
export function run(canvas,index,ui){
 let view,nav,area
 const p={x:0,z:12.6},keys=new Set(),events=new AbortController()
 const game={paused:true},state={power:index>=4}
 const get=id=>document.getElementById(id)
 const use=get('use'),needle=get('needle'),hud=get('hud'),stick=get('stick')
 let yaw=0,pitch=-.054,drag,look,dx=0,dy=0,bob=0,last=0,frame,t=0
 let footfall=0,step=1,beat=0,music=0,ghost=null,way,until=0,safe=0,shock=0,scare='',nextSearch=0,stopped=false
 let target,nearby,goal
 function update(){
 const [ch,key]=story[index]
 const realm=key.startsWith('grave')?'grave':key.startsWith('river')?'river':'home'
 state.rite=ch===6||index>story.findIndex(row=>row[3]==='Châm lửa')
 if(realm!==area){
 view?.dispose();view=village(canvas,realm);nav=navigation(view.walls)
 p.x=area==='grave'?-6:0;p.z=area==='grave'?8:12.6
 yaw=0;pitch=-.054;ghost=null;state.hide=false;area=realm
 }
 const [x,z,y,home]=sites[key]
 target={x,z,y,home};ui.progress(index)
 goal=home!=null&&!view.doors[home].open?view.doors[home]:target
 }
 update()
 const listen=(obj,key,fn)=>obj.addEventListener(key,fn,{signal:events.signal})
 function reset(){keys.clear();drag=look=null;dx=dy=0;stick.style.opacity=0}
 const touch=matchMedia('(pointer: coarse)').matches
 let vision
 const reduced=matchMedia('(prefers-reduced-motion: reduce)').matches
 function prepareVision(){
 // Find a sightline with shoulder clearance, never behind an altar or a wall.
 vision=null
 for(const distance of [1.8,1.38,1.05]){
 for(let k=0;k<=20;k++){
 const turn=Math.ceil(k/2)*Math.PI/10*(k%2?1:-1)
 const angle=yaw+turn,x=Math.sin(angle),z=-Math.cos(angle)
 let fits=true
 for(let r=.1;r<distance+.08;r+=.08){
 if(!nav.clear(p.x+x*r,p.z+z*r,Math.min(.355,.21+r*.26))){fits=false;break}
 }
 if(fits){
 vision={angle,start:yaw,pitch,x,z,distance}
 return
 }
 }
 }
 }
 function scareNow(kind){
 if(!kind)return
 if(kind==='glimpse')prepareVision()
 cue(kind);scare=kind;shock=t+(kind==='face'?.61:kind==='blackout'?2.2:kind==='glimpse'?2.35:1.7)
 if(kind==='hunt'||kind==='final'){
 const from=area==='river'?[{x:0,z:6},{x:-12,z:5},{x:0,z:-11}]:area==='grave'?[{x:0,z:0},{x:0,z:10},{x:12,z:-10}]:homes.map(([x,z])=>({x,z:z+6})).concat([{x:0,z:12},{x:-7,z:6}])
 ghost=from.filter(a=>dist(a,p)>7).sort((a,b)=>dist(a,p)-dist(b,p))[0]
 until=t+(kind==='final'?60:30);way=null;nextSearch=0
 }
 }
 function advance(){
 if(index===story.length-1){ui.end();return}
 const kind=story[index][5]
 index++;state.power=index>=4
 try{localStorage.setItem(saveKey,String(index))}catch{}
 update();ui.resume();scareNow(kind)
 }
 function interact(){
 if(game.paused||stopped)return
 if(state.hide){state.hide=false;cue('door');return}
 if(!nearby||state.vision||t<shock&&scare==='face')return
 if(nearby.hinges){
 nearby.open=true;cue('door');update();nearby=null
 }else if(nearby===target){
 game.paused=true;cue(story[index][1]==='letter'?'fold':'page');reset();ui.read(index,advance)
 }else{
 state.hide=true;safe=t+3;cue('door')
 }
 }
 listen(window,'keydown',e=>{
 keys.add(e.code)
 if(!e.repeat&&e.code==='KeyE')interact()
 })
 listen(use,'click',interact)
 listen(window,'keyup',e=>keys.delete(e.code))
 listen(window,'blur',reset)
 listen(canvas,'pointerdown',e=>{
 canvas.setPointerCapture(e.pointerId)
 const data={id:e.pointerId,x:e.clientX,y:e.clientY}
 if(e.pointerType!=='mouse'&&data.x<innerWidth/2){
 drag=data;stick.style.cssText='opacity:1;left:'+data.x+'px;top:'+data.y+'px'
 stick.firstChild.style.transform='none'
 }else look=data
 })
 listen(canvas,'pointermove',e=>{
 if(e.pointerId===drag?.id){
 dx=(e.clientX-drag.x)/45;dy=(e.clientY-drag.y)/45
 const r=Math.max(1,Math.hypot(dx,dy))
 stick.firstChild.style.transform='translate('+dx*30/r+'px,'+dy*30/r+'px)'
 }else if(e.pointerId===look?.id){
 yaw+=(e.clientX-look.x)*.008
 pitch=Math.max(-1.1,Math.min(1.1,pitch-(e.clientY-look.y)*.005))
 look.x=e.clientX;look.y=e.clientY
 }
 })
 listen(canvas,'lostpointercapture',e=>{
 if(e.pointerId===drag?.id){drag=null;dx=dy=0;stick.style.opacity=0}
 if(e.pointerId===look?.id)look=null
 })
 game.stop=()=>{if(stopped)return;stopped=true;cancelAnimationFrame(frame);events.abort();reset();view.dispose()}
 const closets=homes.map(([x,z])=>({x:x-4.05,z:z-2.62}))
 function loop(now){
 frame=requestAnimationFrame(loop)
 const dt=Math.min(.067,(now-last)/1000);last=now
 if(game.paused){reset();return}
 t+=dt;state.dt=dt
 for(const d of view.doors){
 if(!d.open||d.phase===1)continue
 d.phase=Math.min(1,d.phase+dt/.84)
 if(d.phase===1){
 d.rect.off=true
 for(const side of [-1,1])view.walls.push({x:d.x+side*.95,z:d.z-.48,w:.098,d:.49})
 nav.rebuild()
 }
 }
 const key=k=>Number(keys.has(k))
 yaw+=(key('ArrowRight')-key('ArrowLeft'))*dt*2.3
 const f=key('KeyW')+key('ArrowUp')-key('KeyS')-key('ArrowDown')-dy,r=key('KeyD')-key('KeyA')+dx
 const speed=state.hide||(vision&&t<shock&&scare==='glimpse')?0:dt*(keys.has('ShiftLeft')||Math.hypot(dx,dy)>1.55?5:3.3)/Math.max(1,Math.hypot(f,r))
 const a=p.x+speed*(f*Math.sin(yaw)+r*Math.cos(yaw)),b=p.z+speed*(r*Math.sin(yaw)-f*Math.cos(yaw))
 const oldX=p.x,oldZ=p.z
 if(nav.clear(a,p.z))p.x=a
 if(nav.clear(p.x,b))p.z=b
 bob+=Math.hypot(p.x-oldX,p.z-oldZ)*4.5
 if(bob>step){step=bob+3.6;cue('step')}
 const inHome=area!=='home'?-1:homes.findIndex(([x,z])=>Math.abs(p.x-x)<5&&Math.abs(p.z-z)<4)
 nearby=view.doors.find(d=>!d.open&&dist(p,d)<2.1)
 if(dist(p,target)<2.05&&(target.home==null||target.home===inHome&&view.doors[inHome].phase===1)){
 const [x,z]=homes[inHome]||[]
 if(inHome<0||((target.x-x>2.1)===(p.x-x>2.1))||Math.abs(p.z-z-.95)<1.55)nearby=target
 }
 if(!nearby)nearby=closets.find((c,i)=>i===inHome&&dist(c,p)<1.48)
 use.hidden=!nearby&&!state.hide
 use.textContent=(touch?'':'E · ')+(state.hide?'Ra khỏi tủ':nearby===target?story[index][3]:nearby?.hinges?'Mở cửa':'Trốn trong tủ')
 const exiting=inHome>=0&&inHome!==target.home
 const aim=exiting?view.doors[inHome]:goal
 needle.style.transform='rotate('+(Math.atan2(aim.x-p.x,p.z-aim.z)-yaw)+'rad)'
 get('meters').textContent=(exiting?'Ra cửa · ':'')+Math.ceil(dist(p,aim))+' m'
 const ch=story[index][0]
 if(t>=music){score(Math.floor(music),ch,ghost,state.hide,{range:ghost?dist(p,ghost):99,inside:inHome>=0});music++}
 if(t%23<dt&&t>1)cue('thunder')
 // Reading a clue can start a forced reveal during an existing pursuit.
 // Keep the hunter still until control returns and the player can react.
 const protectedUntil=(scare==='glimpse'||scare==='face')?shock+1.2:0
 if(ghost&&t>=protectedUntil){
 if(t>=until||state.hide&&t>safe)ghost=null
 else if(!state.hide){
 if(t>nextSearch||!way||dist(way,ghost)<.1){way=nav.seek(ghost,p);nextSearch=t+.48}
 if(way){
 const rate=Math.min(1,dt*(1.45+ch*.2)/Math.max(.01,dist(way,ghost)))
 ghost.x+=(way.x-ghost.x)*rate;ghost.z+=(way.z-ghost.z)*rate
 }
 const range=dist(p,ghost)
 if(t>footfall){footfall=t+.48;cue('stalk',Math.atan2(ghost.x-p.x,p.z-ghost.z)-yaw,range)}
 if(t>beat){beat=t+Math.min(1.4,.28+range*.07);cue('heart')}
 if(range<.72&&nav.clear((p.x+ghost.x)/2,(p.z+ghost.z)/2,.05)){cue('lost');game.paused=true;ui.lost();return}
 }
 }
 hud.classList.toggle('hiding',!!state.hide)
 hud.classList.toggle('danger',!!ghost&&!state.hide)
 hud.classList.toggle('face',t<shock&&scare==='face')
 state.dark=t<shock&&scare==='blackout'
 get('warning').textContent=state.hide?(ghost?'Nín thở…':'Đã an toàn'):ghost?(area==='home'?'Chạy hoặc trốn trong tủ gỗ':'Chạy! Đừng để ông ta đến gần'):state.dark?'Đèn tắt rồi…':''
 let figure=ghost
 state.vision=scare==='glimpse'&&t<shock&&!!vision
 state.blink=false
 hud.classList.toggle('haunted',state.vision)
 if(state.vision){
 state.life=shock-t
 const elapsed=2.35-state.life
 const turn=reduced?1:Math.min(1,elapsed/.46)
 const ease=turn*turn*(3-2*turn)
 yaw=vision.start+(vision.angle-vision.start)*ease
 pitch=vision.pitch+(-.065-vision.pitch)*ease
 // The lamp fails three times. She is never seen walking, only standing closer.
 const cuts=[.62,1.12,1.6]
 state.blink=!reduced&&cuts.some(c=>elapsed>c&&elapsed<c+.17)
 const rush=reduced?0:[0,.3,.66,1][cuts.filter(c=>elapsed>c+.08).length]
 const offset=vision.distance-(vision.distance-.62)*rush
 figure={x:p.x+offset*vision.x,z:p.z+offset*vision.z}
 }
 view.render(p,yaw,pitch,figure,state,t,bob,goal===target?target:{...goal,y:1.65,z:goal.z+.25})
 }
 frame=requestAnimationFrame(loop)
 return game
}
