import {subjects,detectSubject} from './subject.js?v=1.4'
import {mathRule,checkMath} from './arithmetic.js?v=1.3'

/* Tiny in-browser OCR, with conservative checks for self-contained exercises. */
let promise
async function compact(base,name,type){
 const cancel=new AbortController(),timer=setTimeout(()=>cancel.abort(),95000)
 try{
 const res=await fetch(base+name+'.bin',{signal:cancel.signal})
 if(!res.ok)throw Error('资源未找到')
 const content=res.body.pipeThrough(new DecompressionStream('gzip'))
 return URL.createObjectURL(await new Response(content,{headers:{'Content-Type':type}}).blob())
 }finally{clearTimeout(timer)}
}
async function resources(base){
 if(typeof DecompressionStream==='undefined'||typeof AbortController==='undefined')return {js:base+'ocr.js',det:base+'det.tar',rec:base+'rec.tar',paths:base}
 const [js,wasm,det,rec]=await Promise.all([compact(base,'ocr.js','text/javascript'),compact(base,'ort-wasm-simd-threaded.wasm','application/wasm'),compact(base,'det.tar','application/octet-stream'),compact(base,'rec.tar','application/octet-stream')])
 return {js,det,rec,paths:{mjs:base+'ort-wasm-simd-threaded.mjs',wasm}}
}
async function recognize(image,progress){
 const base=new URL('./vendor/',import.meta.url).href
 if(!promise)progress?.('首次加载识字组件，约 13 MB')
 if(!promise)promise=resources(base).then(async({js,det,rec,paths})=>{const {PaddleOCR}=await import(js);return PaddleOCR.create({
  textDetectionModelName:'PP-OCRv6_tiny_det',textRecognitionModelName:'PP-OCRv6_tiny_rec',
  textDetectionModelAsset:{url:det},textRecognitionModelAsset:{url:rec},
  ortOptions:{backend:'wasm',numThreads:1,wasmPaths:paths}
 })}).catch((e)=>{promise=null;throw Error('未能加载识字组件，请检查网络或使用在线模型。')})
 const ocr=await promise
 progress?.('正在识别题目和作答')
 const [v]=await ocr.predict(await (await fetch(image)).blob(),{textDetLimitSideLen:1664,textDetLimitType:'max',textRecScoreThresh:.25})
 const {width,height}=v.image
 return v.items.filter(i=>i.text.trim()).map(({text,poly,score})=>{
  const x=poly.map(pt=>pt[0]*1000/width),y=poly.map(pt=>pt[1]*1000/height)
  return {text:text.trim(),score,box:[Math.min(...x),Math.min(...y),Math.max(...x),Math.max(...y)].map(Math.round)}
 })
}
// When OCR loses the space in "1. 84÷7", check the printed gap before separating a number.
// Do not strip the decimal point from e.g. "1.84÷7".
async function restoreNumberSpacing(lines,image){
 const candidates=lines.filter(l=>/^\d{1,2}[.．]\d/.test(l.text))
 if(!candidates.length)return
 const photo=new Image()
 photo.src=image
 await photo.decode()
 const canvas=document.createElement('canvas')
 canvas.width=180;canvas.height=48
 const ctx=canvas.getContext('2d',{willReadFrequently:true})
 for(const line of candidates){
  const [l,t,r,b]=line.box,x=l*photo.width/1000,y=t*photo.height/1000,h=(b-t)*photo.height/1000
  if(h<12)continue
  const w=Math.min((r-l)*photo.width/1000,h*180/48)
  ctx.clearRect(0,0,180,48)
  ctx.drawImage(photo,x,y,w,h,0,0,w*48/h,48)
  const pixels=ctx.getImageData(0,0,180,48).data,runs=[]
  for(let col=0;col<180;col++){
   let top=48,end=-1
   for(let row=2;row<46;row++){
    const i=(row*180+col)*4
    if(pixels[i+3]&&pixels[i]+pixels[i+1]+pixels[i+2]<420){top=Math.min(top,row);end=row}
   }
   if(end<0)continue
   const last=runs[runs.length-1]
   if(!last||col>last.right+2)runs.push({left:col,right:col,top,end})
   else{last.right=col;last.top=Math.min(last.top,top);last.end=Math.max(last.end,end)}
  }
  const n=line.text.search(/[.．]/),dot=runs[n],before=runs[n-1],after=runs[n+1]
  if(!after||before.end-before.top<16||after.end-after.top<16||dot.end-dot.top>12||dot.top<22)continue
  if(after.left-dot.right>=14&&after.left-dot.right>dot.left-before.right)
   line.text=line.text.slice(0,n+1)+' '+line.text.slice(n+1)
 }
}
const toSimple=s=>String(s).normalize('NFKC').replace(/[﹣−–—]/g,'-').replace(/[×xX*]/g,'×').replace(/\s+/g,'')
const removeNo=s=>s.normalize('NFKC').replace(/^\s*(?:\(\d+\)|\d+[、)]|\d+\.\s+|\d+\.(?=[A-Za-z\u4e00-\u9fff]))\s*/,'')
const lesson=(answer,why,skill)=>({answer:String(answer),why,skill})
const pairs='春眠不觉晓,处处闻啼鸟|夜来风雨声,花落知多少|床前明月光,疑是地上霜|举头望明月,低头思故乡|白日依山尽,黄河入海流|欲穷千里目,更上一层楼|锄禾日当午,汗滴禾下土|谁知盘中餐,粒粒皆辛苦|小荷才露尖尖角,早有蜻蜓立上头|松下问童子,言师采药去|只在此山中,云深不知处|两个黄鹂鸣翠柳,一行白鹭上青天|窗含西岭千秋雪,门泊东吴万里船|远上寒山石径斜,白云生处有人家|停车坐爱枫林晚,霜叶红于二月花|独在异乡为异客,每逢佳节倍思亲|爆竹声中一岁除,春风送暖入屠苏|千门万户曈曈日,总把新桃换旧符|飞流直下三千尺,疑是银河落九天|日照香炉生紫烟,遥看瀑布挂前川|朝辞白帝彩云间,千里江陵一日还|两岸猿声啼不住,轻舟已过万重山|碧玉妆成一树高,万条垂下绿丝绦|不知细叶谁裁出,二月春风似剪刀|离离原上草,一岁一枯荣|野火烧不尽,春风吹又生|天门中断楚江开,碧水东流至此回|两岸青山相对出,孤帆一片日边来|水光潋滟晴方好,山色空蒙雨亦奇|欲把西湖比西子,淡妆浓抹总相宜|湖光秋月两相和,潭面无风镜未磨|遥望洞庭山水翠,白银盘里一青螺|乱入池中看不见,闻歌始觉有人来|荷叶罗裙一色裁,芙蓉向脸两边开|大漠孤烟直,长河落日圆|海内存知己,天涯若比邻|少壮不努力,老大徒伤悲|山重水复疑无路,柳暗花明又一村'.split('|').map(s=>s.split(','))
const dict=Object.fromEntries('apple苹果 pear梨 banana香蕉 orange橙子 peach桃子 grape葡萄 egg鸡蛋 milk牛奶 rice米饭 bread面包 water水 fish鱼 cat猫 dog狗 bird鸟 rabbit兔子 duck鸭子 tiger老虎 elephant大象 monkey猴子 panda熊猫 horse马 cow奶牛 sheep绵羊 mouse老鼠 school学校 teacher老师 student学生 book书 desk课桌 chair椅子 pen钢笔 pencil铅笔 ruler尺子 eraser橡皮 bag书包 red红色 blue蓝色 yellow黄色 green绿色 black黑色 white白色 pink粉色 purple紫色 father爸爸 mother妈妈 sister姐妹 brother兄弟 family家庭 friend朋友 head头 hand手 face脸 eye眼睛 nose鼻子 ear耳朵 mouth嘴 foot脚 sun太阳 moon月亮 star星星 tree树 flower花 rain雨 snow雪 spring春天 summer夏天 autumn秋天 winter冬天 morning早晨 evening傍晚 happy开心的 big大的 small小的 long长的 short短的 one一 two二 three三 four四 five五 six六 seven七 eight八 nine九 ten十 Monday星期一 Tuesday星期二 Wednesday星期三 Thursday星期四 Friday星期五 Saturday星期六 Sunday星期日'.split(' ').map(s=>s.match(/^([A-Za-z]+)(.+)$/).slice(1)))
const clean=s=>s.trim().replace(/[，。！？,.!?:：;；_()（）\s]/g,'')
export function reference(subject,q){
 if(subject==='数学')return mathRule(q)
 if(subject==='语文'){
  const pair=pairs.find(([a])=>clean(q)===a)
  if(pair)return lesson(pair[1],'把上下句连起来读一遍，“'+pair.join('，')+'”。注意核对每一个字。','古诗背诵')
 }
 if(subject==='英语'){
  const word=clean(q)
  const key=Object.keys(dict).find(k=>k.toLowerCase()===word.toLowerCase()||dict[k]===word)
  if(key)return lesson(key===word||key.toLowerCase()===word.toLowerCase()?dict[key]:key,key+' 的常见中文意思是“'+dict[key]+'”。可以按 '+key.split('').join(' · ')+' 的顺序核对拼写。','英汉词汇')
 }
}
function assess(r,subject){
 const a=reference(subject,r.q)
 const maybe={...r,answer:'',why:'本机暂时不能解答这道题。可使用在线模型获取参考答案。',skill:'待核对',...a,status:3}
 if(!r.student||r.unclear)return maybe
 if(subject==='数学'){
  const result=checkMath({...r,q:/[=＝]/.test(r.q)?r.q:r.q+' ='})
  return result?{...result,q:r.q}:maybe
 }
 if(!a)return maybe
 const ok=clean(r.student).toLowerCase()===clean(a.answer).toLowerCase()
 if(subject==='英语'&&!ok&&/[\u3400-\u9fff]/.test(a.answer))return {...maybe,why:'这个词可能有多种译法。'+a.why+'请核对实际语境。'}
 return {...r,...a,status:ok?0:1,why:ok?a.why:'写的是“'+r.student+'”，这里应为“'+a.answer+'”。'+a.why}
}
function extract(lines,subject){
 const found=[],used=new Set()
 for(let i=0;i<lines.length;i++){
  if(used.has(i))continue
  let {text,score,box}=lines[i]
  const num=text.match(/^\s*(?:[(（](\d+)[）)]|(\d+)[.、．)]\s*)/)
  let no=(removeNo(text)!==text.normalize('NFKC')&&(num?.[1]||num?.[2]))||String(found.length+1),q='',student=''
  const t=removeNo(text)
  if(subject==='数学'){
   let raw=toSimple(t)
   if(!raw.includes('=')&&!/^[（(]?\d+[.、)）]/.test(text)&&!/[?？]/.test(text))continue
   const eq=raw.match(/^([.()\d+×÷/\-]+)=([.余…/\-\d]*)$/)
   if(eq&&!/\d\s+\d/.test(t)&&/[+×÷/\-]/.test(eq[1])){q=eq[1]+' =';student=eq[2]}
   else if(raw.includes('=')||num)q=t
  }else if(subject==='语文'){
   const pair=pairs.find(([a])=>clean(t).startsWith(a))
   if(pair){q=pair[0]+'，____。';student=clean(t).slice(pair[0].length)}
   else if(num||/^[一二三四五六七八九十]+[、.．]/.test(text))q=t
  }else{
   const match=t.match(/^([A-Za-z]+|[\u4e00-\u9fa5]+)\s*[:：=（(_\- ]+\s*([A-Za-z]+|[\u4e00-\u9fa5]+)[)）.。]?$/)
   if(match){q=match[1];student=match[2]}else if(num||reference(subject,t))q=t
  }
  if(!q||/^[0-9.、。\s()（）]+$/.test(q))continue
  if(!student&&reference(subject,q)){
   const near=lines.filter((it,j)=>j!==i&&!used.has(j)&&it.box[0]>=box[2]-3&&it.box[0]-box[2]<140&&Math.abs(it.box[1]+it.box[3]-box[1]-box[3])<Math.max(20,box[3]-box[1])&&/^[\u4e00-\u9fa5A-Za-z\d.-]+$/.test(it.text)).sort((a,b)=>a.box[0]-b.box[0])[0]
   if(near){used.add(lines.indexOf(near));student=near.text;score=Math.min(score,near.score);box=[box[0],Math.min(box[1],near.box[1]),near.box[2],Math.max(box[3],near.box[3])]}
  }
  found.push(assess({no,q,student,box,unclear:score<.86||!student},subject))
 }
 return found
}
function practice(b){
 const pool=b.questions.map(o=>o.q).filter(q=>mathRule(q)&&/^\d+[+\-×÷]\d+=?$/.test(toSimple(q)))
 if(!pool.length)throw online()
 const n=b.count||3,items=[]
 for(let i=0;i<n;i++){
  const o=toSimple(pool[i%pool.length]).match(/\d([+\-×÷])/)[1]
  const c=2+(i%7)
  let q
  for(let a=4+i%5;a<150;a++){
   q=(o==='÷'?a*c:o==='-'?a+c:a)+' '+o+' '+c+' ='
   if(!items.some(t=>t.q===q)&&!pool.some(t=>toSimple(t)===toSimple(q)))break
  }
  items.push({q,...mathRule(q)})
 }
 return {items}
}
const online=()=>Object.assign(Error('免费轻量版可核对基础题。主观题、连续追问和复杂题讲解请使用会员或自定义模型。'),{needsModel:true})
export async function run(op,b,progress){
 const model='轻量批改 · 本机'
 let subject=b.subject
 if(op==='practice'||op==='worksheet')return {...practice(b),mode:'free',model}
 if(op==='chat'||op==='review')throw online()
 let items=[]
 if(op==='grade'||op==='recapture'){
  const lines=await recognize(b.image,progress)
  if(!subjects.includes(subject)){
   const text=lines.map(l=>l.text)
   subject=detectSubject(text)
   if(subject!=='数学'&&!/数学|语文|英语|单元|练习|考试/.test(text.join(''))&&text.some(t=>reference('英语',removeNo(t))))subject='英语'
   if(!subject)throw Error('无法确定学科，请在照片上方指定学科。')
  }
  if(subject==='数学')await restoreNumberSpacing(lines,b.image)
  items=extract(lines,subject)
  if(op==='recapture'&&!items.length&&lines.length===1)items=[assess({q:b.q,no:b.no,student:lines[0].text,unclear:lines[0].score<.86},b.subject)]
  if(op==='recapture'&&items.length!==1)throw Error('请只拍一道题，把题干和作答都放进画面，或直接修正识别。')
  if(!items.length)throw Object.assign(Error('没有识别出能独立核对的题目。可先转正照片或拆分双页。阅读、作文、应用题建议使用在线模型。'),{needsModel:true})
 }else if(op==='correct'){
  if(!b.student||!b.q)throw Error('请写完整题目与作答。')
  items=[assess({q:b.q,no:b.no,student:b.student,unclear:false},b.subject)]
 }
 return {items,model,mode:'free',subject}
}

