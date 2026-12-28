let ctx,out,enabled=true
export function sound(on){
 enabled=on
 if(!window.AudioContext)return
 if(!ctx){
 ctx=new AudioContext()
 out=ctx.createDynamicsCompressor()
 out.connect(ctx.destination)
 }
 if(on)ctx.resume();else ctx.suspend()
}
function note(freq,duration,level,end=freq,delay=0,wave='sine',attack=.009){
 if(!ctx||!enabled)return
 const o=ctx.createOscillator(),g=ctx.createGain(),t=ctx.currentTime+delay
 o.type=wave;o.frequency.setValueAtTime(freq,t);o.frequency.exponentialRampToValueAtTime(end,t+duration)
 g.gain.setValueAtTime(.00001,t);g.gain.exponentialRampToValueAtTime(level,t+attack)
 g.gain.exponentialRampToValueAtTime(.00001,t+duration)
 o.connect(g).connect(out);o.start(t);o.stop(t+duration)
}
export function cue(type,angle,range){
 if(type==='fold'&&ctx&&enabled){
 const rustle=ctx.createBuffer(1,Math.ceil(ctx.sampleRate*.53),ctx.sampleRate)
 const samples=rustle.getChannelData(0)
 for(let i=0;i<samples.length;i++){
 const p=i/samples.length
 samples[i]=(Math.random()-.5)*(.08+.22*Math.sin(p*20)**6)*Math.sin(p*Math.PI)
 }
 const hiss=ctx.createBufferSource(),filter=ctx.createBiquadFilter()
 filter.type='bandpass';filter.frequency.value=2450
 hiss.buffer=rustle;hiss.connect(filter).connect(out);hiss.start()
 }
 if(type==='stalk'&&ctx&&enabled){
 const ear=ctx.createStereoPanner()
 ear.pan.value=Math.sin(angle)
 const foot=ctx.createOscillator(),gain=ctx.createGain(),t=ctx.currentTime
 foot.type='triangle';foot.frequency.setValueAtTime(184,t);foot.frequency.exponentialRampToValueAtTime(38,t+.19)
 gain.gain.setValueAtTime(.32/(1+.25*range),t);gain.gain.exponentialRampToValueAtTime(.0001,t+.27)
 foot.connect(gain).connect(ear).connect(out);foot.start(t);foot.stop(t+.29)
 }

 if(type==='step')note(156,.18,.09,39)
 if(type==='door'){note(186,.92,.069,313,0,'triangle');note(80,.42,.2,30,.5)}
 if(type==='knock')for(let i=0;i<3;i++){note(212,.32,.17,85,i*.34);note(442,.09,.06,178,i*.34)}
 if(type==='page'){note(493,2,.074);note(987,1.7,.032,992)}
 if(type==='heart'){note(108,.35,.22,44);note(88,.26,.16,38,.18)}
 if(type==='thunder'){note(92,4,.2,23,0,'triangle');note(68,3,.14,31,.28)}
 if(type==='face'||type==='lost'){
 for(const f of [370,419,612,902])note(f,1.68,.049,f/4,0,'sawtooth')
 note(145,2,.24,28)
 }
 if(['blackout','glimpse','hunt','final'].includes(type)){
 note(730,3,.046,267,0,'triangle');note(83,3,.21,45)
 }
}
// Live score follows chapter, distance to the pursuer and the player's hiding state.
export function score(tick,chapter,threat,hidden){
 const pitch=[55,48.99,51.91,46.25,41.2,55,43.65][chapter]
 const volume=hidden?.24:1
 if(tick%4===0){
 note(pitch,8,.099*volume,pitch*.982,0,'triangle',.8)
 note(pitch*1.508,8,.073*volume,pitch*1.47,0,'sine',1.4)
 }
 if(tick%3===0){
 const f=pitch*[4,6.01,4.25,5.33,3,4.25,2.83][(tick+chapter)%7]
 note(f,4,.052*volume,f*.976,0,'sine',.13)
 note(f*2.01,2.6,.022*volume,f*1.98,.26,'triangle')
 }
 if(tick%8===2&&!hidden){
 // Slowly bend the overtone under the foreground notes.
 const f=pitch*(chapter%2?7.12:5.95)
 note(f,4.6,.042,f*.812,0,'triangle',.68)
 note(f+2,5.2,.033,f*.814,.08,'sine',.8)
 }
 if(threat&&!hidden)for(let n=0;n<4;n++)note(pitch*(n%2?2.12:2),.39,.12,pitch*1.5,n*.24,'triangle')
}
