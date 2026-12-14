import {system,readJSON,teach} from './learn.js'
import {messageKey,seal,openMessage} from './sealed.js'
const encoder=new TextEncoder()
const digest=async x=>Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256',encoder.encode(x))),v=>v.toString(16).padStart(2,'0')).join('')
const verify=async(a,b)=>!!a&&!!b&&(await digest(a))===(await digest(b))
const memberName='gpt-6.3-astra'
const origin='https://libo-luo.github.io'
const allowed=/^https:\/\/([a-z0-9-]+\.)+[a-z]{2,}(?::\d+)?(?:\/[\w./~-]*)?$/i
async function inferRemote(cfg,prompt,image,max){
 const {base,key,model}=cfg
 if(!allowed.test(base)||/\.(?:local|internal|localhost|invalid|test)(?:[:/]|$)/i.test(base)||!key||!model)throw Error('请填写有效的 HTTPS 公开接口、模型和密钥。')
 const url=new URL(base)
 if(url.pathname==='/')url.pathname='/v1'
 url.pathname=url.pathname.replace(/\/+$/,'')
 if(!url.pathname.endsWith('/chat/completions'))url.pathname+='/chat/completions'
 const data={model,messages:[{role:'system',content:system},{role:'user',content:image?[{type:'image_url',image_url:{url:image}},{type:'text',text:prompt}]:prompt}],max_tokens:max,stream:false}
 const response=await fetch(url,{method:'POST',redirect:'manual',headers:{Authorization:'Bearer '+key,'Content-Type':'application/json'},body:JSON.stringify(data),signal:AbortSignal.timeout(120000)}).catch(()=>{throw Error('连接模型失败，请检查网络或地址。')})
 if(!response.ok)throw Error(({401:'模型密钥无效。',402:'模型余额不足。',429:'额度不足或请求频繁。',404:'模型或接口未找到。',403:'模型拒绝了请求。'})[response.status]||'模型接口返回 '+response.status+'。')
 const msg=(await response.json().catch(()=>null))?.choices?.[0]?.message?.content
 if(!msg||typeof msg!=='string')throw Error('模型没有返回完整内容。')
 return msg
}

