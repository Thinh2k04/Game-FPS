import {Book,isBook} from './Book'
import {prologue} from './blockStory'
import React,{useState,useRef,useEffect} from 'react'
import {createRoot} from 'react-dom/client'
import {Play,BookOpen,Volume2,VolumeX,Headphones,Pause,House,Notebook,RotateCcw,Clapperboard,SkipForward} from 'lucide-react'
import {stage} from './cinema'
import {run,saveKey,foundDolls} from './night'
import {sound,cue} from './audio'
import {story,chapters,intro,endings,endingNames,dolls} from './story'
const photos={'Nhổ cỏ trên mộ':1,'Lấy lại vé đò':1,'Gỡ hai trang dính nhau':3,'Kéo chăn xuống':0,'Áp tai vào vách':3},rereading='Soi thư dưới đèn'
import '@fontsource/be-vietnam-pro/vietnamese-500.css'
import '@fontsource/be-vietnam-pro/latin-500.css'
import '@fontsource/dancing-script/vietnamese-600.css'
import '@fontsource/dancing-script/latin-600.css'
import '@fontsource/lora/vietnamese-400.css'
import '@fontsource/lora/latin-400.css'
import './style.css'
import './letter.css'
import './opening.css'
import './mobile.css'
if(import.meta.env.PROD && navigator.serviceWorker) navigator.serviceWorker.register('./sw.js')
function checkpoint(){
 try{
 const stored=localStorage.getItem(saveKey)??localStorage.getItem('ngoam-thread-v3')
 const previous=Number(localStorage.getItem('ngoam-thread-v2'))
 const i=stored==null&&previous>0?previous+prologue.length:Number(stored)
 if(localStorage.getItem(saveKey)==null && i>=story.findIndex(row=>row[0]===10))return story.findIndex(row=>row[0]===10)
 return story[i]?i:0
 }catch{return 0}
}
const phone=matchMedia('(pointer: coarse)')
// Android can be turned by the page itself; iPhones have to be turned by hand.
async function landscape(){
 if(!phone.matches)return
 try{if(!document.fullscreenElement)await document.documentElement.requestFullscreen({navigationUI:'hide'})}catch{}
 try{await screen.orientation.lock('landscape')}catch{}
}
function TurnPhone({onTurned}){
 const upright=matchMedia('(orientation: portrait)')
 const [show,set]=useState(phone.matches&&upright.matches),[skip,ignore]=useState(false)
 useEffect(()=>{
 const check=()=>set(phone.matches&&upright.matches)
 upright.addEventListener('change',check)
 return()=>upright.removeEventListener('change',check)
 },[])
 const block=show&&!skip
 useEffect(()=>{onTurned(block)},[block])
 return block&&<div className="turn" role="dialog" aria-label="Xoay ngang điện thoại">
 <div className="phone"/><strong>Xoay ngang điện thoại</strong>
 <p>Ngõ Âm được làm cho màn hình ngang. Nếu máy không tự xoay, hãy tắt khóa xoay màn hình.</p>
 <button className="primary" onClick={landscape}>Chơi toàn màn hình</button>
 <button onClick={()=>ignore(true)}>Vẫn chơi màn hình dọc</button>
 </div>
}
function Photo({frame}){
 return <div className={'memory frame'+frame} role="img" aria-label={['Ảnh chị Lan và bà ngoại','Người lái đò','Chuyến đò lúc bình minh','Bà ngoại ngồi khâu áo'][frame]}/>
}
function Letter({revisit,onFold}){
 const ref=useRef()
 useEffect(()=>{
 const timer=setTimeout(()=>ref.current?.focus({preventScroll:true}),1200)
 return()=>clearTimeout(timer)
 },[])
 return <div className="inspection" role="dialog" aria-modal="true" aria-label="Thư của Lan">
 <div className="post">
 <div className="mail" aria-hidden="true"><div className="flap"/></div>
 <section className="paper">
 <time>Đêm rằm tháng Bảy, 1998</time>
 <h2>An thương,</h2>
 <p>Đừng gọi tên chị trước khi thắp nhang. Hãy nhìn kỹ tấm ảnh trên bàn thờ.</p>
 <p>Nếu nghe tiếng kéo trong buồng, cứ để chị khâu nốt đường chỉ cuối. Chị vẫn nhớ em thích mặc áo tay dài.</p>
 <div className="signoff">Chị của em,<br/><strong>Lan</strong></div>
 {revisit&&<div className="watermark" aria-label="Hình chìm bốn người trên đò"><svg viewBox="0 0 180 80"><path d="M5 47 Q80 72 175 37 L147 63 Q86 74 25 65Z"/>{[40,68,96,124].map((x,i)=><g key={x} transform={'translate('+x+' '+(-i*1.4)+')'}><circle cy="30" r="6"/><path d="M-12 56 Q-9 15 8 41 L13 55Z"/></g>)}</svg></div>}
 </section>
 </div>
 <div className="underletter">
 <p>{revisit?story.find(row=>row[3]===rereading)[4]:'Mực còn ướt. Từ buồng bên, có tiếng kéo cắt vải.'}</p>
 <button ref={ref} onClick={onFold}>Gấp thư</button>
 </div>
 </div>
}
function Opening({movie,finish}){
 const ref=useRef(),active=useRef(movie)
 active.current=movie
 useEffect(()=>stage(ref.current,{playing:()=>active.current,end:finish}),[])
 return <div className={'opening '+(movie?'showFilm':'')}>
 <canvas ref={ref}/>
 <div className="storm"/>
 <div className="veil"/>
 <div className="subtitle"/>
 <div className="filmName"><h1>NGÕ <b>ÂM</b></h1><span>SỢI CHỈ ĐỎ</span></div>
 </div>
}
const shelfKey='ngoam-archive-v1'
function recovered(){
 try{return Math.max(checkpoint(),Math.min(story.length,parseInt(localStorage.getItem(shelfKey),10)||0))}
 catch{return checkpoint()}
}
function Evidence({at}){
 const [,site,,title,body]=story[at]
 const paper=/sổ|nhật ký|thư|báo|lịch|phiếu|vé|trang|nội quy|băng/i.test(title+' '+story[at][2])
 return <>
 {photos[title]!=null&&<Photo frame={photos[title]}/>}
 {(at===prologue.length+1||site==='altar404')&&<img src="./sisters.webp" alt="Ảnh hai chị em bên giếng" className="max-h-[33vh] mx-auto -rotate-1 shadow-xl"/>}
 <div className={paper?'folio':''}>{paper&&<small>NGÕ ÂM　·　{String(at+1).padStart(2,'0')}</small>}<p>{body}</p></div>
 </>
}
function App(){
 const [count,record]=useState(recovered)
 const [leaf,inspect]=useState(null)
 const [query,search]=useState('')

 const [page,set]=useState('film'),[on,mute]=useState(false),[index,progress]=useState(checkpoint)
 const [reel,replay]=useState(0)
 useEffect(()=>{if(page==='read')record(n=>Math.max(n,index+1))},[page,index])
 useEffect(()=>{try{localStorage.setItem(shelfKey,String(count))}catch{}},[count])
 const touched=useRef(false)
 function unlock(){if(!touched.current){touched.current=true;sound(true);mute(true)}}
 const [answer,type]=useState(''),[wrong,fail]=useState(false),[ending,choose]=useState(0)
 const canvas=useRef(),game=useRef(),advance=useRef()
 const [ch,key,task,,,,puzzle,hint]=story[index]
 useEffect(()=>{
 document.onvisibilitychange=()=>{if(document.hidden)set(p=>p==='play'?'pause':p)}
 window.onkeyup=e=>{if(e.key==='Escape'&&leaf!==null){inspect(null);return}if(e.key==='Escape')set(p=>p==='archive'?'home':p==='film'?'home':p==='play'?'pause':['pause','log'].includes(p)?'play':p==='help'?'home':p)}
 },[leaf])
 useEffect(()=>{
 if(game.current)game.current.paused=page!=='play'
 if(page==='play')game.current?.captureMouse()
 else if(document.pointerLockElement===canvas.current)document.exitPointerLock()
 if(page==='caught'){const id=setTimeout(()=>set('lost'),920);return()=>clearTimeout(id)}
 },[page])
 function start(i,standalone=false){
 unlock();landscape();game.current?.stop()
 game.current=run(canvas.current,i,{
 standalone,journal:()=>{search('');inspect(null);set('log')},mute:()=>mute(v=>{sound(!v);return !v}),finishBlock:()=>set('shortEnd'),progress,resume:()=>set('play'),end:()=>set('choice'),lost:()=>set('caught'),
 read:(n,next)=>{advance.current=next;type('');fail(false);set(story[n][6]?'lock':'read')}
 })
 game.current.standalone=standalone;set('play')
 }
 function home(){game.current?.stop();set('home')}
 const movie=page==='film'
 const menu=movie||page==='archive'||['home','help','intro'].includes(page)
 const readingBook=page==='read'&&isBook(index)
 const readingLetter=page==='read'&&story[index][1]==='letter'
 const primary=(label,act)=><button className="primary" onClick={act}><Play fill="currentColor"/>{label}</button>
 return <main onPointerDownCapture={e=>{if(!e.target.closest('[aria-label="Âm thanh"]'))unlock()}} className={'fixed inset-0 text-stone-100 select-none '+(movie?'cinematic':'')}>
 <TurnPhone onTurned={blocked=>{if(blocked)set(p=>p==='play'?'pause':p)}}/>
 <canvas ref={canvas} className={'absolute inset-0 w-full h-full touch-none '+(menu?'invisible':'')}/>
 {menu&&<Opening key={reel} movie={movie} finish={()=>set('home')}/>}
 {movie&&<button className="skipFilm" onClick={()=>set('home')}>Bỏ qua <SkipForward/></button>}
 <div id="hud" className={page==='play'?'hud':'hidden'}>
 <span id="needle"/><small id="meters"/><div id="stick"><div/></div><div id="warning"/>
 <span className="hint">{phone.matches?'Kéo bên trái để đi, kéo xa để chạy · Vuốt bên phải để nhìn':'Rê chuột để nhìn · WASD hoặc giữ chuột phải để đi · Nhấp trái để dùng · J nhật ký · Esc thả chuột'}</span>
 </div>
 <button id="use" style={{display:page==='play'?undefined:'none'}} hidden/>
 <header className="absolute flex items-start justify-between">
 {menu?<span className="flex items-center gap-3"><i>陰</i> NGÕ ÂM</span>:<span className="objective"><strong>CHƯƠNG {ch+1} · {chapters[ch]}</strong>{task}</span>}
 <div className="flex gap-2">
 {(page==='play'||(page==='home'&&count>0))&&<button aria-label="Nhật ký" onClick={()=>{search('');inspect(null);set(page==='home'?'archive':'log')}}><Notebook/></button>}
 <button aria-label="Âm thanh" onClick={()=>{touched.current=true;mute(!on);sound(!on)}}>{on?<Volume2/>:<VolumeX/>}{movie&&!on&&<span>Bật tiếng</span>}</button>
 {page==='play'&&<button aria-label="Tạm dừng" onClick={()=>set('pause')}><Pause/></button>}
 </div></header>
 {menu&&!movie&&<><section className="hero absolute">
 <div className="label flex items-center gap-4">KINH DỊ DÂN GIAN VIỆT NAM</div>
 <h1>NGÕ <b>ÂM</b></h1>
 <p>Khu tập thể Bình An · {chapters.length} chương về đêm chị tôi biến mất</p>
 <div className="actions flex flex-col gap-3">
 {checkpoint()>0&&primary('Tiếp tục · Chương '+(story[checkpoint()][0]+1),()=>start(checkpoint()))}
 <button className={checkpoint()?'':'primary'} onClick={()=>{unlock();cue('page');set('intro')}}><Play fill="currentColor"/>{checkpoint()?'Chơi tầng bốn / Chơi lại':'Bắt đầu'}</button>
 <button onClick={()=>set('help')}><BookOpen/>Cách chơi</button>
 </div></section>
 <footer className="absolute flex items-center gap-3"><Headphones size={18}/>Đeo tai nghe để trải nghiệm tốt nhất</footer>
 <button className="watch" onClick={()=>{unlock();replay(r=>r+1);set('film')}}><Clapperboard/>Xem trailer</button></>}
 {page==='caught'&&<div className={'caught '+(/^(grave|river)/.test(story[index][1])?'':'asLan')}/>}
 {readingLetter&&<Letter revisit={story[index][3]===rereading} onFold={()=>{cue('fold');advance.current()}}/>}
 {readingBook&&<Book at={index} close={()=>advance.current()}>{photos[story[index][3]]!=null&&<Photo frame={photos[story[index][3]]}/>}</Book>}
 {!readingBook&&!readingLetter&&!['film','play','home','caught'].includes(page)&&<div className="absolute inset-0 bg-black/75 grid place-items-center p-4">
 <article data-scene={page} className="max-h-full overflow-auto p-6 sm:p-9 border border-stone-700 bg-[#0a1011] w-full max-w-lg grid gap-4">
 <small className="text-amber-200 tracking-widest">{menu?'NGÕ ÂM  /  SỢI CHỈ ĐỎ':'CHƯƠNG '+(ch+1)+'  /  '+chapters[ch]}</small>
 <h2 className="text-3xl font-serif">{{shortEnd:'Cửa thang máy mở ra',intro:'Tầng bốn, lúc 2 giờ 13',help:'Cách chơi',pause:'Tạm dừng',lost:/^(grave|river)/.test(story[index][1])?'Người lái đò đã tìm thấy bạn':'Nó đã tìm thấy bạn',archive:'Tư liệu đã mở',log:'Nhật ký của An',lock:puzzle?.[0],read:story[index][3],choice:'Sợi chỉ cuối cùng',won:endingNames[ending]}[page]}</h2>
 {page==='shortEnd'&&<><p>Bên kia là cổng làng. Nội đàm chợt reo trong túi áo tôi. Tôi thò tay vào. Chẳng có gì ngoài nửa lá thư ướt sũng.</p><p>Đã hoàn thành chương chung cư. Mốc lưu chính vẫn ở chương {story[checkpoint()][0]+1}.</p></>}
 {page==='intro'&&<><img src="./block.png" alt="Hành lang khu tập thể Bình An" className="max-h-[26vh] mx-auto"/><p>{intro}</p><p className="text-sm">Có cảnh hù bất ngờ và ánh sáng chớp. {checkpoint()>0?'Chơi lại toàn bộ sẽ thay thế tiến độ hiện tại.':''}</p>{checkpoint()>0&&<button onClick={()=>start(0,true)}>Chỉ chơi tầng bốn · Giữ bản lưu</button>}{primary(checkpoint()>0?'Chơi lại toàn bộ':'Bước ra hành lang',()=>{try{localStorage.setItem(saveKey,'0')}catch{}start(0)})}</>}
 {page==='help'&&<><p>PC dùng WASD hoặc giữ chuột phải để đi tới. Giữ Shift để chạy. Nhấp vào cảnh để bắt chuột, rê chuột để nhìn, nhấp trái hoặc nhấn E để tương tác. J mở nhật ký, M bật tắt âm thanh, Esc thả chuột hoặc tạm dừng. Điện thoại kéo bên trái để đi, kéo xa để chạy, vuốt bên phải để nhìn.</p>
 <p>Kim vàng chỉ lối. Mở nhật ký để xem gợi ý và đọc lại lời khai. Đến gần rồi nhấn E hoặc chạm nút tương tác.</p>
 <p>Đọc lại manh mối trong nhật ký. Khi tim đập nhanh, hãy chạy hoặc trốn trong tủ áo. Tiến độ lưu trên trình duyệt sau mỗi manh mối.</p>
 <p>Có {dolls.length} con búp bê rơm giấu ngoài lối đi. Tìm đủ để mở kết thúc thứ ba. Búp bê đã nhặt được giữ lại khi chơi lại. Hiện có {foundDolls().length}/{dolls.length}.</p></>}
 {page==='read'&&<><Evidence at={index}/>{primary(index===story.length-1?'Quyết định':'Tiếp tục',()=>advance.current())}</>}
 {page==='lock'&&key==='gate404'&&<button onClick={()=>cue('reply')}>Nghe lại tiếng gõ</button>}
 {page==='lock'&&<form className="grid gap-4" onSubmit={e=>{e.preventDefault();if(answer===puzzle[1]){cue('page');set('read')}else{cue('knock');fail(true)}}}>
 <input autoFocus required aria-label="Mã số" className="text-center text-2xl tracking-widest p-3 bg-black" inputMode="numeric" maxLength={puzzle[1].length} value={answer} onChange={e=>type(e.target.value.replace(/\D/g,''))}/>
 {wrong&&<p>Chưa đúng. Thử đối chiếu lại thứ tự các dấu vết.</p>}
 <details><summary>Gợi ý nhỏ</summary><p>{puzzle[3]||hint||'Đọc lại các dấu vết theo thứ tự ghi trên ổ khóa.'}</p></details>
 <details><summary>Xem lại manh mối</summary>{story.slice(0,index).filter(row=>row[0]===(key==='riverBell'?9:ch)).map(row=><p key={row[3]} className="my-3"><b>{row[3]}</b> · {row[4]}</p>)}</details>
 {wrong&&<details><summary>Xem cách giải</summary><p>{puzzle[2]} Mã {puzzle[1]}</p></details>}<button className="primary">Thử mã</button></form>}
 {page==='choice'&&<Photo frame={1}/>}
 {page==='choice'&&endings.map((_,i)=>i===2&&foundDolls().length<dolls.length?<p key={i} className="text-sm">Còn một lựa chọn khác, nếu bạn mang đủ búp bê rơm ({foundDolls().length}/{dolls.length}).</p>:<button key={i} onClick={()=>{choose(i);cue('page');set('won')}}>{['Cắt sợi chỉ','Giữ sợi chỉ','Trả đủ tám phút'][i]}</button>)}
 {page==='won'&&<><Photo frame={[2,3,0][ending]}/><p>{endings[ending]}</p><small>HẾT · KẾT THÚC {ending+1} / 3</small><button onClick={()=>set('choice')}>Chọn lại</button></>}
 {['archive','log'].includes(page)&&<>
 {page==='log'&&<><p>{task}</p>{hint&&<details><summary>Gợi ý nhỏ</summary><p>{hint}</p></details>}</>}
 {count===0?<p>Tài liệu sẽ được lưu ở đây sau khi bạn mở lần đầu.</p>:<>
 <input type="search" aria-label="Tìm tư liệu" placeholder="Tìm thư, sổ, ảnh hoặc lời kể…" value={query} onChange={e=>search(e.target.value)} className="bg-black/40 border border-stone-700 p-3 w-full"/>
 <div className="records">{story.slice(0,count).map((row,i)=>({row,i})).reverse().filter(({row})=>[chapters[row[0]],...row.slice(2,5)].join(' ').toLowerCase().includes(query.trim().toLowerCase())).map(({row:[c,site,task,title],i})=>
 <details key={i} onToggle={e=>{if(e.currentTarget.open)cue('page')}}><summary><small>{c+1} · {chapters[c]}</small>{title}</summary>
 {isBook(i)?<button onClick={()=>{cue('page');inspect(i)}}>Mở sổ</button>:site==='letter'?<button onClick={()=>inspect(i)}>Mở thư của Lan</button>:<Evidence at={i}/>}</details>)}</div>
 </>}
 </>}
 {['archive','log'].includes(page)&&<button className="returnShelf" onClick={()=>set(page==='archive'?'home':'play')}>{page==='archive'?'Đóng tư liệu':'Quay lại game'}</button>}
 {['pause','lock'].includes(page)&&primary('Trở lại',()=>set('play'))}
 {page==='lost'&&<button className="primary" onClick={()=>start(index,game.current.standalone)}><RotateCcw/>Thử lại từ mốc lưu</button>}
 {!['choice','read','lock','log','archive'].includes(page)&&<button onClick={home}><House/>Màn hình chính</button>}
 </article></div>}
 {leaf!==null&&['archive','log'].includes(page)&&isBook(leaf)&&<Book at={leaf} review close={()=>inspect(null)}>{photos[story[leaf][3]]!=null&&<Photo frame={photos[story[leaf][3]]}/>}</Book>}
 {leaf!==null&&['archive','log'].includes(page)&&!isBook(leaf)&&<Letter revisit={story[leaf][3]===rereading} onFold={()=>{cue('fold');inspect(null)}}/>}
 </main>
}
createRoot(document.querySelector('#root')).render(<App/>)
