// Prefer the subject returned by the same vision request. OCR-only mode uses the text already read.
export const subjects=['数学','语文','英语']
export function detectSubject(lines){
 const text=lines.map(t=>String(t||'').normalize('NFKC')).join('\n')
 const title=lines.slice(0,5).join(' ').slice(0,120)
 const named=subjects.filter(s=>title.includes(s))
 if(named.length===1&&/(年级|单元|学期|试卷|练习|测试|检测|考试|期中|期末)/.test(title))return named[0]
 const formulas=text.match(/\d\s*[+×÷=−*\-xX]\s*(?:\d|[(_])|\d\s*=/g)||[]
 const words=text.match(/[A-Za-z]{2,}/g)||[]
 if(formulas.length||/计算|口算|周长|面积|方程|多少(?:个|米|元|本|人|千克|厘米)|小数点|分数线|乘法|除法|填运算符/.test(text))return '数学'
 if(/英语|英汉|汉译英|英译汉|单词|英文|[Ee]nglish/.test(text))return '英语'
 if(/拼音|古诗|成语|组词|偏旁|修辞|近义词|反义词|汉字|语文|课文/.test(text))return '语文'
 if(words.length)return '英语'
 if(/[\u3400-\u9fff]{2}/.test(text))return '语文'
 return null
}
