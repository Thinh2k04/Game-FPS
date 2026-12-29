// Every sound is synthesised live, so there is nothing to download or license.
// Signal path: voices -> (dry | reverb) -> master -> limiter.
let ctx,master,hall,room,noise,beds,enabled=true,indoors=false
const rnd=(a,b)=>a+Math.random()*(b-a)
const ready=()=>ctx&&enabled

export function sound(on){
 enabled=on
 if(!window.AudioContext)return
 if(!ctx){
 if(!on)return
 build()
 document.addEventListener('visibilitychange',()=>{
 if(document.hidden)ctx.suspend();else if(enabled)ctx.resume()
 })
 }
 if(on)ctx.resume();else ctx.suspend()
}
function build(){
 ctx=new AudioContext()
 const limiter=ctx.createDynamicsCompressor()
 limiter.threshold.value=-9;limiter.knee.value=6;limiter.ratio.value=16
 limiter.attack.value=.002;limiter.release.value=.22
 master=ctx.createGain();master.gain.value=.8
 master.connect(limiter).connect(ctx.destination)
 const rate=ctx.sampleRate
 noise=ctx.createBuffer(1,rate*5,rate)
 const n=noise.getChannelData(0)
 for(let i=0;i<n.length;i++)n[i]=Math.random()*2-1
 // A long, dark, uneven tail: an empty house with a well under it.
 const tail=ctx.createBuffer(2,Math.floor(rate*3.8),rate)
 for(let c=0;c<2;c++){
 const d=tail.getChannelData(c);let low=0
 for(let i=0;i<d.length;i++){
 const v=i/d.length
 low+=((Math.random()*2-1)-low)*(.55-.47*v)
 d[i]=low*(1-v)**2.6*Math.min(1,i/(rate*.012))
 }
 }
 const reverb=ctx.createConvolver();reverb.buffer=tail
 hall=ctx.createGain();room=ctx.createGain();room.gain.value=1.5
 hall.connect(reverb).connect(room).connect(master)
 beds=makeBeds()
}
function output(wet=.4,pan=0,parent=master){
 const g=ctx.createGain(),p=ctx.createStereoPanner(),send=ctx.createGain()
 p.pan.value=Math.max(-1,Math.min(1,pan));send.gain.value=wet
 g.connect(p);p.connect(parent);p.connect(send).connect(hall)
 return g
}
function filter(type,freq,q=.7){
 const f=ctx.createBiquadFilter();f.type=type;f.frequency.value=freq;f.Q.value=q
 return f
}
function envelope(g,t,attack,level,length){
 g.gain.setValueAtTime(.0001,t)
 g.gain.exponentialRampToValueAtTime(Math.max(.0002,level),t+attack)
 g.gain.exponentialRampToValueAtTime(.0001,t+Math.max(attack+.02,length))
}
function tone({f,to=f,at=0,length=1,level=.1,attack=.008,wave='sine',wet=.4,pan=0,vibrato=0,cut=0}){
 const t=ctx.currentTime+at,o=ctx.createOscillator(),g=output(wet,pan)
 o.type=wave;o.frequency.setValueAtTime(f,t);o.frequency.exponentialRampToValueAtTime(to,t+length)
 envelope(g,t,attack,level,length)
 if(vibrato){
 const l=ctx.createOscillator(),d=ctx.createGain()
 l.frequency.value=5.3;d.gain.setValueAtTime(0,t);d.gain.linearRampToValueAtTime(f*vibrato,t+length*.4)
 l.connect(d).connect(o.frequency);l.start(t);l.stop(t+length+.05)
 }
 if(cut)o.connect(filter('lowpass',cut)).connect(g);else o.connect(g)
 o.start(t);o.stop(t+length+.05)
}
function air({f,to=f,q=1,type='bandpass',at=0,length=.3,level=.2,attack=.005,wet=.3,pan=0}){
 const t=ctx.currentTime+at,s=ctx.createBufferSource(),b=filter(type,f,q),g=output(wet,pan)
 s.buffer=noise;s.loop=true
 b.frequency.setValueAtTime(f,t);b.frequency.exponentialRampToValueAtTime(to,t+length)
 envelope(g,t,attack,level,length)
 s.connect(b).connect(g);s.start(t,rnd(0,4));s.stop(t+length+.05)
}

