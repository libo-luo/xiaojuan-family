// Isolated from saved papers so an interrupted upload never counts as finished work.
let db
function storage(){
 if(!db)db=new Promise((resolve,reject)=>{
  const req=indexedDB.open('xiaojuan-drafts',1)
  req.onupgradeneeded=()=>req.result.createObjectStore('jobs')
  req.onsuccess=()=>resolve(req.result)
  req.onerror=()=>reject(req.error)
 })
 return db
}
async function run(action,read=r=>r){
 const data=await storage()
 return new Promise((resolve,reject)=>{
  const tx=data.transaction('jobs','readwrite')
  const req=action(tx.objectStore('jobs'))
  tx.oncomplete=()=>resolve(read(req.result))
  tx.onabort=()=>reject(tx.error)
 })
}
export async function latestDraft(){
 return run(store=>store.openCursor(null,'prev'),cursor=>cursor?.value)
}
export const storeDraft=job=>run(store=>store.put(job,job.id))
export const removeDraft=id=>run(store=>store.delete(id))
