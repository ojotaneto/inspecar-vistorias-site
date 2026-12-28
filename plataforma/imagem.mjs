import {spawn} from 'node:child_process'
import {fileURLToPath} from 'node:url'
const worker=fileURLToPath(new URL('./imagem.py',import.meta.url))
let busy=0
export async function processPhoto(q,check){
 check(busy<2,'Há outras fotos em processamento. Tente novamente em instantes.',503)
 busy++
 try{
  const chunks=[]
  let size=0
  for await(const part of q){
   size+=part.length
   check(size<=32*1024**2,'A foto deve ter até 32 MB.',413)
   chunks.push(part)
  }
  return await new Promise((resolve,reject)=>{
   const p=spawn(process.platform==='win32'?'python':'/usr/bin/python3',['-I','-B',worker],{env:{LANG:'C.UTF-8'},cwd:'/',stdio:['pipe','pipe','ignore'],timeout:30000,killSignal:'SIGKILL'})
   const out=[]
   let n=0
   p.stdin.on('error',()=>{})
   p.on('error',()=>reject(Object.assign(Error('Processamento indisponível.'),{codeHTTP:503})))
   p.stdout.on('data',b=>{if((n+=b.length)>33*1024**2)p.kill('SIGKILL');else out.push(b)})
   p.on('close',code=>{
    try{
     check(code===0&&n>5,'Use uma foto JPEG, PNG ou WebP de até 50 megapixels e 32 MB.')
     const result=Buffer.concat(out),mime=['image/jpeg','image/png','image/webp'][result[0]],end=5+result.readUInt32BE(1)
     check(mime&&end>5&&end<=1048581&&end<n,'Imagem inválida.')
     resolve({mime,preview:result.subarray(5,end),main:result.subarray(end)})
    }catch(e){reject(e)}
   })
   p.stdin.end(Buffer.concat(chunks))
  })
 }finally{busy--}
}
