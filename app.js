import {reference} from './lite.js?v=1.4'
import {subjects as names} from './subject.js?v=1.4'
import {latestDraft,storeDraft,removeDraft} from './drafts.js?v=1.4'
import {gradeOnline} from './grading.js?v=1.4'
import icons from './icons.js'
const $=id=>document.getElementById(id)
const grades='一二三四五六'.split('').map(n=>n+'年级')
const labels=['正确','错误','部分正确','待确认'],symbols=['✓','×','△','?']
const icon=(k,n=18)=>'<span aria-hidden="true" class="ii" style="--sz:'+n+'px">'+icons[k]+'</span>'
const btn=(action,t,c='',extra='')=>'<button type="button" data-go="'+action+'" class="'+c+'" '+extra+'>'+t+'</button>'
const safe=t=>String(t).replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('>','&gt;').replaceAll('"','&quot;')
const head=(t,b)=>'<div class="head">'+(b?btn(b,icon('chevron-left',23),'back','aria-label="返回"'):'<span class="blank"></span>')+'<span class="title">'+t+'</span><span class="blank"></span></div>'
const scene=()=>'<div class="scene" aria-hidden="true"><div class="mat"></div><div class="slip rear"></div><div class="slip"><div class="tape"></div><strong></strong>'+['35 + 27','He go','春 眠'].map((s,i)=>'<div class="sum">'+s+'<b>'+(i===1?'×':'✓')+'</b></div>').join('')+'</div><div class="pen"></div><div class="spark">✦</div><div class="spark two">✦</div><div class="sticker">'+icon('check',25)+'</div></div>'
const model=()=>({member:'会员模型',custom:'自定义模型',free:'免费轻量版'}[config.mode])
const detailModel=()=>config.mode==='free'?config.free:config.mode==='member'?config.memberName:config.custom.model
const navs={home:['拍照批改','scan-line'],history:['历史记录','history'],book:['错题本','book-marked'],settings:['设置','settings']}
const small=(go,label,id)=>btn(go,(id?icon(id,16):'')+label,'textbtn')
const main=(go,label,id)=>btn(go,(id?icon(id):'')+label,'mainbtn full')
const alt=(go,label,id)=>btn(go,(id?icon(id):'')+label,'altbtn full')
const panel=body=>'<section class="pad explain">'+body+'</section>'
const note=t=>'<div class="desc">'+t+'</div>'
const line=(go,title,sub,ico,ss='')=>btn(go,'<span class="tile '+ss+'">'+icon(ico,22)+'</span><div class="mid"><b>'+title+'</b><small>'+sub+'</small></div>'+icon('chevron-right',16),'line')
const page=(title,back,body)=>head(title,back)+'<div class="inner">'+body+'</div>'
const field=(id,label,defaultValue='',placeholder='',type='text')=>'<label><span class="label">'+label+'</span><input class="field" autocomplete="off" autocapitalize="off" spellcheck="false" type="'+type+'" id="'+id+'" value="'+safe(defaultValue)+'" placeholder="'+safe(placeholder)+'"></label>'
const area=(id,label,v='',placeholder='',n=3)=>'<label><span class="label">'+label+'</span><textarea class="field" id="'+id+'" rows="'+n+'" placeholder="'+safe(placeholder)+'">'+safe(v)+'</textarea></label>'
let g=2,subject=-1,view='home',docs=[],config={},db,pics=[],p=0,doc,qi=0,origin='result',filter=-1,showMarks=true,zoom=false,modeTab='member',lock=0,toastTimer,lockTimer,refs=[],practice,practiceBack='detail',resultsBack='history',busy=false,job=null,draft=null,clockTimer,lastIssue=null,reviewPath=null
let pinnedGrade=-1,pinnedSubject=-1,bookView='all',selectedPaper,confirmReview,oldView,docStoreWarning=''
const version='1.5'
const today=ts=>new Date(ts).toLocaleString('zh-CN',{month:'numeric',day:'numeric',hour:'2-digit',minute:'2-digit',hour12:false})
const caption=d=>grades[d.grade-1]+' · '+d.subject
const rows=d=>d.pages.flatMap(pg=>pg.items)
const stats=arr=>labels.map((_,s)=>arr.filter(r=>r.status===s).length)
const wrong=r=>[1,2].includes(r.status)
const current=()=>doc.pages[p].items[qi]
const info=arr=>'<div class="info">'+stats(arr).map((n,s)=>'<span><b class="c'+s+'">'+n+'</b>'+labels[s]+'</span>').join('')+'</div>'
function hist(d){
 let [ok,bad,part,maybe]=stats(rows(d)),s=names.indexOf(d.subject)
 return line('hist:'+docs.indexOf(d),caption(d)+' · '+d.pages.length+' 页',today(d.created)+'　'+(ok+bad+part+maybe)+' 题 · '+bad+' 错'+(part?' · '+part+' 部分正确':'')+(maybe?' · '+maybe+' 待确认':''),['calculator','book-open','languages'][s],'s'+s)
}
const subjectChoice=()=>names[subject]||'自动'
function picker(){
 const grade='<label class="grade"><select id="sq-grade" aria-label="选择年级">'+grades.map((v,i)=>'<option value="'+i+'" '+(i===g?'selected':'')+'>'+v+'</option>').join('')+'</select>'+icon('chevron-down',15)+'</label>'
 const mode=view==='preview'?'<label class="grade subject-select"><select id="sq-subject" aria-label="学科识别方式">'+['自动识别学科',...names].map((v,i)=>'<option value="'+(i-1)+'" '+(subject===i-1?'selected':'')+'>'+v+'</option>').join('')+'</select>'+icon('chevron-down',15)+'</label>':'<span class="autoSubject">'+icon('scan-text',17)+'自动识别语文、数学、英语</span>'
 return '<div class="pick">'+grade+mode+'</div>'
}
function draftCard(){
 if(!draft)return ''
 const count=draft.pages.filter(pg=>pg.items).length
 const pending=draft.pages.find(pg=>!pg.items)?.progress
 const ready=pending?.done&&draft.pages.length===1?'已核对 '+pending.done.filter(Boolean).length+' / '+pending.rows.length+' 题':'已完成 '+count+' / '+draft.pages.length+' 页'
 return '<div class="draft">'+line('resume','继续上次批改',(draft.subject==='自动'?grades[draft.grade-1]:caption(draft))+' · '+ready,'history')+btn('discard',icon('trash-2'),'trash','aria-label="删除未完成的试卷"')+'</div>'
}
function home(){return '<div class="head"><div class="brand"><span class="logo">'+icon('notebook-pen',21)+'</span>小卷批改</div>'+btn('settings',model()+(config.mode==='member'?' · Astra':'')+icon('chevron-right',13),'chip')+'</div><div class="inner">'+draftCard()+picker()+'<div class="hero"><h2>拍下试卷，逐题批改</h2><p class="quiet">不用准备答案，点开错题看讲解</p>'+scene()+'<div class="actions">'+btn('photo',icon('camera',21)+'拍照批改','mainbtn camera')+btn('album',icon('images',19)+'相册选取','altbtn')+'</div></div>'+(docs.length?'<div class="section"><h3>最近批改</h3>'+btn('history','查看全部'+icon('chevron-right',14),'textbtn')+'</div>'+hist(docs[0]):'<div class="section"><h3>拍卷小提示</h3></div>'+line('tips','一张照片也能批改',config.mode==='free'?'免费核对基础题，整卷讲解可启用在线模型':'拍全题目和作答，支持两栏和三栏拆分','scan-text'))+'<div class="footnote">'+icon('smartphone',14)+'历史记录仅保存在本机浏览器</div></div>'}

function notify(t){clearTimeout(toastTimer);$('toast').textContent=t;$('toast').hidden=false;toastTimer=setTimeout(()=>$('toast').hidden=true,3800)}
function ask(title,text,ok='确定',cancel='取消'){
 const dlg=$('modal')
 dlg.innerHTML='<h3>'+safe(title)+'</h3><p>'+safe(text)+'</p><form method="dialog" class="actions">'+(cancel?'<button class="altbtn" value="cancel">'+safe(cancel)+'</button>':'')+'<button class="mainbtn" value="yes">'+safe(ok)+'</button></form>'
 dlg.returnValue='';dlg.showModal()
 return new Promise(resolve=>{
  dlg.onclose=()=>{
   if(dlg.open)return // Ignore a queued close event from the preceding progress dialog.
   dlg.onclose=null
   resolve(dlg.returnValue==='yes')
  }
 })
}

