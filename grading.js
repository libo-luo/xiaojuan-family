import {checkMath} from './arithmetic.js?v=1.3'

// Batches are independent. Index by the position on the page, not the printed question number.
export async function gradeOnline(page,context,call,progress,checkpoint){
 const {subject,mode,model}=context
 const state=page.progress??={...context}
 if(!state.rows){
  progress('正在识别题目和手写答案')
  const res=await call('read',{image:page.image})
  if(!res.rows?.length)throw Error('没有读到题目。请检查照片方向和清晰度。')
  state.rows=res.rows
  state.done=state.rows.map(row=>{
   if(row.unclear||!row.student)return {...row,status:3,skill:'待核对',answer:'',why:'作答看不清或题目不完整。可修正识别，或只补拍这一题。'}
   return subject==='数学'?checkMath(row)||null:null
  })
  await checkpoint()
 }
 const {rows,done}=state
 const pending=rows.map((_,i)=>i).filter(i=>!done[i])
 let error
 const report=()=>progress('已核对 '+done.filter(Boolean).length+' / '+rows.length+' 题，正在整理讲解')
 async function worker(){
  while(pending.length&&!error){
   const ids=pending.splice(0,8)
   report()
   try{
    const result=await call('mark',{rows:ids.map(i=>rows[i])})
    if(result.items?.length!==ids.length)throw Error('部分题目没有返回结果，请继续批改。')
    ids.forEach((id,j)=>{done[id]={...result.items[j],no:rows[id].no,box:rows[id].box}})
    report()
    await checkpoint()
   }catch(e){error??=e}
  }
 }
 await Promise.all([worker(),worker()])
 if(error)throw error
 return {items:done,model,mode}
}