const headers={'Access-Control-Allow-Origin':origin,'Access-Control-Allow-Methods':'POST, OPTIONS','Access-Control-Allow-Headers':'Content-Type','Access-Control-Max-Age':'600','Vary':'Origin','Cache-Control':'no-store','X-Content-Type-Options':'nosniff','Content-Type':'application/octet-stream'}
const deny=(status=400)=>new Response(null,{status,headers})
const unbase64=v=>Uint8Array.from(atob(v),c=>c.charCodeAt(0))
async function health(env){
 const row=await env.DB.prepare('SELECT COUNT(*) as n FROM membership').first()
 const configured=Boolean(row && env.XJ_SETTINGS && JSON.parse(env.XJ_SETTINGS).box)
 const response=await fetch('https://api.894700104.xyz:8443/v1/models',{redirect:'manual'})
 const ok=configured && response.status===401
 return new Response(ok?'ready':'unavailable',{status:ok?200:503,headers:{'Cache-Control':'no-store'}})
}
export default {async fetch(req,env){
 try{
  const path=new URL(req.url).pathname
  if(path==='/api/health'&&req.method==='GET')return await health(env)
  if(path!=='/api/sealed')return deny(404)
  if(req.headers.get('Origin')!==origin)return deny(403)
  if(req.method==='OPTIONS')return deny(204)
  return await sealedRequest(req,env)
 }catch{return deny(503)}
}}
async function sealedRequest(req,env){
 const config=JSON.parse(env.XJ_SETTINGS)
 if(req.method!=='POST'||req.headers.get('Content-Type')!=='application/octet-stream'||!config.transport||Number(req.headers.get('Content-Length'))>9001000)return deny()
 const bytes=new Uint8Array(await req.arrayBuffer())
 if(bytes.length<48||bytes.length>9001000)return deny()
 const salt=bytes.subarray(0,16),key=await messageKey(config.transport,salt)
 let message
 try{message=await openMessage(key,'request',bytes.subarray(16))}catch{return deny()}
 const respond=async(status,value)=>new Response(await seal(key,'response',{status,value}),{headers:{...headers,'Content-Type':'application/octet-stream'}})
 const {op,member,data,time,unlock}=message||{}
 if(!['state','member','read','mark','grade','recapture','review','correct','practice','worksheet','chat','setup'].includes(op)||!data||typeof data!=='object'||typeof member!=='string'||!/^(?:[a-f0-9]{64})?$/.test(member))return deny()
 let settings
 try{
  const configKey=await messageKey(unlock,unbase64(config.salt))
  settings=await openMessage(configKey,'config',unbase64(config.box))
 }catch{return deny(403)}
 const now=Date.now(),windowMs=900000
 if(!Number.isSafeInteger(time)||Math.abs(now-time)>windowMs)return respond(400,{error:'请校准手机时间后再试。'})
 // Only store a random identifier. Replaying a packet cannot repeat billing or login failures.
 if(op!=='state'){
  const id=Array.from(salt,x=>x.toString(16).padStart(2,'0')).join('')
  const db=env.DB
  const [,insert]=await db.batch([
   db.prepare('DELETE FROM request_ids WHERE expires < ?').bind(now),
   db.prepare('INSERT OR IGNORE INTO request_ids(nonce,expires) VALUES(?,?)').bind(id,time+windowMs)
  ])
  if(!insert.meta.changes)return respond(409,{error:'这次请求已处理，请检查上次结果。'})
 }
 return processRequest(op,data,member,{...settings,DB:env.DB},respond)
}
async function processRequest(op,b,memberToken,env,respond){
 const reply=(value,status=200)=>respond(status,value)
 try{
 const now=Date.now(),token=env.TOKEN,member=await verify(memberToken,token)
 if(op==='member'||op==='state'){
  const db=env.DB
  await db.prepare('INSERT OR IGNORE INTO membership(id) VALUES(1)').run()
  await db.prepare('UPDATE membership SET failures=0,until_ms=0 WHERE until_ms>0 AND until_ms<=?').bind(now).run()
  let ok=false
  if(op==='member'){
   if(!env.MEMBER_KEY||!env.PASS_HASH||typeof b.code!=='string'||!b.code.trim())return reply({error:'请输入会员码'},400)
   const good=await verify(await digest(env.SEAL+'|'+b.code.trim().slice(0,128)),env.PASS_HASH)
   if(good){
    const result=await db.prepare('UPDATE membership SET failures=0,until_ms=0 WHERE id=1 AND until_ms=0').run()
    ok=!!result.meta.changes
   }else await db.prepare('UPDATE membership SET failures=failures+1,until_ms=CASE WHEN failures>=2 THEN ? ELSE 0 END WHERE id=1 AND until_ms=0').bind(now+600000).run()
  }
  if(ok){
   const models=await fetch('https://api.894700104.xyz:8443/v1/models',{redirect:'manual',headers:{Authorization:'Bearer '+env.MEMBER_KEY},signal:AbortSignal.timeout(10000)})
   if(!models.ok)return reply({error:'会员码正确，模型接口未通过连接检查。请稍后重试。'},502)
   const list=(await models.json()).data
   if(!Array.isArray(list)||!list.some(m=>m.id===memberName))return reply({error:'会员码正确，但当前账号无法使用预设模型。'},503)
  }
  const a=await db.prepare('SELECT failures,until_ms FROM membership WHERE id=1').first()
  return reply({member:ok||member,memberName,ok,token:ok?token:undefined,failures:a.failures,remaining:Math.max(0,Math.ceil((a.until_ms-now)/1000))})
 }
 const custom=b.mode==='custom',cfg=custom?b.custom:{key:env.MEMBER_KEY,base:'https://api.894700104.xyz:8443',model:memberName}
 if(!custom&&(!member||b.mode!=='member'))return reply({error:'请重新启用会员模型。',switchable:true},403)
 if(!cfg||typeof cfg.key!=='string'||cfg.key.length>1000||typeof cfg.base!=='string'||cfg.base.length>360||typeof cfg.model!=='string'||cfg.model.length>120)return reply({error:'模型配置不完整。'},400)
 if(op==='setup'&&custom){
  if(!/^data:image\/png;base64,[a-z0-9+/=]{40,90000}$/i.test(b.probe)||!/^\d{4}$/.test(b.check))return reply({error:'无效测试图'},400)
  const v=readJSON(await inferRemote(cfg,'请识别图中数字，仅返回 JSON，字段 number 为读到的数字。',b.probe,450))
  if(String(v.number)!==b.check)return reply({error:'模型未能识别测试图，原设置已保留。'},422)
  return reply({ok:true})
 }
 if(!['read','mark','grade','recapture','correct','review','practice','worksheet','chat'].includes(op))return reply({error:'操作无效'},404)
 if(b.image&&(!/^data:image\/(jpeg|png|webp);base64,[a-z0-9+/=]+$/i.test(b.image)||b.image.length>8400000))return reply({error:'无效图片'},400)
 const data=await teach(op,b,(...args)=>inferRemote(cfg,...args))
 return reply({...data,model:cfg.model,mode:b.mode})
 }catch(e){return reply({error:e.name==='Error'&&/^[\u4e00-\u9fa5]/.test(e.message)?e.message:'模型服务暂不可用，请稍后再试。',switchable:true},422)}
}
