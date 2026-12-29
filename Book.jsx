import React,{useState} from 'react'
import {RotateCcw,BookOpen} from 'lucide-react'
import {story} from './story'
import {cue} from './audio'
import './book.css'

const books={
 'Lật sổ trực':['Sổ trực đêm','Khu tập thể Bình An','Tầng 4','Mảnh giấy kẹp ở gáy sổ'],
 'Lật sổ nấu ăn':['Sổ bếp','Nhà bà ngoại','Đêm mười sáu','Ghi bên lề'],
 'Mở khóa số':['Nhật ký của cha','Trong chiếc rương','Đêm vỡ đê','Nét chữ của cha'],
 'Gỡ hai trang dính nhau':['Sổ bếp','Nhà bà ngoại','Hai trang dính chặt','Lời bà để lại']
}
export const isBook=i=>!!books[story[i][3]]

export function Book({at,close,review=false,children}){
 const [,site,,,body]=story[at]
 const [title,place,label,note]=books[story[at][3]]
 const [turn,flip]=useState(0)
 const quote=body.match(/“[^”]+”/)?.[0]
 const text=quote?body.replace(quote,'').trim().replace(' Mảnh giấy kẹp ở gáy sổ viết',''):''
 return <div className="reader" role="dialog" aria-modal="true" aria-label={title}>
 <div className="volume">
 <div className="spread">
 <section className="verso">
 <small>{place}</small><h2>{title}</h2>
 {site==='book'?<div className="ledger">
 <div>Phòng<span>Ghi chú</span></div>
 <div>402<span>Cô Hạnh</span></div>
 <div>403<span>—</span></div>
 <div className="torn"/>
 <div>405<span>—</span></div>
 </div>:<div className="inscription">{label}{children}</div>}
 <div className="seal">{site==='book'?'TRỰC ĐÊM':'GIA ĐÌNH'}</div>
 </section>
 <section className="recto">
 <small>{site==='book'?label:place}　 /　 {String(at+1).padStart(2,'0')}</small>
 {text&&<p>{text}</p>}
 <div className="slip"><small>{note}</small><blockquote>{quote||body}</blockquote></div>
 </section>
 <div className="turnSheet" key={turn} aria-hidden="true"><div/><div/></div>
 </div>
 </div>
 <nav><button onClick={()=>{cue('page');flip(n=>n+1)}}><RotateCcw/>Lật lại</button>
 <button autoFocus className="closeBook" onClick={()=>{cue('fold');close()}}><BookOpen/>{review?'Về nhật ký':'Gấp sổ'}</button></nav>
 </div>
}