const endpoints=['https://libo-luo.w7s.io','https://libo-luo.w7s.cloud'].map(host=>host+'/xiaojuan-family/api/sealed')
let preferred=0
const familyHash='d72d9d8a6265ab741987bb6d4b7f213b94b59f93a6b22907df4974a3e275d1d9'
let returnModel='',family='',vault
const encoder=new TextEncoder()
const sha=async v=>[...new Uint8Array(await crypto.subtle.digest('SHA-256',encoder.encode(v)))].map(n=>n.toString(16).padStart(2,'0')).join('')
const lockKey=()=>crypto.subtle.importKey('raw',Uint8Array.from(family.match(/../g),n=>parseInt(n,16)),'AES-GCM',false,['encrypt','decrypt'])
function getValue(k){try{return localStorage.getItem('xj1-'+k)}catch{return null}}
function putValue(k,v){try{localStorage.setItem('xj1-'+k,v)}catch{notify('浏览器限制了保存，设置仅在本次打开时有效。')}}
async function persistConfig(){
 const iv=crypto.getRandomValues(new Uint8Array(12))
 const data=await crypto.subtle.encrypt({name:'AES-GCM',iv},await lockKey(),encoder.encode(JSON.stringify(vault)))
 putValue('cfg',JSON.stringify([[...iv],[...new Uint8Array(data)]]))
}
async function authorize(pass){
 const secret=String(pass||'').trim().split('#invite=').pop()
 if(!secret||await sha(secret)!==familyHash)throw Object.assign(Error('请使用完整的家庭专属链接打开。'),{login:true})
 family=secret;putValue('open',secret)
 if(!vault){
  vault={mode:'free'}
  try{
   const [iv,bytes]=JSON.parse(getValue('cfg'))
   vault=JSON.parse(new TextDecoder().decode(await crypto.subtle.decrypt({name:'AES-GCM',iv:new Uint8Array(iv)},await lockKey(),new Uint8Array(bytes))))
  }catch{}
 }
}
function profile(){
 return {mode:vault.mode,member:!!vault.member,available:true,memberName:'gpt-6.3-astra',custom:vault.custom?{base:vault.custom.base,model:vault.custom.model}:null,free:'轻量批改 · 本机',freeReady:true,failures:vault.failures||0,remaining:Math.max(0,Math.ceil(((vault.until||0)-Date.now())/1000))}
}

async function withTimeout(url,options,ms,consume=res=>res){
 const controller=typeof AbortController==='function'?new AbortController():null
 let timer
 try{
  const deadline=new Promise((_,reject)=>{
   timer=setTimeout(()=>{reject(Object.assign(Error('连接超时'),{name:'TimeoutError'}));controller?.abort()},ms)
  })
  const request=fetch(url,controller?{...options,signal:controller.signal}:options).then(consume)
  return await Promise.race([request,deadline])
 }finally{clearTimeout(timer)}
}
async function cloud(op,data){
 const {envelope}=await import('./sealed.js?v=1.2')
 const {body,read}=await envelope(family,vault.member||'',op,data)
 const check=op==='state',verify=op==='member'
 const timeout=check?9000:verify?18000:['read','mark'].includes(op)?135000:235000
 const send=index=>withTimeout(endpoints[index],{method:'POST',credentials:'omit',redirect:'error',referrerPolicy:'no-referrer',headers:{'Content-Type':'application/octet-stream'},body},timeout,async response=>{
  if(!response.ok)throw Error('HTTP '+response.status)
  const {status,value}=await read(await response.arrayBuffer())
  if(!Number.isInteger(status)||!value||typeof value!=='object')throw Error('invalid')
  return {status,value,index}
 })
 // Both hosts share a database. Reuse the original packet on a network failure.
 // Only read-only connectivity checks run in parallel.
 let result
 try{
  if(check){
   result=await Promise.any(endpoints.map((_,index)=>send(index)))
  }else{
   const first=preferred
   try{result=await send(first)}
   catch(e){
    if(e.name==='TimeoutError'||navigator.onLine===false)throw e
    result=await send(1-first)
   }
  }
 }catch(e){
  const why=navigator.onLine===false?'设备处于离线状态。':e.name==='TimeoutError'?'连接超时。':'当前网络无法连接会员服务。'
  throw Error(why+(verify?'未收到验证结果，请先检查连接。':check?'请稍后再次检查。':'请稍后再试。'))
 }
 preferred=result.index
 const {status,value}=result
 if(status!==200||value.error)throw Error(value.error||'会员服务暂时不可用。')
 if((check||verify)&&(!Number.isInteger(value.remaining)||!Number.isInteger(value.failures)||verify&&(typeof value.ok!=='boolean'||value.ok&&!value.token)))throw Error('会员验证响应异常，请重新检查连接。')
 return value
}
let checking=false
function netMessage(t,ok=false){
 const el=$('net-info')
 if(!el)return
 el.textContent=t;el.className=ok?'note':'tip'
}
async function connectionCheck(code=''){
 if(checking)return
 checking=true
 const check=$('check-network'),input=$('sq-code')
 const samePage=()=>check&&check===$('check-network')
 if(check)check.disabled=true
 if(input)input.readOnly=true
 tick()
 netMessage('正在检查连接…')
 let sent=false
 try{
  const result=await cloud('state',{})
  if(!samePage())return
  vault.failures=result.failures;vault.until=result.remaining?Date.now()+result.remaining*1000:0
  await persistConfig();setConfig(profile());tick()
  if(!samePage())return
  if(!code||result.remaining){
   netMessage('会员验证服务连接正常。'+(result.remaining?'请等待锁定结束。':'未提交会员码。'),true)
   return
  }
  sent=true;netMessage('连接正常，正在验证…',true)
  const response=await api('member',{code})
  setConfig(response)
  if(!samePage())return
  render()
  if(response.ok)notify('会员模型已设为默认')
 }catch(e){
  recordIssue(sent?'member':'state',e)
  if(samePage())netMessage(e.message+(sent?'':' 本次未提交会员码，不计入错误次数。'))
 }finally{
  checking=false
  if(check)check.disabled=false
  if(input)input.readOnly=false
  tick()
 }
}
function refreshLock(){
 // A saved lock counts down locally. Check the server again before submitting a code.
 if(vault.until&&vault.until<=Date.now()){vault.failures=0;vault.until=0;setConfig(profile())}
}
async function free(op,body){
 const box=$('modal').querySelector('p')
 if(box)box.textContent=op==='grade'||op==='recapture'?'首次识别自动加载约 13 MB，试卷留在本机。':'正在检查本题…'
 const lite=await import('./lite.js?v=1.4')
 return lite.run(op,body,progress)
}
async function direct(op,data,custom){
 const {teach,system,readJSON}=await import('./learn.js?v=1.4')
 let target
 try{target=new URL(custom.base)}catch{throw Error('请输入完整的 HTTPS 接口地址。')}
 if(target.protocol!=='https:'||target.username||target.password||target.hash||target.search)throw Error('请使用不带密钥和参数的 HTTPS 地址。')
 if(target.pathname==='/')target.pathname='/v1'
 target.pathname=target.pathname.replace(/\/+$/,'')
 if(!target.pathname.endsWith('/chat/completions'))target.pathname+='/chat/completions'
 const run=async(prompt,image,max_tokens)=>{
  const content=image?[{type:'image_url',image_url:{url:image}},{type:'text',text:prompt}]:prompt
  return withTimeout(target,{method:'POST',headers:{'Content-Type':'application/json',Authorization:'Bearer '+custom.key},credentials:'omit',redirect:'error',referrerPolicy:'no-referrer',body:JSON.stringify({model:custom.model,messages:[{role:'system',content:system},{role:'user',content}],max_tokens,stream:false})},170000,async response=>{
   if(!response.ok)throw Error(({401:'密钥无效。',402:'模型账户余额不足。',429:'模型限流或额度不足。'})[response.status]||'模型调用未成功，请检查接口。')
   return (await response.json()).choices?.[0]?.message?.content
  })
 }
 if(op==='setup'){
  const value=readJSON(await run('读取图片中的数字，返回 JSON，字段 number 为读到的数字。',data.probe,300))
  if(String(value.number)!==data.check)throw Error('没有正确识别测试图，原设置保留。')
  return {ok:true}
 }
 return {...await teach(op,data,run),mode:'custom',model:custom.model}
}
async function api(op,data={}){
 if(op==='login')return authorize(data.pass)
 if(!family)await authorize(getValue('open'))
 if(op==='state')return profile()
 if(op==='member'){
  const a=await cloud(op,data)
  vault.failures=a.failures;vault.until=Date.now()+a.remaining*1000
  if(a.ok){vault.member=a.token;vault.mode='member'}
  await persistConfig();return {...profile(),ok:a.ok}
 }
 if(op==='switch'){
  if(data.mode!=='free'&&!vault[data.mode])throw Error('请先配置此模型。')
  vault.mode=data.mode;await persistConfig();return profile()
 }
 if(op==='forget'){delete vault.custom;if(vault.mode==='custom')vault.mode='free';await persistConfig();return profile()}
 if(op==='setup'){
  const {base,model,key,probe,check}=data
  const custom={base,model,key}
  try{await direct(op,{probe,check},custom)}
  catch(e){
   if(!(e instanceof TypeError))throw e
   idle()
   if(!await ask('浏览器直连失败','是否通过家庭模型服务转发测试？服务会收到接口地址、密钥和随机测试图。若测试通过，后续调用也会通过它转发。','转发测试','取消'))throw Error('原设置已保留。')
   waitFor('正在测试图片识别')
   await cloud(op,{mode:'custom',custom,probe,check});custom.proxy=true
  }
  vault.custom=custom;vault.mode='custom';await persistConfig();return profile()
 }
 if(data.mode==='free')return free(op,data)
 try{
  if(data.mode==='member')return await cloud(op,data)
  if(data.mode==='custom'&&vault.custom)return await (vault.custom.proxy?cloud(op,{...data,custom:vault.custom}):direct(op,data,vault.custom))
  throw Error('请重新选择模型。')
 }catch(e){throw Object.assign(Error(e instanceof TypeError?'网络异常，请检查接口或网络。':e.message),{switchable:true})}
}


