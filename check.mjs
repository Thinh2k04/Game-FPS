import {createServer} from 'vite'
import {chromium} from 'playwright'
import {story} from './story.js'
import assert from 'node:assert/strict'

// This test-only Vite plugin steps the player to reachable interaction points.
// It never changes the public build or the saved game in a user's browser.
const probe=`
window.ready=()=>!view.doors.some(d=>d.open&&d.phase!==1)&&!state.vision&&!((staged[scare]||scare==='face')&&t<shock)
window.approach=()=>{
 const start=cell(p.x,p.z)
 const q=[start],visited=new Set(q)
 let best=Infinity,point
 for(const n of q){
 const a=pos(n)
 const r=dist(a,goal)
 if(r<best&&nav.clear(a.x,a.z)){
 best=r;point=a
 }
 for(const k of [1,-1,101,-101]){
 const v=pos(n+k)
 if(!visited.has(n+k)&&nav.clear(v.x,v.z)&&nav.clear((v.x+a.x)/2,(v.z+a.z)/2)){
 q.push(n+k);visited.add(n+k)
 }
 }
 }
 for(const [realm,x,z] of dolls)if(realm===area&&!q.some(n=>dist(pos(n),{x,z})<1.6))throw Error('Doll out of reach '+realm+' '+x+','+z)
 if(best>1.99)throw Error('Unreachable '+story[index][1])
 Object.assign(p,point)
}
`
const server=await createServer({server:{port:5300,host:'127.0.0.1'},plugins:[{name:'journey-test',enforce:'pre',transform(code,id){
 if(id.endsWith('/night.js'))return code.replace('function loop(now){',probe+'function loop(now){')
}}]})
await server.listen()
const browser=await chromium.launch({channel:'msedge',args:['--enable-unsafe-swiftshader']})
try{
 const page=await browser.newPage({viewport:{width:412,height:780}})
 page.on('pageerror',e=>console.error(e))
 page.setDefaultTimeout(14000)
 const press=text=>page.getByText(text,{exact:true}).last().click()
 await page.goto(server.resolvedUrls.local[0])
 await press('Bỏ qua');await press('Bắt đầu');await press('Về nhà')
 for(const [i,event] of story.entries()){
 await page.waitForFunction(()=>window.ready())
 for(let j=0;j<2;j++){
 await page.evaluate(()=>window.approach())
 await page.evaluate(()=>new Promise(ok=>requestAnimationFrame(()=>requestAnimationFrame(()=>ok(true)))))
 const use=page.locator('#use')
 const label=await use.innerText()
 if(!label.includes('Mở cửa'))assert.ok(label.includes(event[3]),label+' at '+i)
 await use.click()
 if(!label.includes('Mở cửa'))break
 await page.waitForFunction(()=>window.ready())
 }
 if(event[6]){
 await page.locator('input').fill('0')
 await press('Thử mã')
 await page.getByText(/Chưa đúng/).waitFor()
 await page.locator('input').fill(event[6][1])
 await press('Thử mã')
 }
 await press(event[1]==='letter'?'Gấp thư':i===story.length-1?'Quyết định':'Tiếp tục')
 console.log(i+1,event[1])
 }
 await press('Cắt sợi chỉ');await press('Chọn lại');await press('Giữ sợi chỉ')
 await page.getByText('Vòng lặp',{exact:true}).waitFor()
 await press('Chọn lại');await page.getByText('Còn một lựa chọn khác',{exact:false}).waitFor()
 await page.evaluate(()=>localStorage.setItem('ngoam-dolls','[0,1,2,3,4,5,6,7]'))
 await press('Cắt sợi chỉ');await press('Chọn lại');await press('Trả đủ tám phút')
 await page.getByText('Người trở về',{exact:true}).waitFor()
 console.log('All three endings OK')
}finally{await browser.close();await server.close()}
