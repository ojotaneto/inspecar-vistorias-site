import {randomUUID} from 'node:crypto'
import {spawn} from 'node:child_process'
import {fileURLToPath} from 'node:url'
import {join} from 'node:path'
import {unlinkSync} from 'node:fs'

const worker=fileURLToPath(new URL('./scanner.py',import.meta.url))
const MB=1024**2, maxBytes=10*MB, totalBytes=25*MB, maxFiles=5, maxPages=100
let running=0
async function processPDF(mode,inputs,check){
 check(running<2,'Há outros PDFs em processamento. Tente novamente em instantes.',503)
 running++
 try{
  return await new Promise((resolve,reject)=>{
   const child=spawn('python3',['-I','-B',worker,mode],{
    env:{PATH:process.env.PATH,LANG:'C.UTF-8'},cwd:'/',stdio:['pipe','pipe','ignore'],
    timeout:20000,killSignal:'SIGKILL'
   })
   const parts=[]
   let length=0
   child.stdout.on('data',c=>{
    length+=c.length
    if(length>112*MB)child.kill('SIGKILL')
    else parts.push(c)
   })
   child.stdin.on('error',()=>{}) // The worker can refuse a document before reading the rest.
   child.on('error',()=>reject(Object.assign(Error('Processador de PDF indisponível.'),{codeHTTP:503})))
   child.on('close',code=>{
    try{
     check(code!==3,'PDF protegido por senha. Envie uma cópia sem proteção.')
     check(code!==4,'O PDF deve conter de 1 a 100 páginas e respeitar o limite de tamanho.')
     check(code!==5,'O PDF contém anotações ou formulários. Exporte uma cópia para impressão e envie novamente.')
     check(code!==null&&code!==10&&code!==1,'Não foi possível processar o PDF. Tente novamente.',503)
     check(code===0&&length,'PDF inválido ou incompatível. Exporte uma nova cópia do scanner.')
     const data=Buffer.concat(parts)
     if(mode==='validate'){
      const pages=Number(data.toString())
      check(Number.isInteger(pages)&&pages>0&&pages<=maxPages,'Número de páginas inválido.')
      resolve(pages)
     }else{
      check(data.subarray(0,5).toString()==='%PDF-','Falha ao montar o PDF.',500)
      resolve(data)
     }
    }catch(e){reject(e)}
   })
   for(const input of inputs){
    const header=Buffer.alloc(4)
    header.writeUInt32BE(input.length)
    child.stdin.write(header)
    child.stdin.write(input)
   }
   child.stdin.end()
  })
 }finally{running--}
}