function progress(t){
 const el=$('step')
 if(el)el.textContent=t
}
function waitFor(title){
 busy=true;$('modal').innerHTML='<div class="waiting"><div class="spinner"></div><h3>'+safe(title)+'</h3><p class="quiet" id="step" role="status">请保持页面打开</p><span class="timer" id="elapsed">已用 0 秒</span></div>';$('modal').showModal()
 const started=Date.now();clearInterval(clockTimer)
 clockTimer=setInterval(()=>{if($('elapsed'))$('elapsed').textContent='已用 '+Math.floor((Date.now()-started)/1000)+' 秒'},1000)
}
function idle(){clearInterval(clockTimer);busy=false;$('modal').close()}
$('modal').addEventListener('cancel',e=>{if(busy)e.preventDefault()})
const routeId=()=>sha(config.mode==='custom'?config.custom.base:config.mode)
async function request(op,data,title,context=doc,pg=null){

 const payload={grade:context.grade,subject:context.subject,...data,mode:config.mode}
 waitFor(title)
 try{
  if(op==='grade'&&config.mode!=='free'){
   const currentPage=pg||{image:data.image}
   const info={...context,mode:config.mode,model:detailModel(),route:await routeId()}
   return await gradeOnline(currentPage,info,(action,part)=>api(action,{...info,...part}),progress,pg?checkpoint:async()=>{})
  }
  return await api(op,payload)
 }
 catch(e){
  recordIssue(op,e)
  if(!e.switchable||op==='chat'||op==='review'||op==='mark')throw e
  idle()
  if(!await ask(model()+'调用失败',e.message+(pg?.progress?.rows?' 已保留识别结果，稍后可继续。':'')+' 也可以仅本次改用免费版核对基础题，默认模型不变。','用免费版',pg?'稍后继续':'取消'))return null

  waitFor('正在使用免费模型')
  return await api(op,{...payload,mode:'free'})
 }finally{idle()}
}
async function localDb(){
 db=await new Promise((resolve,reject)=>{
  const req=indexedDB.open('xiaojuan-v1',1)
  req.onupgradeneeded=()=>req.result.createObjectStore('papers',{keyPath:'id'})
  req.onsuccess=()=>resolve(req.result);req.onerror=()=>reject(req.error)
 })
 // Read one paper at a time. Keep the original photos in IndexedDB until opened.
 const papers=await new Promise((resolve,reject)=>{
  const list=[],req=db.transaction('papers').objectStore('papers').openCursor()
  req.onerror=()=>reject(req.error)
  req.onsuccess=()=>{
   const cursor=req.result
   if(!cursor)return resolve(list)
   const d=cursor.value
   for(const pg of d.pages){delete pg.image;for(const item of pg.items)delete item.retake}
   list.push(d);cursor.continue()
  }
 })
 docs=papers.sort((a,b)=>b.created-a.created)
}
async function loadPaper(d){
 if(d.pages[0]?.image)return d
 const stored=await transact('get',d.id)
 if(!stored)throw Error('这份记录已在其他页面删除，请刷新后重试。')
 Object.assign(d,stored)
 return d
}
function transact(method,data){
 return new Promise((resolve,reject)=>{
  const tx=db.transaction('papers',method==='get'?'readonly':'readwrite'),table=tx.objectStore('papers')
  const r=table[method](data)
  tx.oncomplete=()=>resolve(r.result);tx.onabort=tx.onerror=()=>reject(tx.error||Error('存储失败'))
 })
}
async function save(){
 try{
  if(!doc.pages.every(pg=>pg.image))throw Error('缺少原卷')
  const stored={...doc};delete stored.unsaved
  await transact('put',stored);delete doc.unsaved
 }catch{doc.unsaved=true;notify('本机存储空间不足或不可用，请先截图保存。')}
}
async function decode(url){const im=new Image();im.src=url;try{await im.decode()}catch{throw Error('无法打开照片，请使用 JPG、PNG 或手机截图。')}return im}
function canvas(w,h){
 const c=document.createElement('canvas');c.width=Math.round(w);c.height=Math.round(h)
 const ctx=c.getContext('2d');ctx.fillStyle='#fff';ctx.fillRect(0,0,w,h);return [c,ctx]
}
function jpg(c){return c.toDataURL('image/jpeg',.91)}
async function prepare(file){
 const url=URL.createObjectURL(file)
 try{
  const im=await decode(url),scale=Math.min(1,2240/Math.max(im.width,im.height)),[c,ctx]=canvas(im.width*scale,im.height*scale)
  ctx.drawImage(im,0,0,c.width,c.height);return jpg(c)
 }finally{URL.revokeObjectURL(url)}
}
async function crop(url,box,margin=0){
 const im=await decode(url),[l,t,r,b]=box,x=Math.max(0,l-margin)*im.width/1000,y=Math.max(0,t-margin)*im.height/1000
 const [c,ctx]=canvas(Math.min(1000,r+margin)*im.width/1000-x,Math.min(1000,b+margin)*im.height/1000-y)
 ctx.drawImage(im,-x,-y);return jpg(c)
}
let lastSplit=null
async function splitPhoto(count){
 if(count!==2&&count!==3)return
 const original=pics[p]
 busy=true
 try{
  const im=await decode(original.image)
  if(im.width<count)throw Error('照片太窄，请换一张清晰的试卷照片。')
  // Round shared edges, so an odd width never drops or duplicates a pixel.
  const parts=[]
  for(let i=0;i<count;i++){
   const x=Math.round(i*im.width/count),w=Math.round((i+1)*im.width/count)-x
   const [c,ctx]=canvas(w,im.height)
   ctx.drawImage(im,x,0,w,im.height,0,0,w,im.height)
   parts.push({image:jpg(c)})
  }
  lastSplit={original,start:p,count}
  pics.splice(p,1,...parts)
  await checkpoint();render()
 }finally{busy=false}
}
function splitButton(count){
 const lines=count===2?'M12 3v18':'M9 3v18M15 3v18'
 const glyph='<svg aria-hidden="true" width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><rect x="3" y="3" width="18" height="18" rx="2"/><path d="'+lines+'"/></svg>'
 return btn('split:'+count,glyph+'分'+count+'栏','textbtn')
}
async function rotate(dir){
 const im=await decode(pics[p].image),[c,ctx]=canvas(im.height,im.width)
 ctx.translate(c.width/2,c.height/2);ctx.rotate(dir*Math.PI/2);ctx.drawImage(im,-im.width/2,-im.height/2)
 pics[p]={image:jpg(c)};render()
}
function pager(n){
 return n<=1?'':'<div class="tabs">'+Array.from({length:n},(_,i)=>btn('pg:'+i,'第 '+(i+1)+' 页',i===p?'on':'')).join('')+'</div>'
}
async function refreshDraft(){
 try{
  draft=await latestDraft()
  if(draft&&docs.some(d=>d.id===draft.id&&!d.unsaved)){
   await removeDraft(draft.id)
   draft=await latestDraft()
  }
 }catch{draft=null}
}
let draftSaved=false
async function checkpoint(){
 if(!job)return
 job.grade=g+1;job.subject=subjectChoice();job.pages=pics
 try{
  await storeDraft(job)
  draft=job;draftSaved=true
 }catch{draftSaved=false}
}
async function selectClass(nextGrade,nextSubject){
 if(nextGrade===g&&nextSubject===subject)return
 if(pics.some(pg=>pg.items||pg.progress?.done||nextGrade!==g&&pg.progress?.rows)){
  if(!await ask('更改年级或学科？','原照片保留，已经批过的部分需要按新选择重新批改。','更改'))return render()
  pics=pics.map(pg=>({image:pg.image}))
 }
 if(lastSplit)lastSplit.original={image:lastSplit.original.image}
 g=nextGrade;subject=nextSubject;pref()
 await checkpoint();render()
}
function preview(){
 const currentPage=pics[p],finished=pics.filter(pg=>pg.items).length
 const progress=currentPage.progress
 const summary=currentPage.items?'本页已完成，继续时将跳过':progress?.done?'本页已核对 '+progress.done.filter(Boolean).length+' / '+progress.rows.length+' 题':'请确认文字朝上、题目完整'
 const partial=finished||pics.some(pg=>pg.progress?.rows)
 return page('确认试卷','home',picker()+pager(pics.length)+
 '<div class="row"><span class="quiet">'+summary+'</span>'+small('more','添加照片','plus')+'</div>'+
 '<img class="preview" alt="第 '+(p+1)+' 页预览" src="'+currentPage.image+'"><div class="row tools">'+small('left','左转','rotate-ccw')+small('right','右转','rotate-cw')+splitButton(2)+splitButton(3)+small('remove','移除','trash-2')+'</div>'+
 (lastSplit?'<div class="hintRow"><span>已从左到右拆成 '+lastSplit.count+' 页</span>'+small('undoSplit','撤销拆分')+'</div>':'<p class="quiet">单页直接批改。多栏试卷请先转正，再按栏数等宽拆分。</p>')+
 (job?note(draftSaved?'进度已保存在本机。可以稍后继续。':'进度暂时无法保存，请保持页面打开。'):'')+
 main('grade',finished===pics.length?'查看批改结果':(partial?'继续批改 · 剩余 ':'开始批改 · ')+(pics.length-finished)+' 页','scan-line')+
 small('chooseModel','当前使用'+model()+'，点此更换','settings')+
 '<p class="quiet">'+(config.mode==='free'?'本机核对基础算式、部分词汇和古诗。首次自动加载约 13 MB。':'照片会发送至所选模型，请先遮住姓名和学校。调用可能按量计费。')+(job?'':'开始批改后，进度和记录会保存在本机。')+'</p>')
}
async function grade(){
 lastSplit=null
 if(!job)job={id:Date.now()+'-'+uid(),pages:pics}
 const context={grade:g+1,subject:names[subject]||pics.find(pg=>names.includes(pg.subject))?.subject||'自动'}
 busy=true
 await checkpoint()
 try{
  for(let i=0;i<pics.length;i++){
   const pg=pics[i]
   if(pg.items)continue
   p=i;render()
   if(pg.progress?.rows&&(pg.progress.mode!==config.mode||pg.progress.model!==detailModel()||pg.progress.route!==await routeId())){
    if(!await ask('更换模型继续？','本页已识别部分题目。切换后会用新模型重新批改本页，已完成的其他页保留。','继续'))return
    delete pg.progress
   }
   const res=await request('grade',{image:pg.image},'正在批改第 '+(i+1)+' / '+pics.length+' 页',context,pg)
   if(!res)return
   busy=true
   if(context.subject==='自动')context.subject=res.subject
   if(!names.includes(context.subject))throw Error('无法确定学科，请在照片上方指定学科后继续。')
   Object.assign(pg,res,{subject:context.subject});delete pg.progress
   await checkpoint()
  }
  doc={...context,id:job.id,created:Date.now(),pages:pics}
  docs.unshift(doc);pics=[];await save()
  if(!doc.unsaved)await removeDraft(job.id).catch(()=>{})
  job=null;await refreshDraft();openDoc(doc,'home')
 }finally{
  busy=false
  if(view==='preview')render()
 }
}
function uid(){return [...crypto.getRandomValues(new Uint32Array(4))].join('-')}
function openDoc(d,where){reviewPath=null;doc=d;p=0;filter=-1;showMarks=true;zoom=false;resultsBack=where;go('result')}
function marks(items){
 const occupied=[]
 return items.map((r,i)=>{
  if(!r.box||filter>=0&&r.status!==filter)return ''
  const [l,t,right,b]=r.box
  let x=Math.min(955,Math.max(45,right+55)),y=Math.min(966,Math.max(34,(t+b)/2))
  while(occupied.some(([a,z])=>Math.abs(a-x)<68&&Math.abs(z-y)<49)&&x>100)x-=70
  occupied.push([x,y])
  return btn('q:'+i,symbols[r.status],'pin pin'+r.status,'aria-label="'+safe(r.no)+' '+labels[r.status]+'" style="left:'+x/10+'%;top:'+y/10+'%"')
 }).join('')
}
function qline(r,action,meta=''){
 return btn(action,'<strong class="c'+r.status+'">'+symbols[r.status]+'</strong><span class="mid"><b>'+safe(r.no)+'　'+safe(r.q.slice(0,66))+(r.q.length>66?'…':'')+'</b><small>'+meta+'<span class="c'+r.status+'">'+labels[r.status]+'</span> · '+safe(r.skill)+(r.mastered?' · 已掌握':'')+'</small>'+(wrong(r)&&r.answer?'<span class="answerHint">参考答案　'+safe(r.answer.slice(0,55))+(r.answer.length>55?'…':'')+'</span>':'')+'</span>'+icon('chevron-right',15),'line qline')
}
function locations(filterBy){
 const path=[]
 doc.pages.forEach((pg,j)=>pg.items.forEach((r,i)=>{
  if(filterBy(r))path.push({j,i})
 }))
 return path
}
function quickReview(){
 const all=rows(doc),n=all.filter(wrong).length,t=all.filter(r=>r.status===3).length
 if(!n&&!t)return ''
 return '<div class="actions shortcuts">'+(n?btn('path:mistakes',(all.some(r=>r.status===2)?'错题和部分正确 · ':'回看错题 · ')+n+icon('chevron-right',16),'reviewBad'):'')+
 (t?btn('path:pending','待确认 · '+t+icon('chevron-right',16),'reviewMaybe'):'')+'</div>'
}
function startPath(type){
 const path=locations(type==='pending'?r=>r.status===3:wrong)
 if(!path.length)return
 reviewPath={type,path,at:0}
 origin='result';filter=-1
 showStep(0)
}
function showStep(at){
 reviewPath.at=at
 const ref=reviewPath.path[at]
 p=ref.j;qi=ref.i;go('detail')
}
function nextNav(){
 if(reviewPath){
  const {at,path,type}=reviewPath
  return '<div class="row pathNav">'+(at?small('step:'+(at-1),'上一题','chevron-left'):'<span></span>')+
   '<b>'+(type==='pending'?'待确认':'错题回看')+' '+(at+1)+' / '+path.length+'</b>'+
   (at+1<path.length?btn('step:'+(at+1),'下一题'+icon('chevron-right',16),'textbtn'):small('result','完成回看'))+'</div>'
 }
 const indices=doc.pages[p].items.map((r,i)=>filter<0||r.status===filter?i:-1).filter(i=>i>=0)
 const next=indices.find(i=>i>qi),prev=indices.filter(i=>i<qi).pop()
 return '<div class="row">'+(prev!=null?small('q:'+prev,'上一题','chevron-left'):'<span></span>')+(next!=null?btn('q:'+next,'下一题'+icon('chevron-right',16),'textbtn'):'')+'</div>'
}
function result(){
 const pg=doc.pages[p],arr=pg.items,all=rows(doc)
 const list=arr.map((r,i)=>filter<0||r.status===filter?qline(r,'q:'+i):'').join('')
 return page('批改结果',resultsBack,'<div class="row"><h3>'+caption(doc)+'</h3><span class="quiet">共 '+doc.pages.length+' 页 · 识别 '+all.length+' 题</span></div>'+info(all)+quickReview()+pager(doc.pages.length)+
 '<div class="row"><h3>原卷批注</h3><div class="flex">'+small('marks',showMarks?'看原图':'看批注')+small('zoom',zoom?'缩小':'放大','zoom-in')+'</div></div>'+
 '<div class="scroll"><div class="annotated '+(zoom?'big':'')+'"><img alt="原试卷" src="'+pg.image+'">'+(showMarks?marks(arr):'')+'</div></div>'+
 '<p class="quiet">点标记或题目看讲解。'+(arr.some(x=>!x.box)?'未定位的题在下方列出。':'')+'本页由 '+safe(pg.model)+' 批改。</p>'+
 (pg.mode==='free'?'<div class="hintRow"><span>轻量版可能漏题</span>'+small('regrade','在线重批本页','refresh-cw')+'</div>':'')+
 '<div class="row"><h3>本页 '+arr.length+' 题</h3>'+small('add','补录漏题','plus')+'</div>'+
 '<div class="tabs filters">'+['全部',...labels].map((s,j)=>btn('filter:'+ (j-1),s,filter===j-1?'on':'','aria-pressed="'+(filter===j-1)+'"')).join('')+'</div>'+
 (list||note('本页暂无这类题目。'))+
 '<div class="row">'+small('home','再批一份','camera')+small('delete','删除整份记录','trash-2')+'</div>')
}
function pendingView(row){
 if(row.missing||row.q==='题干未识别')return {...row,answer:'',why:row.missing||'没有读到题干。请补充题目或重拍这一题。'}
 const local=reference(doc.subject,row.q)
 // Older papers may have no answer, or a generic review reminder in place of the explanation.
 const oldReminder=/^请对照照片核对题目和作答|^作答看不清或题目不完整|^本机无法可靠核对/.test(row.why||'')
 if(local&&(!row.answer||oldReminder&&local.answer===row.answer))return {...row,...local}
 if(oldReminder)return {...row,why:row.answer?'原记录只保存了参考答案。':'原记录没有保存参考答案。'}
 return row
}
function pendingExplanation(row){
 const r=pendingView(row)
 const answer=r.answer?'<div><span class="label">参考答案</span><div class="correct">'+safe(r.answer)+'</div></div>':''
 return panel('<div class="row"><b class="c3">? 待确认 · 题号 '+safe(r.no)+'</b><span class="smalltag">'+safe(r.skill||'待核对')+'</span></div>'+
  '<div><span class="label">识别到的题目</span><h3>'+safe(r.q)+'</h3></div>'+
  '<div><span class="label">识别到的作答</span><p>'+safe(r.student||'未能辨认')+'</p></div>'+answer+
  '<div class="comment"><b>'+(r.answer?'解题讲解':'暂时无法给出答案')+'</b><p>'+safe(r.why||'缺少解题条件，请补充题目。')+'</p></div>'+
  (r.answer?'<p class="quiet">答案按识别到的题目给出。作答暂不判对错，不计入错题本。</p>':''))
}
async function solvePending(){
 const r=current()
 if(r.status!==3||r.missing||r.q==='题干未识别'||pendingView(r).answer)return
 if(config.mode==='free'){returnModel='detail';modeTab='member';refreshLock();return go('settings')}
 const response=await request('mark',{rows:[{q:r.q,no:r.no,student:'',unclear:true}]},'正在解答本题')
 const solution=response?.items?.[0]
 if(!solution)return
 Object.assign(r,{answer:solution.answer,why:solution.why,skill:solution.skill,updatedBy:response.model})
 await save();render()
}
function explanation(r){
 if(r.status===3)return pendingExplanation(r)
 return panel('<div class="row"><b class="c'+r.status+'">'+symbols[r.status]+' '+labels[r.status]+'</b><span class="smalltag">'+safe(r.skill)+'</span></div><h3>'+safe(r.no)+'　'+safe(r.q)+'</h3><div><span class="label">孩子的作答</span><p>'+safe(r.student||'未识别')+'</p></div>'+
 (r.answer?'<div><span class="label">参考答案</span><div class="correct">'+safe(r.answer)+'</div></div>':'')+'<div class="comment"><b>解题讲解</b><p>'+safe(r.why)+'</p></div>')
}
function detail(){
 const r=current()
 const canSolve=r.status===3&&!r.missing&&r.q!=='题干未识别'&&!pendingView(r).answer
 return page('逐题讲解',origin,'<div class="row"><span class="quiet">'+caption(doc)+' · 第 '+(p+1)+' 页</span>'+small('result','回看原卷','image')+'</div><div id="crop"></div>'+explanation(r)+
 (canSolve?main('solve',config.mode==='free'?'选择在线模型解答':'在线解答本题','sparkles')+note(config.mode==='free'?'这道题超出了本机解答范围。':'仅发送本题题干，可能按量计费。作答继续保留为待确认。'):'')+
 '<div class="actions">'+btn('edit','修正识别','altbtn')+btn('retake','局部重拍','altbtn')+btn('review','二次复核','altbtn')+'</div>'+small('localpic','从相册补充本题照片','images')+
 (r.status===3?'':'<div class="actions">'+btn('chat',icon('messages-square')+'AI 追问讲解','mainbtn')+btn('practice',icon('sparkles')+'举一反三','altbtn')+'</div>')+
 (wrong(r)?small('master',r.mastered?'恢复为待练习':'标为已掌握','circle-check'):'')+
 (r.updatedBy?'<span class="quiet">上次复核或修正使用 '+safe(r.updatedBy)+'</span>':'')+
 nextNav())
}
function edit(add=false){
 const r=add?{}:current()
 return page(add?'补录漏题':'修正识别',add?'result':'detail','<div id="crop"></div>'+panel(field('num','题号',r.no||'补录')+area('stem','完整题目',r.q,'填入题目和必要条件',4)+area('student','孩子的原始作答',r.student,'空白请填“未作答”')+main('correct','确认并批改本题'))+note('只更新这一题，原卷照片保持不变。'))
}
async function single(op,image){
 const add=view==='add',r=add?{}:current(),args={q:r.q,student:r.student,no:r.no,unclear:r.unclear}
 if(op==='correct')Object.assign(args,{q:$('stem').value.trim(),student:$('student').value.trim(),no:$('num').value.trim()||'补录',unclear:false})
 if(op==='review'&&(r.unclear||!r.student)&&!r.retake&&!r.box)return notify('这道题没有可复核的局部照片，请先修正识别或局部重拍。')
 if(op==='review')image=r.retake||(r.box?await crop(doc.pages[p].image,r.box,25):null)
 if(image)args.image=image
 const data=await request(op,args,op==='review'?'正在独立复核':'正在核对本题')
 if(!data)return
 const next={...data.items[0],box:r.box||null,no:args.no,retake:op==='recapture'?image:r.retake,updatedBy:data.model}
 if(op==='review'||op==='recapture'){confirmReview=next;return go('compare')}
 if(add){reviewPath=null;qi=doc.pages[p].items.push(next)-1;origin='result'}else doc.pages[p].items[qi]=next
 await save();go('detail')
}


