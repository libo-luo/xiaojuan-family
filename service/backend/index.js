// Only carry sealed messages to this app's grading service. No caller-defined URLs or headers.
const source = 'https://libo-luo.github.io'
const api = 'https://xiaojuan-home-7m29.libo66618.chatgpt.site/api/'
const headers = {
  'Access-Control-Allow-Origin':source, 'Access-Control-Allow-Methods':'POST, OPTIONS',
  'Access-Control-Allow-Headers':'Content-Type', 'Access-Control-Max-Age':'600',
  'Cache-Control':'no-store', 'X-Content-Type-Options':'nosniff', 'Vary':'Origin'
}
const reply = (status,body=null,type='text/plain') =>
  new Response(body,{status,headers:{...headers,'Content-Type':type}})
export default {
 async fetch(request) {
  const path=new URL(request.url).pathname.replace(/^\/xiaojuan-family\//,'/')
  try {
   if(path==='/api/check' && request.method==='GET'){
    const targets=[api+'state','https://api.894700104.xyz:8443/v1/models','https://libo-luo.github.io/xiaojuan-family/']
    const out=await Promise.all(targets.map(async (url,i)=>{
      try{
       const res=await fetch(url,i?{redirect:'manual'}:{method:'POST',headers:{Origin:source,'Content-Type':'application/json'},body:'{}',redirect:'manual'})
       return [res.status,res.headers.get('Content-Type')]
      }catch(e){return [e.name,String(e.message).replace(/https?:[^ ]+/g,'URL').slice(0,110)]}
    }))
    return reply(200,JSON.stringify(out))
   }
   if(path==='/api/health' && request.method==='GET'){
    const test=await fetch(api+'state',{method:'POST',headers:{Origin:source,'Content-Type':'application/json'},body:'{}',redirect:'error'})
    const ready=test.status===401 && (await test.json()).error==='专属链接无效，请重新打开。'
    return reply(ready?200:503,ready?'ready':'unavailable')
   }
   if(path!=='/api/sealed')return reply(404)
   if(request.headers.get('Origin')!==source)return reply(403)
   if(request.method==='OPTIONS')return reply(204)
   if(request.method!=='POST'||request.headers.get('Content-Type')!=='application/octet-stream')return reply(400)
   const n=Number(request.headers.get('Content-Length'))
   if(n>9001000)return reply(413)
   const body=await request.arrayBuffer()
   if(body.byteLength<48||body.byteLength>9001000)return reply(400)
   const res=await fetch(api+'sealed',{method:'POST',headers:{Origin:source,'Content-Type':'application/octet-stream'},body,redirect:'error'})
   if(!res.ok||res.headers.get('Content-Type')!=='application/octet-stream')return reply(502)
   return reply(200,res.body,'application/octet-stream')
  }catch{return reply(503)}
 }
}