// Continuous layers, faded by score().
function makeBeds(){
 const t=ctx.currentTime,layer=wet=>{const g=output(wet);g.gain.value=.0001;return g}
 const lfo=(rate,depth,param)=>{
 const o=ctx.createOscillator(),g=ctx.createGain()
 o.frequency.value=rate;g.gain.value=depth;o.connect(g).connect(param);o.start(t)
 }
 const hiss=(node,offset)=>{const s=ctx.createBufferSource();s.buffer=noise;s.loop=true;s.connect(node);s.start(t,offset)}
 // rain: left and right are different, a lowpass closes when you step indoors
 const rain=layer(.05),roof=filter('lowpass',6500)
 roof.connect(rain)
 for(const side of [-1,1]){
 const p=ctx.createStereoPanner(),b=filter('highpass',700);p.pan.value=side*.85
 b.connect(p).connect(roof);hiss(b,side+1.3)
 }
 // wind howling through a gap in the door
 const wind=layer(.5),howl=filter('bandpass',330,5)
 howl.connect(wind);hiss(howl,2.1);lfo(.07,140,howl.frequency);lfo(.19,55,howl.frequency)
 // the ground note
 const drone=layer(.35),dark=filter('lowpass',210,2),voices=[]
 dark.connect(drone);lfo(.053,85,dark.frequency)
 for(const [ratio,wave] of [[1,'sawtooth'],[1.007,'sawtooth'],[.5,'sine'],[1.498,'triangle']]){
 const o=ctx.createOscillator();o.type=wave;o.frequency.value=55*ratio;o.connect(dark);o.start(t);voices.push([o,ratio])
 }
 // bowed cluster that swells as the hunter closes in
 const dread=layer(.75),bow=filter('bandpass',1150,.8),shiver=ctx.createGain()
 shiver.gain.value=.65;bow.connect(shiver).connect(dread);lfo(8.6,.35,shiver.gain);lfo(.11,420,bow.frequency)
 for(const f of [466,493.9,518,554.4,587,739,784]){
 const o=ctx.createOscillator();o.type='sawtooth';o.frequency.value=f
 lfo(rnd(.13,.6),f*.011,o.frequency);o.connect(bow);o.start(t)
 }
 return {rain,roof,wind,drone,voices,dread}
}
function fade(gain,level,hold){
 const t=ctx.currentTime
 gain.cancelScheduledValues(t);gain.setTargetAtTime(level,t,.7)
 // Released on its own when the game pauses and stops asking for it.
 if(hold)gain.setTargetAtTime(.0001,t+hold,.9)
}