function chat(){
 const r=current()
 return page('AI 追问讲解','detail',panel('<h3>'+safe(r.q)+'</h3><p>'+safe(r.why)+'</p>')+(r.history||[]).map(m=>'<div class="bubble '+(m.role==='user'?'me':'')+'"><b>'+(m.role==='user'?'我':'小卷老师')+'</b><p>'+safe(m.text)+'</p></div>').join('')+
 '<div class="tabs">'+['换个简单的讲法','我错在哪里？','先给我一点提示'].map((s,i)=>btn('suggest:'+i,s)).join('')+'</div>'+area('ask','继续问这道题','','输入你的问题',2)+main('send','发送问题','messages-square')+'<div class="quiet">使用 '+safe(detailModel())+'，最近三轮对话会随本题一起发送。</div>')
}
async function send(){
 const ask=$('ask').value.trim(),r=current()
 if(!ask)return notify('请输入问题')
 if(ask.length>450)return notify('请把问题缩短到 450 字以内。')
 const res=await request('chat',{ask,history:r.history,questions:[contextOf(r)]},'正在准备讲解')
 if(!res)return
 ;(r.history??=[]).push({role:'user',text:ask},{role:'assistant',text:res.reply})
 await save();render();$('ask').scrollIntoView({block:'end'})
}
function contextOf({q,student,answer,skill}){return {q,student,answer,skill}}
function select(id,list,val,all){
 return '<select class="field" aria-label="'+all+'" id="'+id+'">'+(all.startsWith('全部')?'<option value="-1">'+all+'</option>':'')+list.map((s,i)=>'<option value="'+i+'" '+(i===val?'selected':'')+'>'+s+'</option>').join('')+'</select>'
}
function gather(){
 return docs.filter(d=>(pinnedGrade<0||d.grade===pinnedGrade+1)&&(pinnedSubject<0||d.subject===names[pinnedSubject])).flatMap(d=>d.pages.flatMap((pg,j)=>pg.items.map((r,i)=>({d,j,i,r}))))
}
function book(){
 const all=gather()
 refs=all.filter(o=>wrong(o.r)&&(bookView==='all'||!!o.r.mastered===(bookView==='done')))
 const errors=all.filter(o=>wrong(o.r))
 const controls='<div class="row">'+select('bg',grades,pinnedGrade,'全部年级')+select('bs',names,pinnedSubject,'全部学科')+'</div>'
 const list=refs.map(({d,r},i)=>qline(r,'bookq:'+i,caption(d)+' · ')).join('')
 return page('自动错题本','home',controls+(errors.length?line('weak','学习薄弱点分析','根据 '+errors.length+' 道错题和部分正确的题生成练习','chart-no-axes-column')+'<div class="subjs mode">'+['全部','待练习','已掌握'].map((t,i)=>btn('bv:'+['all','todo','done'][i],t,bookView===['all','todo','done'][i]?'on':'')).join('')+'</div>'+(list||note('这个分类里还没有题目。')):panel('<h3>这里暂时没有错题</h3><p class="quiet">错误和部分正确的题会自动收录。待确认的题会先留在原卷里。</p>'+alt('home','去批改试卷','camera')))+
 (docs.some(d=>d.exercises?.length)?line('saved','练习记录','回看举一反三和个性化练习卷','notebook-tabs'):''))
}
let groups=[]
function weakness(){
 const pool=gather().filter(({r})=>r.status!==3),map=new Map()
 for(const item of pool){
  const {d,r}=item,k=caption(d)
  if(!map.has(k))map.set(k,{title:k,bySkill:new Map(),sources:[]})
  const a=map.get(k),v=a.bySkill.get(r.skill)||{skill:r.skill,total:0,bad:0,part:0}
  v.total++;if(wrong(r)){v.bad++;v.part+=Number(r.status===2);a.sources.push(item)}
  a.bySkill.set(r.skill,v)
 }
 groups=[...map.values()].filter(a=>a.sources.length)
 return page('学习薄弱点分析','book',note('按年级、学科和知识点统计。错误和部分正确均计入待巩固，待确认不计入。题量少时请结合原题判断。')+
 groups.map((a,i)=>panel('<h3>'+a.title+'</h3>'+[...a.bySkill.values()].filter(v=>v.bad).sort((a,b)=>b.bad-a.bad).map(v=>'<div><div class="row"><b>'+safe(v.skill)+'</b><span class="quiet">'+v.bad+' / '+v.total+' 题待巩固</span></div><div class="bar"><i style="width:'+100*v.bad/v.total+'%"></i></div><span class="small">'+(v.bad-v.part)+' 道错误 · '+v.part+' 道部分正确'+(v.total<3?' · 样本较少':'')+'</span></div>').join('')+
 '<div class="row"><label for="count'+i+'">练习题数</label><select class="field short" id="count'+i+'">'+[3,6,9,12].map(n=>'<option '+(n===6?'selected':'')+'>'+n+'</option>').join('')+'</select></div>'+main('sheet:'+i,'生成个性化练习卷','clipboard-list'))).join(''))
}
async function makePractice(index){
 const sheet=index!=null,sources=sheet?groups[index].sources.slice():[{d:doc,r:current()}]
 if(sheet)sources.sort((a,b)=>groups[index].bySkill.get(b.r.skill).bad-groups[index].bySkill.get(a.r.skill).bad)
 const d=await loadPaper(sources[0].d),n=sheet?Number($('count'+index).value):3
 const res=await request(sheet?'worksheet':'practice',{questions:sources.slice(0,18).map(o=>contextOf(o.r)),count:n},'正在生成 '+n+' 道练习题',d)
 if(!res)return
 doc=d;practiceBack=view;practice={...res,created:Date.now(),title:sheet?'个性化练习卷':'举一反三',expected:n}
 ;(doc.exercises??=[]).unshift(practice);await save();go('practiceView')
}
function practiceView(){
 return page(practice.title,practiceBack,'<div class="row printhead"><h3>'+caption(doc)+' · '+practice.title+'</h3>'+small('print','打印练习卷','printer')+'</div>'+
 '<p class="quiet">共 '+practice.items.length+' 题 · '+today(practice.created)+' · '+safe(practice.model)+'</p>'+
 (practice.items.length!==practice.expected?note('模型返回了 '+practice.items.length+' 道有效题，和预期数量不同。'):'')+
 practice.items.map((v,i)=>panel('<h3>'+(i+1)+'. '+safe(v.q)+'</h3><div class="writing"></div>'+area('pa'+i,'我的作答',v.attempt||'','试着写下答案',2)+small('judge:'+i,'检查答案','circle-check')+(v.feedback?'<div class="comment"><b class="c'+v.feedback.status+'">'+labels[v.feedback.status]+'</b><p>'+safe(v.feedback.why)+'</p></div>':'')+'<details><summary>查看答案和讲解</summary><div class="correct">'+safe(v.answer)+'</div><p>'+safe(v.why)+'</p></details>')).join('')+
 '<p class="quiet noprint">打印时只保留题目和答题空间，参考答案留在本机。</p>')
}
function saved(){
 selectedPaper=docs.flatMap(d=>(d.exercises||[]).map(v=>({d,v}))).sort((a,b)=>b.v.created-a.v.created)
 return page('练习记录','book',selectedPaper.map(({v,d},i)=>line('saved:'+i,caption(d)+' · '+v.title,today(v.created)+' · '+v.items.length+' 题','clipboard-list')).join('')||note('还没有生成练习。'))
}
function recordIssue(action,e){
 const at={member:'会员验证',state:'检查连接',grade:'试卷批改',chat:'追问讲解',review:'单题复核',recapture:'局部重拍',correct:'检查作答',practice:'举一反三',worksheet:'练习卷',setup:'模型配置'}[action]||'页面操作'
 const message=String(e.message||'')
 const kind=[[/超时|Timeout/,'请求超时'],[/余额|额度|限流|频繁/,'模型额度或请求频率'],[/网络|连接|离线|fetch/i,'网络连接'],[/识字组件/,'识字组件加载'],[/密钥|认证|会员码/,'身份验证'],[/模型输出|返回|缺少判卷/,'模型返回不完整'],[/试题|识别|照片/,'题目识别']].find(([test])=>test.test(message))
 lastIssue={at,kind:kind?.[1]||'未完成',time:new Date().toLocaleString('zh-CN')}
 try{sessionStorage.setItem('xj-issue',JSON.stringify(lastIssue))}catch{}
}
function feedback(){
 const summary=['小卷批改 v'+version,'当前模式　'+model(),'网络状态　'+(navigator.onLine===false?'离线':'在线'),'本机记录　'+(db?'可读取':'不可用')].join('\n')
 const event=lastIssue?'\n最近异常　'+lastIssue.at+' · '+lastIssue.kind+'\n发生时间　'+lastIssue.time:'\n本次打开还没有记录到异常。'
 return page('问题反馈','settings',panel('<h3>遇到了什么问题？</h3><p class="quiet">误判或漏题可以直接在批改结果里修正。网络问题可先回到模型设置，点“检查连接”。</p>'+
 area('feedback','问题描述','','例如，批改到第二页时一直在等待。请勿填写姓名、会员码或密钥。',4)+
 '<div class="diagnostic" id="summary">'+safe(summary+event)+'</div>'+main('copy','复制反馈内容','notebook-pen')+
 '<span class="quiet">复制后可粘贴给分享链接的人。不会自动发送，也不会附上试卷、作答、密钥或家庭链接。</span>'))
}
async function copyFeedback(){
 const value=$('feedback').value.trim()
 if(/#invite=|sk-[a-z0-9_-]{8,}|\b\d{6}\b/i.test(value))return notify('请先删掉链接、密钥或可能的会员码')
 const text=[$('summary').innerText,value].filter(Boolean).join('\n')
 try{await navigator.clipboard.writeText(text);notify('已复制，可粘贴到聊天中。')}
 catch{
  $('feedback').value=text;$('feedback').focus();$('feedback').select()
  notify('已选中反馈内容，请长按复制。')
 }
}

function settings(){
 const active=panel('<div class="row"><h3>当前使用</h3><span class="chip">'+model()+'</span></div><p>'+safe(detailModel())+'</p>'+
 (config.mode!=='free'?alt('use:free','切回免费模型'):'<div class="tip">'+(config.freeReady?'支持基础口算和部分语文、英语客观题。首次识别会自动加载约 13 MB。会员或自定义模型无需下载，支持主观题、追问和整卷分析。':'免费模型尚未就绪，请检查在线服务设置。')+'</div>'))
 const switcher='<div class="subjs mode">'+btn('tab:member','会员码',modeTab==='member'?'on':'')+btn('tab:custom','手动配置',modeTab==='custom'?'on':'')+'</div>'
 const checkNetwork='<div class="row"><button id="check-network" type="button" data-go="check-network" class="textbtn">'+icon('refresh-cw',16)+'检查连接</button><span class="quiet">无需输入会员码</span></div><div id="net-info" class="tip" role="status" aria-live="polite"></div>'
 const member=config.member?panel('<h3>会员模型已就绪</h3><span>模型　'+safe(config.memberName)+'</span><p class="quiet">会员密钥由服务端保管。仅在切换到会员模型后才会使用你的额度。</p>'+(config.mode!=='member'?main('use:member','设为默认模型'):'')+checkNetwork):
 panel('<h3>输入会员码</h3><p class="quiet">验证后自动启用 '+safe(config.memberName)+'，调用可能按量计费。</p><form id="sq-form" autocomplete="off"><input id="sq-code" aria-label="输入会员码" placeholder="请输入会员码" type="password" autocomplete="off" inputmode="numeric" class="field digits"><div class="codeMsg c1" role="status" id="lock"></div><button type="submit" id="verify" class="mainbtn full">验证并启用</button></form><span class="quiet">连续输错 3 次，暂停尝试 10 分钟。仍可手动配置模型。</span>'+checkNetwork)
 const custom=panel((config.custom?'<h3>已保存 '+safe(config.custom.model)+'</h3>'+(config.mode!=='custom'?main('use:custom','设为默认模型'):'')+small('forget','移除已存配置'):'')+
 field('base','Base URL',config.custom?.base,'https://…/v1')+field('key','API Key','','请输入密钥','password')+field('model','模型名称',config.custom?.model,'支持图片的模型')+
 '<span class="quiet">密钥加密保存在本机。仅填写你信任的兼容 Chat Completions 的 HTTPS 接口。测试仅发送随机数字图片，可能产生服务商费用。通过后自动设为默认。</span>'+main('setup','测试并设为默认','shield-check'))
 return page('模型设置',returnModel||(pics.length?'preview':'home'),(returnModel&&config.mode!=='free'?main('returnModel','回到试卷','file-check-2'):'')+active+switcher+(modeTab==='member'?member:custom)+note('模型设置在当前浏览器生效。在线批改失败时，可选择仅本次使用免费版。追问和二次复核需要在线模型。')+
 line('tips','使用与隐私','拍照技巧、模型和本机记录','circle-help')+line('feedback','问题反馈','复制问题描述和诊断信息 · v'+version,'messages-square'))
}
function tick(){
 const label=$('lock');if(!label)return
 const left=Math.max(0,Math.ceil((lock-Date.now())/1000))
 if(lock&&!left){lock=0;config.failures=0}
 $('sq-code').disabled=left>0
 $('verify').disabled=checking||left>0
 label.textContent=left?'已锁定，'+Math.floor(left/60)+' 分 '+String(left%60).padStart(2,'0')+' 秒后可重试':config.failures?'会员码有误，还可尝试 '+(3-config.failures)+' 次。':''
}
function setConfig(c){config=c;lock=config.remaining?Date.now()+config.remaining*1000:0}
async function setup(){
 const key=$('key').value.trim(),model=$('model').value.trim(),base=$('base').value.trim()
 if(!key||!base||!model)return notify('请填写地址、密钥和模型名称')
 const check=String(1000+crypto.getRandomValues(new Uint16Array(1))[0]%9000),[c,ctx]=canvas(340,170)
 ctx.font='bold 82px sans-serif';ctx.fillStyle='#101010';ctx.textAlign='center';ctx.fillText(check,170,115)
 waitFor('正在测试图片识别')
 try{setConfig(await api('setup',{key,base,model,check,probe:c.toDataURL()}));render();notify('已设为默认模型')}finally{idle()}
}
function tips(){
 return page('使用与隐私',oldView||'home',panel('<h3>一张试卷怎么拍？</h3><p>每份试卷按同一学科批改，默认根据首页识别，可在预览时手动指定。把试卷铺平，避开阴影，四个角都拍进去。左右排版的试卷先转正，点“分2栏”或“分3栏”，当前照片会从左到右等宽拆成对应页数。拆分后检查题目是否完整，切到文字时可点“撤销拆分”。题目密集时可以分段拍，按顺序加到同一份试卷。</p><h3>发现看错的字怎么办？</h3><p>点原卷批注，选择“修正识别”或“局部重拍”。待确认题可直接看识别结果、参考答案和讲解。若题干缺少必要条件，可补拍这一题。漏掉的题可在结果页补录。AI 可能误读或判错，尤其是手写作文、图形和涂改题，请对照原卷确认。</p><h3>如何巩固？</h3><p>打开错题本，按学科看薄弱点，生成练习卷。点开单题可继续追问或举一反三。</p><h3>照片和记录在哪里？</h3><p>免费模式在本机识别和核对基础题，暂不支持的题会标记为待确认。会员和自定义模型会接收对应的照片和问题，家庭批改服务运行在 W7S，传输时加密，应用不在服务端保存卷面和问答。使用外部模型时，请先遮住姓名和学校，服务商可能按其政策保留内容。本机浏览器保存原卷、批改和练习，清理网站数据或切换访问地址会影响查看。</p><p>请保管好家庭专属链接，避免转发给他人。外部模型用量以服务商账单为准。</p>'))
}


function render(){
 clearInterval(lockTimer)
 const pages={home,feedback,preview,result,detail,edit,add:()=>edit(true),chat,practiceView,saved,weak:weakness,book,settings,tips,
 history:()=>page('历史记录','home',(docs.map(hist).join('')||panel('<h3>还没有批改记录</h3><p>拍下第一份试卷后，就能在这里查看。</p>'+main('home','去拍照批改','camera')))+note('只显示本浏览器保存的试卷。清除网站数据后无法恢复。')),
 compare:()=>page('核对本题','detail','<h3>原来的判断</h3>'+explanation(current())+'<h3>这次的结果</h3>'+(confirmReview.retake?'<img class="preview" src="'+confirmReview.retake+'" alt="局部重拍">':'')+explanation(confirmReview)+main('adopt','采用这次结果')+alt('detail','保留原判断'))}
 $('sq-main').innerHTML=(docStoreWarning?note(docStoreWarning):'')+(doc?.unsaved?note('这份记录暂未保存，关闭前请先截图。'):'')+pages[view]()
 $('sq-nav').innerHTML=Object.entries(navs).map(([k,[label,id]])=>btn(k,icon(id,21)+label,k===view?'active':'')).join('')
 $('sq-nav').hidden=!navs[view]||!!pics.length
 const tab=$('sq-main').querySelector('.tabs:not(.filters) .on')
 if(tab)tab.parentElement.scrollLeft=Math.max(0,tab.offsetLeft-tab.parentElement.offsetLeft-70)
 if(view==='settings'){tick();lockTimer=setInterval(tick,1000)}
 if(['edit','detail'].includes(view)){
  const target=$('crop'),r=current()
  if(r.retake||r.box)Promise.resolve(r.retake||crop(doc.pages[p].image,r.box,24)).then(v=>target.innerHTML='<img alt="原题局部" class="fragment" src="'+v+'">').catch(()=>{})
  else target.hidden=true
 }
}
let returnScroll=null
function go(v){
 if(v==='home')lastSplit=null
 if(view==='result'&&v==='detail')returnScroll={y:window.scrollY,p,id:doc.id}
 const restore=v==='result'&&view==='detail'&&returnScroll?.p===p&&returnScroll?.id===doc.id
 view=v;render()
 window.scrollTo(0,restore?returnScroll.y:0)
 if(view!=='home'&&!history.state?.inside)history.pushState({inside:true},'')
 else if(view==='home'&&history.state?.inside)history.back()
}
// Use the same back action as the visible arrow. No photo or invitation goes in history.
window.addEventListener('popstate',async()=>{
 if(view==='home'||history.state?.inside)return
 const action=$('sq-main').querySelector('.back')?.dataset.go
 if(action&&!busy&&!$('modal').open)await guard(()=>act(action))
 if(view!=='home'&&!history.state?.inside)history.pushState({inside:true},'')
})
function pref(){try{localStorage.setItem('xjPref',JSON.stringify([g]))}catch{}}
async function act(action){
 const [key,arg]=action.split(':'),i=Number(arg)
 if(checking&&key!=='check-network')return notify('正在检查会员服务，请稍候。')
 if(['photo','album','retake','localpic'].includes(key))return $(key).click()
 switch(key){
 case 'home':
  returnModel=''
  if(job&&draftSaved){pics=[];p=0;job=null;return go('home')}
  if(pics.length&&!await ask('退出本次批改？','尚未保存的照片会从本次任务中移除。','退出'))return
  pics=[];p=0;job=null;return go('home')
 case 'feedback':return go('feedback')
 case 'copy':return copyFeedback()
 case 'resume':
  job=draft;draftSaved=true;pics=job.pages;g=job.grade-1;subject=names.indexOf(job.subject)
  p=Math.max(0,pics.findIndex(pg=>!pg.items));return go('preview')
 case 'discard':
  if(await ask('删除未完成的试卷？','仅移除本机这份草稿和进度，已批完的试卷不受影响。','删除')){
   await removeDraft(draft.id);await refreshDraft();render()
  }
  return
 case 'path':return startPath(arg)
 case 'step':return showStep(i)
 case 'tips':oldView=view;return go('tips')
 case 'chooseModel':returnModel='';oldView='preview';setConfig(await api('state'));refreshLock();modeTab=config.mode==='custom'?'custom':'member';return go('settings')
 case 'returnModel':{let prev=returnModel;returnModel='';return go(prev)}
 case 'settings':if(view==='feedback'||view==='tips')return go('settings');returnModel='';setConfig(await api('state'));refreshLock();modeTab=config.mode==='custom'?'custom':'member';return go('settings')
 case 'tab':modeTab=arg;return render()
 case 'check-network':return connectionCheck()
 case 'verify':{
  const code=$('sq-code').value.trim();if(!code)return notify('请输入会员码')
  if(lock>Date.now())return tick()
  return connectionCheck(code)
 }
 case 'setup':return setup()
 case 'use':setConfig(await api('switch',{mode:arg}));render();return notify('已切换到'+model())
 case 'forget':if(await ask('移除自定义模型？','将删除保存的接口和密钥，批改记录不受影响。','移除')){setConfig(await api('forget'));render()}return
 case 'more':return $('album').click()
 case 'pg':p=i;filter=-1;zoom=false;return render()
 case 'undoSplit':{
  if(!lastSplit)return
  const {original,start,count}=lastSplit
  pics.splice(start,count,original);p=start;lastSplit=null
  await checkpoint();return render()
 }
 case 'left':case 'right':case 'split':case 'remove':{
  if((pics[p].items||pics[p].progress?.rows)&&!await ask('修改已处理的照片？','这页已有的批改进度将被清除，其他页保留。','确认'))return
  if(key==='split')return splitPhoto(i)
  lastSplit=null
  if(key==='remove'){
   pics.splice(p,1);p=Math.max(0,p-1)
   if(!pics.length&&job){await removeDraft(job.id).catch(()=>{});job=null;await refreshDraft()}
   await checkpoint()
   return go(pics.length?'preview':'home')
  }
  await rotate(key==='left'?-1:1);return checkpoint()
 }
 case 'grade':return grade()
 case 'regrade':{
  if(config.mode==='free'){returnModel='result';modeTab='member';refreshLock();return go('settings')}
  if(!await ask('重新批改本页？','本页照片会发送到所选在线模型，可能产生费用。原来的批改记录会保留。','重新批改'))return
  const context={grade:doc.grade,subject:doc.subject},image=doc.pages[p].image
  const response=await request('grade',{image},'正在重新批改本页',context)
  if(response){doc={...context,id:uid(),created:Date.now(),pages:[{...response,image}]};docs.unshift(doc);await save();openDoc(doc,'history')}
  return
 }
 case 'hist':return openDoc(await loadPaper(docs[i]),view)
 case 'zoom':zoom=!zoom;return render()
 case 'marks':showMarks=!showMarks;return render()
 case 'filter':filter=i;return render()
 case 'delete':
  if(await ask('删除整份记录？','原卷、错题、问答和关联练习会从本机删除，无法恢复。','确认删除')){
   if(db)await transact('delete',doc.id)
   if(draft?.id===doc.id)await removeDraft(doc.id)
   docs=docs.filter(d=>d!==doc);doc=null;go('history')
  }return
 case 'q':reviewPath=null;if(view==='result')origin='result';qi=i;return go('detail')
 case 'bookq':{reviewPath=null;const ref=refs[i];doc=await loadPaper(ref.d);p=ref.j;qi=ref.i;origin='book';resultsBack='book';filter=-1;return go('detail')}
 case 'master':current().mastered=!current().mastered;await save();return render()
 case 'bv':bookView=arg;return render()
 case 'solve':return solvePending()
 case 'review':case 'correct':return single(key)
 case 'adopt':doc.pages[p].items[qi]=confirmReview;await save();return go('detail')
 case 'suggest':$('ask').value=['换个简单的讲法','我错在哪里？','先给我一点提示'][i];$('ask').focus();return
 case 'send':return send()
 case 'sheet':return makePractice(i)
 case 'practice':return makePractice()
 case 'saved':if(arg!=null){const ref=selectedPaper[i];doc=await loadPaper(ref.d);practice=doc.exercises.find(v=>v.created===ref.v.created);practiceBack='saved';return go('practiceView')}return go('saved')
 case 'print':return window.print()
 case 'judge':{
  const v=practice.items[i],student=$('pa'+i).value.trim()
  if(!student)return notify('请先输入作答')
  const res=await request('correct',{q:v.q,student,no:String(i+1)},'正在检查作答')
  if(res){v.attempt=student;v.feedback=res.items[0];await save();render();$('pa'+i).scrollIntoView({block:'center'})}return
 }
 case 'login':await api('login',{pass:$('pass').value.trim()});return start()
 case 'result':reviewPath=null;return go('result')
 case 'preview':case 'history':case 'book':case 'detail':case 'weak':case 'chat':case 'edit':case 'add':return go(key)
 }
}
async function guard(fn){
 if(busy||$('modal').open)return
 try{await fn()}catch(e){if(e.login)return loginPage(e);if(e.needsModel){if(await ask('需要在线模型',e.message,'去设置','返回')){returnModel=view;modeTab='member';refreshLock();go('settings')}return}
 if(view==='preview'&&/识字组件/.test(e.message)){
  if(await ask('识字组件未能加载','请检查网络后重试。也可以在设置中切换到在线模型。','重试','返回试卷'))return guard(()=>grade())
  return
 }
 if(view==='settings')recordIssue('setup',e)
 await ask('操作未完成',e.message||'请稍后重试','知道了','')}
}
document.addEventListener('click',e=>{const b=e.target.closest('[data-go]');if(b)guard(()=>act(b.dataset.go))})
document.addEventListener('submit',e=>{
 if(e.target.id==='sq-form'){
  e.preventDefault()
  guard(()=>act('verify'))
 }
})
document.addEventListener('input',e=>{
 const id=e.target.id
 if(/^pa\d+$/.test(id)){const v=practice.items[Number(id.slice(2))];v.attempt=e.target.value;delete v.feedback;e.target.closest('.pad').querySelector('.comment')?.remove()}
})
document.addEventListener('change',e=>guard(async()=>{
 const el=e.target,i=Number(el.value)
 if(el.id==='sq-grade')return selectClass(i,subject)
 if(el.id==='sq-subject')return selectClass(g,i)
 if(el.id==='bg'||el.id==='bs'){if(el.id==='bg')pinnedGrade=i;else pinnedSubject=i;return render()}
 if(/^pa\d+$/.test(el.id))return save()
 if(el.type!=='file'||!el.files.length)return
 const files=[...el.files];el.value=''
 if(['retake','localpic'].includes(el.id))return single('recapture',await prepare(files[0]))
 const added=[]
 waitFor('正在准备照片')
 try{
  for(const file of files){
   try{added.push({image:await prepare(file)})}catch{}
  }
  if(!added.length)throw Error('无法读取照片。请改用 JPG、PNG 或手机截图。')
  lastSplit=null
  if(!pics.length)subject=-1
  p=pics.length;pics.push(...added);await checkpoint();go('preview')
  if(added.length!==files.length)notify('已添加 '+added.length+' 张，另有 '+(files.length-added.length)+' 张无法读取，请重新选择。')
 }finally{idle()}
}))
function loginPage(e){
 $('sq-nav').hidden=true
 $('sq-main').innerHTML=page('小卷批改','',panel('<h3>家庭专属访问</h3><p class="quiet">'+safe(e.message||'请用家庭专属链接进入。')+'</p>'+field('pass','家庭专属链接','','粘贴完整的家庭专属链接','password')+main('login','进入小卷批改')))
}
async function start(){
 try{lastIssue=JSON.parse(sessionStorage.getItem('xj-issue'))}catch{}
 const hash=new URLSearchParams(location.hash.slice(1)),pass=hash.get('invite')
 if(pass)history.replaceState(null,'',location.pathname)
 try{
  if(pass)await api('login',{pass})
  setConfig(await api('state'))
 }catch(e){return loginPage(e)}
 try{await localDb()}catch{docStoreWarning='本浏览器不支持持久存储，本次记录可能在关闭后丢失。'}
 await refreshDraft()
 try{const a=JSON.parse(localStorage.getItem('xjPref'));if(grades[a?.[0]])g=a[0]}catch{}
 go('home')
}
start()

