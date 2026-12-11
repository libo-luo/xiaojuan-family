export default {async fetch(req,env){
 if(new URL(req.url).pathname!=='/api/health'||req.method!=='GET')return new Response(null,{status:404})
 const status=async task=>{try{return await task()}catch{return 0}}
 const tests=await Promise.all([
  status(async()=> (await env.DB.prepare('SELECT COUNT(*) AS n FROM membership').first()).n>=0?200:500),
  status(async()=> (await fetch('https://api.894700104.xyz:8443/v1/models',{redirect:'manual'})).status),
  status(async()=> (await fetch('https://xiaojuan-home-7m29.libo66618.chatgpt.site/api/state',{method:'POST',headers:{Origin:'https://libo-luo.github.io','Content-Type':'application/json'},body:'{}',redirect:'manual'})).status)
 ])
 return new Response(JSON.stringify(tests),{status:tests[0]===200&&tests[1]===401?200:503,headers:{'Cache-Control':'no-store'}})
}}