// --- instruments -------------------------------------------------------
// Dan bau: one string, a struck harmonic that is then bent by hand.
function monochord(f,at,level,bend=1){
 const t=ctx.currentTime+at,g=output(.8,-.2)
 envelope(g,t,.012,level,3.6)
 for(const [k,v] of [[1,1],[2,.34],[3,.13],[4,.05]]){
 const o=ctx.createOscillator(),a=ctx.createGain(),l=ctx.createOscillator(),d=ctx.createGain()
 o.frequency.setValueAtTime(f*k,t);o.frequency.setValueAtTime(f*k,t+.35);o.frequency.exponentialRampToValueAtTime(f*k*bend,t+.95)
 l.frequency.value=5.1;d.gain.setValueAtTime(0,t);d.gain.linearRampToValueAtTime(f*k*.013,t+1.5)
 a.gain.value=v;l.connect(d).connect(o.frequency);o.connect(a).connect(g)
 o.start(t);l.start(t);o.stop(t+3.7);l.stop(t+3.7)
 }
}
function musicBox(f,at,level){
 const sour=rnd(.988,1.008)
 for(const [k,v,n] of [[1,1,2.6],[2.76,.3,.9],[5.4,.13,.3]])tone({f:f*k*sour,at,length:n,level:level*v,wet:.9,pan:.35,attack:.003})
}
function bell(at=0,level=.12,f=98){
 for(const [k,v,n] of [[1,1,8],[1.19,.6,7],[1.51,.45,5.5],[2.01,.5,5],[2.66,.28,3.4],[4.1,.13,2]])
 tone({f:f*k,to:f*k*.997,at,length:n,level:level*v,wet:.9,attack:.006})
}
// Breathy voice: noise and a little pitch pushed through moving vowel formants.
function voice({at=0,length=1.1,level=.3,pan=0,pitch=0,from=[420,1000],to=[750,1250]}){
 const t=ctx.currentTime+at,g=output(1,pan)
 envelope(g,t,length*.35,level,length)
 const s=ctx.createBufferSource();s.buffer=noise;s.loop=true
 const o=pitch&&ctx.createOscillator()
 from.forEach((f,i)=>{
 const b=filter('bandpass',f,9)
 b.frequency.setValueAtTime(f,t);b.frequency.linearRampToValueAtTime(to[i],t+length*.8)
 s.connect(b);if(o)o.connect(b);b.connect(g)
 })
 if(o){o.type='sawtooth';o.frequency.setValueAtTime(pitch,t);o.frequency.exponentialRampToValueAtTime(pitch*.72,t+length);o.start(t);o.stop(t+length)}
 s.start(t,rnd(0,4));s.stop(t+length+.05)
}
const callAn=(at,pan,level)=>{
 voice({at,length:.75,level,pan,from:[640,1150],to:[760,1300]})
 voice({at:at+.7,length:1.7,level:level*1.1,pan,from:[520,900],to:[330,2150]})
}
function scream(at,level=1){
 const t=ctx.currentTime+at,g=output(.55),grit=ctx.createWaveShaper(),band=filter('bandpass',1900,.6)
 grit.curve=Float32Array.from({length:513},(_,i)=>Math.tanh((i/256-1)*5))
 band.connect(grit).connect(g)
 envelope(g,t,.015,.42*level,1.75)
 for(const f of [611,652,701,988,1043,1319,1397]){
 const o=ctx.createOscillator(),v=ctx.createOscillator(),d=ctx.createGain(),a=ctx.createGain()
 o.type='sawtooth';a.gain.value=.12
 o.frequency.setValueAtTime(f*.55,t);o.frequency.exponentialRampToValueAtTime(f*1.5,t+.11);o.frequency.exponentialRampToValueAtTime(f*.86,t+1.7)
 v.frequency.value=rnd(17,31);d.gain.value=f*.055;v.connect(d).connect(o.frequency)
 o.connect(a).connect(band);o.start(t);v.start(t);o.stop(t+1.8);v.stop(t+1.8)
 }
 air({f:2600,to:900,q:.5,at,length:1.3,level:.38*level,wet:.5})
 impact(at,level)
}
function impact(at=0,level=1){
 tone({f:118,to:27,at,length:1.9,level:.62*level,wet:.2,attack:.004})
 air({f:900,to:70,type:'lowpass',at,length:.55,level:.5*level,wet:.6})
}
function creak(at,pan=rnd(-.8,.8),level=.1){
 for(let i=0,x=at;i<13;i++){
 x+=rnd(.035,.11)
 air({f:rnd(480,900)+i*26,q:14,at:x,length:.055,level:level*rnd(.6,2.4),wet:.6,pan})
 }
}
function footstep(level,pan,wetness,at=0){
 tone({f:92,to:41,at,length:.13,level:level*.8,wet:wetness,pan})
 if(indoors)air({f:640,to:260,q:1.1,at,length:.1,level:level*.8,wet:wetness,pan})
 else{
 air({f:1500,to:600,q:.8,at,length:.12,level:level*.7,wet:wetness,pan})
 air({f:3100,to:1500,q:1.5,at:at+.05,length:.16,level:level*.35,wet:wetness,pan})
 }
}
const buzz=(at,pan=0)=>{
 for(let i=0;i<5;i++)air({f:rnd(2500,6000),q:3,at:at+i*rnd(.02,.034),length:.03,level:.3,wet:.2,pan})
 tone({f:100,at,length:.17,level:.1,wave:'sawtooth',cut:1400,wet:.1})
}
const shake=pattern=>{try{navigator.vibrate?.(pattern)}catch{}}

