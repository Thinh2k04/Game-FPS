import {apartment} from './apartment'
import {blockSites} from './blockStory'
import {village,homes} from './village'
import {story,dolls} from './story'
import {cue,score} from './audio'
export const saveKey='ngoam-thread-v4',dollKey='ngoam-dolls'
export function foundDolls(){
 try{return (JSON.parse(localStorage.getItem(dollKey))||[]).filter(i=>dolls[i])}catch{return []}
}
const powered=story.findIndex(row=>row[3]==='Mở hộp cầu dao'),lit=story.findIndex(row=>row[3]==='Châm lửa')
// Encounters that take the camera. The timings match the cues in audio.js.
const staged={glimpse:2.35,hang:2.5,fall:2.7}
const sites={...blockSites,
 wellRope:[-8.8,6.6,.7],wellCradle:[-17.6,-11,.9],wellMirror:[17.6,-11,1.5],wellBones:[8.8,6.6,.6],wellLoom:[0,-6.6,1.5],wellDoor:[0,4.4,1.5],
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
 const game={paused:true},state={power:index>powered}
 const get=id=>document.getElementById(id)
 const use=get('use'),needle=get('needle'),hud=get('hud'),stick=get('stick')
 let yaw=0,pitch=-.054,drag,look,dx=0,dy=0,bob=0,last=0,frame,t=0
 let footfall=0,step=1,beat=0,music=0,ghost=null,way,until=0,safe=0,shock=0,scare='',nextSearch=0,stopped=false
 let target,nearby,goal
 let watcher=null,nextHaunt=34,murmur='',murmurEnd=0,hid=0,breath=0,quiet=0
 const taken=new Set(foundDolls())
 function update(){
 const [ch,key]=story[index]
 state.site=key
 const realm=blockSites[key]?'block':key.startsWith('grave')?'grave':key.startsWith('river')?'river':key.startsWith('well')&&key!=='well'?'well':key.startsWith('past')?'past':'home'
 state.rite=index>lit
 if(realm!==area){
 view?.dispose();view=realm==='block'?apartment(canvas):village(canvas,realm);nav=navigation(view.walls)
 const beside=area&&area!=='block'&&(realm==='home'||realm==='past')
 p.x=beside?-5:0;p.z=beside?7.4:realm==='well'?11:12.6
 view.straw.forEach((d,i)=>{if(taken.has(i))d.visible=false})
 watcher=null
 yaw=realm==='well'?Math.PI/2:0;pitch=-.054;ghost=null;state.hide=false;area=realm
 }
 state.power=index>powered&&area!=='past'
 const [x,z,y,home]=sites[key.startsWith('past')?key[4].toLowerCase()+key.slice(5):key]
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
 if(staged[kind])prepareVision()
 if(staged[kind]&&!vision)kind='face'
 if(kind==='behind'||kind==='watch'){haunt(kind);return}
 watcher=null;nextHaunt=Math.max(nextHaunt,t+24)
 cue(kind);scare=kind;shock=t+(kind==='face'?.61:kind==='blackout'?2.2:staged[kind]||1.7)
 if(kind==='hunt'||kind==='final'){
 const from=area==='block'?[{x:0,z:-2},{x:0,z:-10},{x:0,z:10}]:area==='river'?[{x:0,z:6},{x:-12,z:5},{x:0,z:-11}]:area==='grave'?[{x:0,z:0},{x:0,z:10},{x:12,z:-10}]:area==='well'?[{x:0,z:11},{x:-17.6,z:-11},{x:17.6,z:-11},{x:0,z:-6.6},{x:-17.6,z:11},{x:17.6,z:11}]:homes.map(([x,z])=>({x,z:z+6})).concat([{x:0,z:12},{x:-7,z:6}])
 ghost=from.filter(a=>dist(a,p)>7).sort((a,b)=>dist(a,p)-dist(b,p))[0]
 until=t+(kind==='final'?60:30);way=null;nextSearch=0
 }
 }
 // Things that happen between clues. Nothing here can hurt the player.
 function sees(x,z){
 const d=dist(p,{x,z})
 for(let r=.4;r<d;r+=.3)if(!nav.clear(p.x+(x-p.x)*r/d,p.z+(z-p.z)*r/d,.08))return false
 return true
 }
 function haunt(kind){
 nextHaunt=t+26+Math.random()*26
 if(kind==='behind'){watcher={kind,x:p.x,z:p.z,end:t+13,seen:0};breath=t+.9;return true}
 if(kind==='watch'){
 for(let i=0;i<26;i++){
 const a=yaw+(Math.random()-.5)*1.15,d=(area==='well'?4.5:7)+Math.random()*6
 const x=p.x+d*Math.sin(a),z=p.z-d*Math.cos(a)
 if(nav.clear(x,z,.35)&&sees(x,z)){watcher={kind,x,z,end:t+11,seen:0};cue('watch');return true}
 }
 cue('whisper',Math.random()*6);return false
 }
 cue(kind,Math.random()*6)
 }
 function updateWatcher(dt){
 if(!watcher)return
 const w=watcher
 if(w.kind==='behind'){
 // Always just outside the frame. She stops following once you start to turn.
 const x=p.x-1.25*Math.sin(yaw),z=p.z+1.25*Math.cos(yaw)
 if(!w.set&&nav.clear(x,z,.2)){w.x=x;w.z=z;w.set=true}
 if(w.set&&dist(w,p)>2.1&&nav.clear(x,z,.2)){w.x=x;w.z=z}
 if(t>breath){breath=t+2.1;cue('breath',Math.atan2(w.x-p.x,p.z-w.z)-yaw)}
 }
 const d=Math.max(.01,dist(p,w)),facing=((w.x-p.x)*Math.sin(yaw)-(w.z-p.z)*Math.cos(yaw))/d
 if(w.set!==false&&facing>(w.kind==='behind'?.62:.8)&&sees(w.x,w.z)&&(w.kind==='watch'||w.set))w.seen+=dt
 const gone=w.kind==='behind'?w.seen>.42:w.seen>2.6||d<(area==='well'?2.6:4.6)
 if(gone){cue(w.kind==='behind'?'startle':'vanish');quiet=t+(reduced?0:.45);watcher=null}
 else if(t>w.end&&facing<.3)watcher=null
 else if(t>w.end+8)watcher=null
 }
 function advance(){
 if(index===story.length-1){ui.end();return}
 const kind=story[index][5]
 // Taking the punched ticket ends the chase before the second investigation.
 if(story[index][1]==='riverEast'){ghost=null;way=null;until=0}
 if(ui.standalone&&area==='block'&&!blockSites[story[index+1][1]]){ui.finishBlock();return}
 index++
 if(!ui.standalone)try{localStorage.setItem(saveKey,String(index))}catch{}
 update();ui.resume();scareNow(kind)
 }
 function interact(){
 if(game.paused||stopped)return
 if(state.hide){state.hide=false;way=null;if(ghost&&dist(ghost,p)>18){ghost.x=p.x;ghost.z=p.z+2;if(area==='block'){ghost.x=p.x+2;ghost.z=p.z}}cue('door');return}
 if(!nearby||state.vision||t<shock&&scare==='face')return
 if(nearby.hinges){
 nearby.open=true;cue('door');update();nearby=null
 }else if(nearby.doll!=null){
 taken.add(nearby.doll);view.straw[nearby.doll].visible=false
 try{localStorage.setItem(dollKey,JSON.stringify([...taken]))}catch{}
 murmur=dolls[nearby.doll][3]+' ('+taken.size+'/'+dolls.length+')';murmurEnd=t+7;cue('doll');nearby=null
 }else if(nearby===target){
 game.paused=true;cue({letter:'fold',radio:'radio',well:'splash',wellBones:'splash',pastWell:'splash',riverBell:'toll',wellCradle:'lullaby',pastBed0:'lullaby'}[story[index][1]]||'page');reset();ui.read(index,advance)
 }else{
 state.hide=true;hid=t;safe=t+5.4;yaw=area==='block'?Math.PI/2:Math.PI;pitch=-.03;watcher=null;cue('door')
 }
 }
 const captured=()=>document.pointerLockElement===canvas
 game.captureMouse=()=>{
  if(touch||game.paused||stopped||captured()||!canvas.requestPointerLock)return
  // Browsers can deny capture after Esc. Drag and keyboard controls stay available.
  try{canvas.requestPointerLock()?.catch(()=>{})}catch{}
 }
 listen(document,'pointerlockchange',()=>{
  reset()
  if(captured()&&game.paused)document.exitPointerLock()
 })
 listen(document,'mousemove',e=>{
  if(!captured()||game.paused)return
  yaw+=e.movementX*.0026
  pitch=Math.max(-1.1,Math.min(1.1,pitch-e.movementY*.0026))
 })
 listen(canvas,'contextmenu',e=>e.preventDefault())
 listen(window,'mouseup',e=>{if(e.button===2)keys.delete('MouseForward')})
 listen(window,'keydown',e=>{
 if(game.paused)return
 if(!e.repeat&&e.code==='KeyJ'){reset();ui.journal();return}
 if(!e.repeat&&e.code==='KeyM'){ui.mute();return}
 keys.add(e.code)
 if(!e.repeat&&e.code==='KeyE')interact()
 })
 listen(use,'click',interact)
 listen(window,'keyup',e=>keys.delete(e.code))
 listen(window,'blur',reset)
 listen(canvas,'pointerdown',e=>{
 if(game.paused)return
 if(e.pointerType==='mouse'){
  if(e.button===2){keys.add('MouseForward');return}
  if(e.button!==0)return
  if(captured()){interact();return}
  game.captureMouse()
 }
 canvas.setPointerCapture(e.pointerId)
 const data={id:e.pointerId,x:e.clientX,y:e.clientY}
 if(e.pointerType!=='mouse'&&data.x<innerWidth/2){
 drag=data;stick.style.cssText='opacity:1;left:'+data.x+'px;top:'+data.y+'px'
 stick.firstChild.style.transform='none'
 }else look=data
 })
 listen(canvas,'pointermove',e=>{
 if(captured())return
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
 const f=Math.max(key('KeyW'),key('ArrowUp'),key('MouseForward'))-key('KeyS')-key('ArrowDown')-dy,r=key('KeyD')-key('KeyA')+dx
 const speed=state.hide||(vision&&t<shock&&staged[scare])?0:dt*(keys.has('ShiftLeft')||Math.hypot(dx,dy)>1.55?5:3.3)/Math.max(1,Math.hypot(f,r))
 const a=p.x+speed*(f*Math.sin(yaw)+r*Math.cos(yaw)),b=p.z+speed*(r*Math.sin(yaw)-f*Math.cos(yaw))
 const oldX=p.x,oldZ=p.z
 if(nav.clear(a,p.z))p.x=a
 if(nav.clear(p.x,b))p.z=b
 bob+=Math.hypot(p.x-oldX,p.z-oldZ)*4.5
 if(bob>step){step=bob+3.6;cue('step')}
 const inHome=area!=='home'&&area!=='past'?-1:homes.findIndex(([x,z])=>Math.abs(p.x-x)<5&&Math.abs(p.z-z)<4)
 nearby=view.doors.find(d=>!d.open&&dist(p,d)<2.1)
 if(area==='block'&&target.x<-3&&p.x>=-2)nearby=null
 if(dist(p,target)<2.05&&(target.home==null||target.home===inHome&&view.doors[inHome].phase===1)){
 const [x,z]=homes[inHome]||[]
 if(inHome<0||((target.x-x>2.1)===(p.x-x>2.1))||Math.abs(p.z-z-.95)<1.55)nearby=target
 }
 if(!nearby&&area==='block'&&p.x<-6.9&&(Math.abs(p.z+2.15)<1.28||Math.abs(p.z-1.15)<1.28))nearby={closet:true}
 if(!nearby)nearby=closets.find((c,i)=>i===inHome&&dist(c,p)<1.48)
 if(!nearby){
 const i=dolls.findIndex(([realm,x,z],i)=>realm===area&&!taken.has(i)&&dist(p,{x,z})<1.7)
 if(i>=0)nearby={doll:i}
 }
 use.hidden=!nearby&&!state.hide
 use.textContent=(touch?'':'E · ')+(state.hide?'Ra khỏi tủ':nearby===target?story[index][3]:nearby?.hinges?'Mở cửa':nearby?.doll!=null?'Nhặt búp bê rơm':'Trốn trong tủ')
 const exiting=inHome>=0&&inHome!==target.home
 let aim=exiting?view.doors[inHome]:goal
 if(area==='block'){
 const room=z=>z>0?4:-5
 const leaving=p.x<-2.1&&(target.x>-2||room(target.z)!==room(p.z))
 if(leaving)aim={x:-1.58,z:room(p.z)}
 else if(target.x<-3&&p.x>=-2.1)aim={x:-2.4,z:room(target.z)}
 }
 needle.style.transform='rotate('+(Math.atan2(aim.x-p.x,p.z-aim.z)-yaw)+'rad)'
 get('meters').textContent=(exiting?'Ra cửa · ':'')+Math.ceil(dist(p,aim))+' m'
 const ch=story[index][0]
 if(t>=music){score(Math.floor(music),ch,ghost,state.hide,{range:ghost?dist(p,ghost):99,inside:inHome>=0||area==='well'||area==='block'});music++}
 if(t%23<dt&&t>1&&area!=='well')cue('thunder')
 if(ghost||t<shock||state.hide)nextHaunt=Math.max(nextHaunt,t+12)
 else if(t>nextHaunt&&!watcher)haunt(['behind','watch','watch','whisper','steps','knock','cry'][Math.floor(Math.random()*7)])
 updateWatcher(dt)
 // Reading a clue can start a forced reveal during an existing pursuit.
 // Keep the hunter still until control returns and the player can react.
 const protectedUntil=(staged[scare]||scare==='face')?shock+1.2:0
 if(ghost&&t>=protectedUntil){
 if(t>=until||state.hide&&t>safe)ghost=null
 else if(state.hide){
 // She comes to the wardrobe, listens at the slats, and leaves.
 const k=t-hid
 if(k>1&&k<4.9){
 const d=k<2.6?2.9-1.2*(k-1):.95
 ghost.x=area==='block'?p.x+d:p.x;ghost.z=area==='block'?p.z:p.z+d
 if(t>breath){breath=t+1.5;cue('breath',0)}
 if(t>beat){beat=t+.7;cue('heart')}
 }else{ghost.x=p.x;ghost.z=p.z+40}
 }else{
 if(t>nextSearch||!way||dist(way,ghost)<.1){way=nav.seek(ghost,p);nextSearch=t+.48}
 if(way){
 const rate=Math.min(1,dt*(1.5+ch*.15)/Math.max(.01,dist(way,ghost)))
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
 get('warning').textContent=state.hide?(ghost?'Nín thở…':'Đã an toàn'):ghost?(area==='block'?'Trốn vào tủ áo hoặc chạy về thang máy':area==='home'||area==='past'?'Chạy hoặc trốn trong tủ gỗ':area==='well'?'Chạy! Nó thuộc đường hơn bạn':'Chạy! Đừng để ông ta đến gần'):state.dark?'Đèn tắt rồi…':t<murmurEnd?murmur:''
 let figure=ghost||(watcher?.set||watcher?.kind==='watch'?watcher:null)
 state.watched=!ghost&&!!figure
 state.vision=!!staged[scare]&&t<shock&&!!vision
 state.blink=t<quiet;state.hang=false;state.low=0
 hud.classList.toggle('haunted',state.vision)
 if(state.vision){
 state.life=shock-t
 const elapsed=staged[scare]-state.life
 state.hang=scare==='hang';const fallen=scare==='fall'
 if(fallen)state.low=reduced?1:Math.min(1,(elapsed/.38)**2)*Math.min(1,state.life/.3)
 state.drop=state.hang?Math.max(0,1-Math.max(0,elapsed-.95)/.17)**2:0
 const turn=reduced?1:Math.min(1,elapsed/.46)
 const ease=turn*turn*(3-2*turn)
 yaw=vision.start+(vision.angle-vision.start)*ease
 pitch=vision.pitch+((fallen?.68:-.065)-vision.pitch)*ease*(fallen?Math.min(1,state.life/.3):1)
 // The lamp fails three times. She is never seen walking, only standing closer.
 const cuts=[.62,1.12,1.6]
 state.blink=!reduced&&!state.hang&&cuts.some(c=>elapsed>c&&elapsed<c+.17)
 const rush=reduced?0:[0,.3,.66,1][cuts.filter(c=>elapsed>c+.08).length]
 const offset=state.hang?Math.min(vision.distance,.9):fallen?vision.distance-(vision.distance-1.02)*rush:vision.distance-(vision.distance-.62)*rush
 figure={x:p.x+offset*vision.x,z:p.z+offset*vision.z}
 }
 if(state.rebuild){state.rebuild=false;nav.rebuild()}
 view.render(p,yaw,pitch,figure,state,t,bob,goal===target?target:{...goal,y:1.65,z:goal.z+.25})
 }
 frame=requestAnimationFrame(loop)
 return game
}
