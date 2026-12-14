import {checkMath,mathRule} from './arithmetic.js?v=1.3'
import {subjects,detectSubject} from './subject.js?v=1.4'

function localResult(row,subject){
 if(row.missing||row.q==='题干未识别')return {...row,status:3,answer:'',skill:'题干不完整',why:row.missing||'没有读到题干，暂时无法解答。'}
 if(subject!=='数学')return null
 if(row.unclear||!row.student){
  const solution=mathRule(row.q)
  return solution?{...row,...solution,status:3}:null
 }
 return checkMath(row)||null
}

// Batches are independent. Use the position on the page, not the printed question number.
export async function gradeOnline(page,context,call,progress,checkpoint){
 const {mode,model}=context
 const state=page.progress??={...context}
 if(!state.rows){
  progress(context.subject==='自动'?'正在识别学科、题目和手写答案':'正在识别题目和手写答案')
  const res=await call('read',{image:page.image})
  if(!res.rows?.length)throw Error('没有读到题目。请检查照片方向和清晰度。')
  state.rows=res.rows
  state.subject=subjects.includes(context.subject)?context.subject:subjects.includes(res.subject)?res.subject:detectSubject(state.rows.map(r=>r.q))
 }
 const subject=subjects.includes(context.subject)?context.subject:state.subject
 if(!subjects.includes(subject)){
  await checkpoint()
  throw Error('无法确定学科。请在照片上方指定学科后继续，已识别的题目会保留。')
 }
 if(!state.done){
  state.subject=subject
  state.done=state.rows.map(row=>localResult(row,subject))
  await checkpoint()
 }
 const {rows,done}=state
 const pending=rows.map((_,i)=>i).filter(i=>!done[i])
 let error
 const report=()=>progress(subject+' · 已核对 '+done.filter(Boolean).length+' / '+rows.length+' 题，正在整理讲解')
 async function worker(){
  while(pending.length&&!error){
   const ids=pending.splice(0,8)
   report()
   try{
    const result=await call('mark',{subject,rows:ids.map(i=>rows[i])})
    if(result.items?.length!==ids.length)throw Error('部分题目没有返回结果，请继续批改。')
    ids.forEach((id,j)=>{
     const row=rows[id],item=result.items[j]
     done[id]={...item,...row,status:row.unclear||!row.student?3:item.status}
    })
    report()
    await checkpoint()
   }catch(e){error??=e}
  }
 }
 await Promise.all([worker(),worker()])
 if(error)throw error
 return {items:done,model,mode,subject}
}