const cues={
 ring(){
 for(const offset of [0,.24,.52])for(const f of [784,983])tone({f,to:f*.98,at:offset,length:.46,level:.057,wet:.8,pan:-.48})
 },
 reply(){
 for(const at of [0,.24,1.04,1.93,2.17,2.41]){
 tone({f:184,to:76,at,length:.16,level:.4,wet:.85,pan:-.3})
 air({at,f:1500,to:530,length:.09,level:.26,wet:.75})
 }
 },
 step(){footstep(.62*rnd(.8,1.15),rnd(-.12,.12),.12)},
 stalk(angle,range){
 const pan=Math.sin(angle),level=1.1/(1+range*.2)
 footstep(level,pan,.5)
 // wet cloth dragging behind the step
 air({f:950,to:420,q:1.2,at:.13,length:.3,level:level*.3,attack:.09,wet:.5,pan})
 if(Math.random()<.24)voice({length:1.5,level:level*1.2,pan,pitch:74,from:[380,870],to:[610,1120]})
 },
 heart(){
 tone({f:66,to:38,length:.2,level:.8,wet:0});tone({f:55,to:33,at:.19,length:.24,level:.6,wet:0})
 shake(28)
 },
 door(){creak(0,0,.17);air({f:320,to:110,q:1,at:.72,length:.24,level:.42,wet:.7});tone({f:90,to:42,at:.72,length:.35,level:.32,wet:.5})},
 knock(){
 for(const [i,at] of [0,.42,.86].entries()){
 air({f:410,to:180,q:2.4,at,length:.12,level:.7+i*.16,wet:.9,pan:-.35})
 tone({f:148,to:70,at,length:.17,level:.36,wet:.9,pan:-.35})
 }
 },
 page(){for(let i=0;i<5;i++)air({f:rnd(2600,4600),q:.8,at:i*.055,length:.12,level:rnd(.14,.3),attack:.03,wet:.1,pan:i*.12-.24})},
 fold(){for(let i=0;i<11;i++)air({f:rnd(1800,5200),q:1.1,at:i*.049,length:rnd(.03,.11),level:rnd(.14,.42),attack:.01,wet:.1})},
 thunder(){
 const pan=rnd(-.6,.6)
 air({f:3400,to:300,q:.4,length:.4,level:.16,wet:.5,pan})
 for(let i=0;i<6;i++)air({f:rnd(110,230),to:45,type:'lowpass',at:.09+i*rnd(.24,.5),length:rnd(1.2,3.2),level:2.2/(1+i*.35),attack:.07,wet:.7,pan:pan*(1-i*.2)})
 },
 blackout(){
 buzz(0);tone({f:220,to:31,length:1.7,level:.2,wave:'sawtooth',cut:600,wet:.4});impact(.2,.6)
 callAn(.8,rnd(-1,1),.42);shake(180)
 },
 // Timed with the three lamp failures in night.js: 0.62, 1.12 and 1.60 seconds.
 glimpse(){
 air({f:240,to:3400,q:1.4,length:1.6,level:.24,attack:1.2,wet:.7})
 tone({f:196,to:392,length:1.62,level:.07,attack:1.1,wave:'sawtooth',cut:1500,wet:.8})
 for(const at of [.62,1.12,1.6])buzz(at)
 impact(.62,.35);impact(1.12,.55);scream(1.7)
 shake([0,620,70,430,110,370,500])
 },
 face(){scream(0,1.05);shake([260,40,260])},
 lost(){
 scream(0,1.15);tone({f:49,to:24,at:.4,length:4,level:.35,wet:.6});callAn(1.7,0,.34)
 shake([400,60,300])
 },
 hunt(){
 impact(0,.8);bell(.1,.09,73)
 for(const f of [233,247,262,370])tone({f,to:f*1.9,at:.1,length:2.1,level:.05,attack:1.2,wave:'sawtooth',cut:2100,wet:.8})
 voice({at:.6,length:2.1,level:.55,pitch:86,from:[360,820],to:[690,1100]});shake([120,80,160])
 },
 // Drip, drip, then she drops from the beam at 0.95 seconds.
 hang(){
 for(const at of [0,.42,.76])tone({f:1500,to:640,at,length:.1,level:.16,wet:1})
 creak(.35,0,.16);scream(.96);impact(1,.8);callAn(1.9,0,.2);shake([0,950,350])
 },
 fall(){
 air({f:700,to:240,q:1.4,length:.3,level:.5,wet:.3});impact(.3,.9)
 for(const at of [.62,1.12,1.6])buzz(at)
 voice({at:.7,length:1.6,level:.8,pitch:69,from:[350,800],to:[700,1050]});scream(1.72,.75);shake([330,300,80,420,80,400,350])
 },
 breath(angle){
 const pan=Math.sin(angle)*.9
 voice({length:.95,level:.42,pan,from:[480,1300],to:[620,1500]});voice({at:1,length:.95,level:.3,pan,from:[560,1100],to:[330,820]})
 },
 startle(){scream(0,.55);buzz(.3);shake(160)},
 watch(){tone({f:311,to:294,length:4,level:.05,attack:1.6,wave:'sawtooth',cut:1000,wet:1});tone({f:329,to:310,length:4,level:.04,attack:1.9,wave:'sawtooth',cut:1000,wet:1})},
 vanish(){buzz(0);impact(.05,.4);air({f:2400,to:260,length:.9,level:.2,wet:.9})},
 whisper(angle){callAn(0,Math.sin(angle),.34)},
 steps(angle){const pan=Math.sin(angle);for(let i=0;i<7;i++)footstep(.75-.05*i,pan*(1-i*.24),.8,i*(.4-i*.022))},
 cry(angle){for(let i=0;i<4;i++)voice({at:i*.82,length:.7,level:.24,pan:Math.sin(angle),pitch:rnd(390,450),from:[640,1300],to:[480,1050]})},
 lullaby(){[1,1.2,1.335,1.2,1,.89,1].forEach((d,i)=>voice({at:i*.62,length:.8,level:.34,pan:-.3,pitch:294*d,from:[520,980],to:[620,1150]}))},
 radio(){
 for(let i=0;i<9;i++)air({f:rnd(900,3800),to:rnd(900,3800),q:rnd(1,7),at:i*.21,length:rnd(.12,.36),level:rnd(.1,.3),wet:.15})
 tone({f:1900,to:420,length:1.6,level:.03,wet:.2,vibrato:.05});voice({at:.7,length:1.4,level:.4,pitch:205,from:[500,1500],to:[700,1700]})
 },
 splash(){for(let i=0;i<6;i++)air({f:rnd(500,1700),to:rnd(200,400),q:1,at:i*.09+rnd(0,.05),length:rnd(.1,.4),level:rnd(.14,.36),wet:.9})},
 toll(){bell(0,.2,98);bell(1.6,.16,98);bell(3.2,.13,98)},
 doll(){[1,1.2,1.5,2].forEach((d,i)=>musicBox(660*d,i*.23,.07));voice({at:.9,length:.9,level:.22,pitch:420,from:[700,1500],to:[800,1700]})},
 final(){cues.hunt();bell(1.5,.16,65);callAn(2.4,.7,.4)}
}
export function cue(type,angle=0,range=0){
 if(ready())cues[type]?.(angle,range)
}

