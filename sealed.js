// Use a fresh per-request key, distinct from the browser's local storage key.
// Wire format: 16-byte salt | 12-byte IV | ciphertext + GCM tag.
const utf8=new TextEncoder()
const random=size=>crypto.getRandomValues(new Uint8Array(size))
export async function messageKey(family,salt){
 const material=await crypto.subtle.importKey('raw',utf8.encode(family),'HKDF',false,['deriveKey'])
 return crypto.subtle.deriveKey({name:'HKDF',hash:'SHA-256',salt,info:utf8.encode('xiaojuan/transport/v1')},material,{name:'AES-GCM',length:256},false,['encrypt','decrypt'])
}
export async function seal(key,kind,data){
 const iv=random(12)
 const content=await crypto.subtle.encrypt({name:'AES-GCM',iv,additionalData:utf8.encode(kind)},key,utf8.encode(JSON.stringify(data)))
 const out=new Uint8Array(12+content.byteLength)
 out.set(iv);out.set(new Uint8Array(content),12)
 return out
}
export async function openMessage(key,kind,bytes){
 const data=await crypto.subtle.decrypt({name:'AES-GCM',iv:bytes.subarray(0,12),additionalData:utf8.encode(kind)},key,bytes.subarray(12))
 return JSON.parse(new TextDecoder().decode(data))
}
export async function deriveSecret(family,purpose){
 const bytes=await crypto.subtle.digest('SHA-256',utf8.encode('xiaojuan/v2/'+purpose+'/'+family))
 return Array.from(new Uint8Array(bytes),n=>n.toString(16).padStart(2,'0')).join('')
}
export async function envelope(family,member,op,data){
 const salt=random(16),key=await messageKey(await deriveSecret(family,'transport'),salt)
 const unlock=await deriveSecret(family,'unlock')
 const packet=await seal(key,'request',{op,member,data,unlock,time:Date.now()})
 const body=new Uint8Array(16+packet.length)
 body.set(salt);body.set(packet,16)
 return {body,read:bytes=>openMessage(key,'response',new Uint8Array(bytes))}
}