export function reportScanner({db,one,all,run,check,folder,vault,atomic}){
 db.exec(`CREATE TABLE IF NOT EXISTS scanner_files(
  file TEXT PRIMARY KEY,visit TEXT NOT NULL REFERENCES structured_reports(visit),actor TEXT NOT NULL,
  created INTEGER NOT NULL,name TEXT NOT NULL,pages INTEGER NOT NULL,bytes INTEGER NOT NULL,
  revision INTEGER,position INTEGER);
  CREATE INDEX IF NOT EXISTS scanner_visit ON scanner_files(visit,position);
  CREATE TABLE IF NOT EXISTS scanner_notes(visit TEXT PRIMARY KEY REFERENCES structured_reports(visit),note TEXT NOT NULL);`)
 const remove=file=>{try{unlinkSync(join(folder,file))}catch(e){if(e.code!=='ENOENT')console.warn('Verifique a limpeza dos anexos do scanner.')}}
 const sweep=()=>{
  const expired=all('SELECT file FROM scanner_files WHERE revision IS NOT NULL AND created<?',Date.now()-86400000)
  if(!expired.length)return
  atomic(()=>{for(const row of expired)run('DELETE FROM scanner_files WHERE file=?',row.file)})
  expired.forEach(x=>remove(x.file))
 }
 setInterval(sweep,3600000).unref()
 const list=id=>({
  files:all('SELECT file,name,pages,bytes FROM scanner_files WHERE visit=? AND position IS NOT NULL ORDER BY position',id),
  note:one('SELECT note FROM scanner_notes WHERE visit=?',id)?.note||''
 })
 async function upload(q,id,actor,rev,name,authorize){
  const allowed=()=>check(authorize().revision===rev,'O laudo mudou. Atualize a página.',409)
  allowed()
  check(q.headers['content-type']==='application/pdf','Selecione um PDF do scanner.')
  check(name&&name.length<=150&&/\.pdf$/i.test(name)&&!/[\/\\\x00-\x1f\x7f-\x9f\u202a-\u202e\u2066-\u2069]/.test(name),'Nome de arquivo inválido. Renomeie o PDF.')
  const parts=[]
  let n=0
  for await(const c of q){n+=c.length;check(n<=maxBytes,'O PDF ultrapassa 10 MB.',413);parts.push(c)}
  const bytes=Buffer.concat(parts)
  check(bytes.subarray(0,5).toString()==='%PDF-'&&bytes.subarray(-2048).includes(Buffer.from('%%EOF')),'PDF inválido ou incompleto.')
  const pages=await processPDF('validate',[bytes],check)
  allowed()
  const used=one('SELECT count(*) n,coalesce(sum(bytes),0) total FROM scanner_files WHERE visit=?',id)
  check(used.n<2*maxFiles&&used.total+n<=2*totalBytes,'Limite temporário atingido. Salve o rascunho antes de continuar.')
  const file=randomUUID()
  vault.fileWrite(file,bytes)
  try{run('INSERT INTO scanner_files VALUES(?,?,?,?,?,?,?,?,NULL)',file,id,actor,Date.now(),name,pages,n,rev)}
  catch(e){remove(file);throw e}
  return {file,name,pages,bytes:n}
 }
 async function preview(id,file,actor,r,authorize){
  function available(){
   const a=authorize()
   check(one('SELECT 1 FROM scanner_files WHERE visit=? AND file=? AND (position IS NOT NULL OR (actor=? AND revision=?))',id,file,actor,a.revision),'Anexo indisponível.',404)
  }
  available()
  const bytes=await processPDF('preview',[vault.fileRead(file)],check)
  available()
  r.writeHead(200,{'Content-Type':'application/pdf','Content-Disposition':'inline; filename="scanner.pdf"',
   'Content-Length':bytes.length,'Cache-Control':'private, no-store','Cross-Origin-Resource-Policy':'same-origin'})
  r.end(bytes)
 }
 function prepare(id,actor,revision,input,eligible){
  const stored=all('SELECT * FROM scanner_files WHERE visit=?',id)
  const hasNote=one('SELECT 1 FROM scanner_notes WHERE visit=?',id)
  check(eligible||input===undefined,'Diagnóstico disponível apenas na mecânica completa.')
  check(input!==undefined||(!hasNote&&!stored.some(x=>x.position!==null)),'Há dados do scanner salvos. Atualize o painel para continuar.',409)
  if(input!==undefined)check(input&&Array.isArray(input.files)&&typeof input.note==='string','Atualize os dados do scanner antes de continuar.',409)
  const {files=[],note='',removed=[]}=input??{}
  check(Array.isArray(files)&&files.length<=maxFiles&&new Set(files).size===files.length,'Selecione até 5 PDFs diferentes.')
  check(Array.isArray(removed)&&removed.length<=maxFiles&&typeof note==='string'&&note.length<=3000,'Revise os dados do diagnóstico.')
  const rows=files.map(file=>{
   const row=stored.find(x=>x.file===file)
   check(row&&(row.position!==null||row.actor===actor&&row.revision===revision),'Anexo indisponível ou de outro rascunho. Carregue o arquivo novamente.',409)
   return row
  })
  check(rows.reduce((n,r)=>n+r.bytes,0)<=totalBytes&&rows.reduce((n,r)=>n+r.pages,0)<=maxPages,'Limite de 25 MB e 100 páginas de scanner por laudo.')
  const obsolete=stored.filter(x=>!files.includes(x.file))
  check(obsolete.every(x=>x.position===null||removed.includes(x.file)),'Confirme a remoção dos relatórios do scanner.',409)
  const info={note:note.trim(),files:rows}
  return {info,
   async merge(base){return processPDF('merge',[base,...rows.map(x=>vault.fileRead(x.file))],check)},
   commit(){
    for(const x of obsolete)run('DELETE FROM scanner_files WHERE file=? AND visit=?',x.file,id)
    rows.forEach((x,i)=>{
     check(one('SELECT 1 FROM scanner_files WHERE file=? AND visit=?',x.file,id),'O anexo expirou. Envie novamente.',409)
     run('UPDATE scanner_files SET revision=NULL,position=? WHERE file=?',i,x.file)
    })
    if(info.note)run('INSERT OR REPLACE INTO scanner_notes VALUES(?,?)',id,info.note)
    else if(hasNote)run('DELETE FROM scanner_notes WHERE visit=?',id)
   },
   clean(){obsolete.forEach(x=>remove(x.file))}
  }
 }
 return {upload,preview,list,prepare}
}
