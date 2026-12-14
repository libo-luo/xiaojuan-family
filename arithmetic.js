// Only evaluate complete numeric expressions. Never execute text from a photo.
const normalize=s=>String(s).normalize('NFKC').replace(/[−﹣]/g,'-').replace(/[*xX]/g,'×').replace(/\s+/g,'')
const fraction=(n,d=1)=>{
 if(!Number.isSafeInteger(n)||!Number.isSafeInteger(d)||!d)throw Error('range')
 let a=Math.abs(n),b=Math.abs(d)
 while(b)[a,b]=[b,a%b]
 return [n/a*Math.sign(d),Math.abs(d)/a]
}
function numeric(s){
 if(!/^-?\d{1,8}(?:\.\d{1,6}|\/\d{1,8})?$/.test(s))throw Error('number')
 if(s.includes('/'))return fraction(...s.split('/').map(Number))
 const places=s.split('.')[1]?.length||0
 return fraction(Number(s.replace('.','')),10**places)
}
function format([n,d],asFraction){
 if(d===1)return String(n)
 if(!asFraction&&Number.isSafeInteger(n*1000000)&&1000000%d===0)return String(n/d)
 return n+'/'+d
}
function compute([a,b],op,[c,d]){
 if(op==='×')return fraction(a*c,b*d)
 if(op==='÷')return fraction(a*d,b*c)
 if(!Number.isSafeInteger(a*d)||!Number.isSafeInteger(b*c))throw Error('range')
 return fraction(a*d+(op==='+'?b*c:-b*c),b*d)
}
function calculate(q){
 // Keep decimal points. An exercise number separated by a dot needs a space.
 if(/\d\s+\d/.test(q))return
 const text=normalize(q.normalize('NFKC').replace(/^\s*(?:\(\d+\)(?=\s*\d)|\d+[、)]|\d+\.\s+)\s*/,'')).replace(/(?:=(?:_+|\?|\(_*\))?)$/,'')
 if(text.length>80||!/^[0-9+×÷()./\-]+$/.test(text))return
 const parts=text.match(/\d+(?:\.\d+|\/\d+)?|[+×÷()\-]/g)
 if(!parts||parts.join('')!==text||parts.length>35)return
 const frac=text.includes('/'),steps=[]
 let pos=0
 function atom(){
  if(parts[pos]==='('){
   pos++
   const v=expr(0)
   if(parts[pos++]!==')')throw Error('bracket')
   return v
  }
  let sign=''
  if(parts[pos]==='-'){sign='-';pos++}
  return numeric(sign+parts[pos++])
 }
 function expr(level){
  let left=atom()
  while(pos<parts.length){
   const op=parts[pos],weight=['+','-'].includes(op)?1:['×','÷'].includes(op)?2:0
   if(weight<=level)break
   pos++
   const right=expr(weight),result=compute(left,op,right)
   steps.push({x:format(left,frac),op,y:format(right,frac),z:format(result,frac)})
   left=result
  }
  return left
 }
 const value=expr(0)
 if(pos!==parts.length||!steps.length||steps.length>9)return
 const {x,op,y,z}=steps[0]
 const skill=steps.length>1?'混合运算':({'+':'加法','-':'减法','×':'乘法','÷':'除法'})[op]+'运算'
 let why=steps.map(({x,op,y,z},i)=>(i===0?'':i===steps.length-1?'最后算 ':'再算 ')+x+' '+op+' '+y+' = '+z+'。').join('')
 if(steps.length>1)why=(text.includes('(')?'先算括号里的部分。':/[×÷]/.test(text)&&/[+\-]/.test(text)?'先乘除，后加减。':'同级运算从左往右算。')+why
 else if(op==='×'&&(x==='0'||y==='0'))why+='任何数乘 0 都得 0。'
 else why+='验算时，'+({'+':z+' − '+y+' = '+x,'-':z+' + '+y+' = '+x,'×':z+' ÷ '+y+' = '+x,'÷':z+' × '+y+' = '+x})[op]+'。'
 return {answer:format(value,frac),why,skill,value,parts}
}
export function mathRule(q){
 try{const v=calculate(q);if(v)return {answer:v.answer,why:v.why,skill:v.skill}}catch{}
}
export function checkMath(row){
 if(row.unclear||!row.student||!/[=＝]/.test(row.q))return
 try{
  const calc=calculate(row.q)
  if(!calc)return
  let {value,answer,why,skill}=calc
  if(/\d\s+\d/.test(row.student))return
  const s=normalize(row.student)
  const remainder=s.match(/^(\d{1,8})(?:余|\.{2,}|…+)(\d{1,8})$/)
  let ok
  if(remainder){
   const m=calc.parts.join('').match(/^(\d+)÷(\d+)$/)
   if(!m)return
   const a=+m[1],b=+m[2],r=a%b,t=(a-r)/b
   if(!r)return
   ok=t===+remainder[1]&&r===+remainder[2]
   answer=t+' 余 '+r;skill='有余数的除法'
   why=b+' × '+t+' = '+(a-r)+'，'+a+' − '+(a-r)+' = '+r+'。余数 '+r+' 小于除数 '+b+'。'
  }else{
   const [n,d]=numeric(s)
   ok=n===value[0]&&d===value[1]
   // A photographed division may require a remainder or rounding. Defer ambiguous errors.
   if(!ok&&value[1]!==1&&calc.parts.includes('÷'))return
  }
  return {...row,status:ok?0:1,answer,skill,why:ok?why:'你写的是“'+row.student+'”，应为“'+answer+'”。'+why}
 }catch{return}
}