// --- score -------------------------------------------------------------
// A slow lullaby in a minor five-note mode. Each chapter shifts the root;
// 0 is a rest, and wrong semitones creep in with the later chapters.
const roots=[130.81,220,196,207.65,185,164.81,146.83,220,155.56,174.61,164.81,146.83,130.81]
const lullaby=[1,0,1.2,1.335,0,1.2,1,0,0,.89,1,0,0,0,1.5,0,1.335,1.2,0,1,.89,0,0,.75,0,0,0,0]
const omens=[
 ()=>creak(0),
 ()=>callAn(0,Math.random()<.5?-.95:.95,.2),
 ()=>bell(0,.08),
 ()=>{for(let i=0;i<3;i++)tone({f:rnd(1100,1700),to:620,at:i*rnd(.5,.9),length:.12,level:.07,wet:1,pan:.6})},
 ()=>{for(let i=0;i<4;i++)footstep(.5,-.9+i*.6,1,i*.42)},
 ()=>voice({length:2.6,level:.17,pan:rnd(-1,1),pitch:262,from:[330,820],to:[560,980]}),
 ()=>tone({f:415,to:311,length:3.5,level:.035,attack:1.3,wave:'triangle',wet:1,vibrato:.02})
]
let lastOmen=-1,nextOmen=7
// Called once per second by the game, less often by the title screen.
export function score(tick,chapter,threat,hidden,{range=threat?6:99,inside=false,title=false}={}){
 if(!ready())return
 indoors=inside
 const t=ctx.currentTime,root=roots[chapter],close=threat?Math.min(1,Math.max(.2,1.25-range*.085)):0
 fade(beds.rain.gain,inside?.075:.052)
 beds.roof.frequency.setTargetAtTime(inside||hidden?780:6500,t,.35)
 room.gain.setTargetAtTime(inside?1.1:1.6,t,.5)
 fade(beds.wind.gain,inside?.2:.42)
 fade(beds.drone.gain,hidden?.025:.05+close*.03)
 for(const [o,ratio] of beds.voices)o.frequency.setTargetAtTime(root/4*ratio,t,1.5)
 fade(beds.dread.gain,threat?close*(hidden?.03:.1):.0001,3.6)
 if(threat){
 // Low war-drum pulse, doubling when the hunter is within reach.
 const n=close>.75?4:2
 if(!hidden)for(let i=0;i<n;i++){
 tone({f:82,to:36,at:i/n,length:.3,level:.2+.2*close,wet:.25})
 if(i%2)air({f:240,q:2,at:i/n,length:.09,level:.16,wet:.4})
 }
 return
 }
 const beat=title?Math.floor(tick/3):tick
 const degree=lullaby[beat%lullaby.length]
 if(degree&&!hidden){
 const sour=chapter>2&&beat%11===5?1.059:1
 const phrase=Math.floor(beat/lullaby.length)
 if(phrase%3===2)musicBox(root*4*degree*sour,0,.045)
 else monochord(root*degree*sour,rnd(0,.03),.115,beat%4===2?.944:beat%7===3?1.122:1)
 }
 if(beat%16===12)tone({f:root*1.414,to:root*1.36,length:6,level:.035,attack:2.4,wave:'sawtooth',cut:900,wet:1})
 // Unpredictable by design: silence between omens does most of the work.
 if(tick<nextOmen-30)nextOmen=tick+7
 if(tick>=nextOmen){
 let i;do i=Math.floor(Math.random()*omens.length);while(i===lastOmen)
 lastOmen=i;nextOmen=tick+Math.floor(rnd(8,17));omens[i]()
 }
}
