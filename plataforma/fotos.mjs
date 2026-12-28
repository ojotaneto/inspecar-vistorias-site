import {processPhoto} from './imagem.mjs'
import {randomUUID} from 'node:crypto'
import {join} from 'node:path'
import {unlinkSync} from 'node:fs'

const MiB=1024*1024, maxImage=MiB, maxCount=150, maxTotal=60*MiB
// Accept only the RGB JPEG stream produced by the capture canvas. Drop APP/EXIF and comments.
function jpeg(source,check){
 const valid=x=>check(x,'Não foi possível validar esta fotografia. Selecione outra imagem.')
 valid(source.length>100&&source.readUInt16BE(0)===0xffd8)
 const chunks=[source.subarray(0,2)]
 let w,h,i=2,quant=false,huffman=false
 while(i+4<source.length){
  valid(source[i]===255)
  const k=source[i+1],length=source.readUInt16BE(i+2),end=i+2+length
  valid(length>=2&&end<=source.length)
  if(k===0xc0){
   valid(!w&&length===17&&source[i+4]===8&&source[i+9]===3)
   w=source.readUInt16BE(i+7);h=source.readUInt16BE(i+5)
   valid(w>0&&w<=1920&&h>0&&h<=1920)
  }else if(k===0xdb)quant=true
  else if(k===0xc4)huffman=true
  else if(k===0xda){
   valid(w&&h&&quant&&huffman&&length===12&&source[i+4]===3&&end+2<source.length)
   for(let j=end;j<source.length-1;j++){
    if(source[j]!==255)continue
    const marker=source[++j]
    if(marker===0xd9){
     valid(j===source.length-1)
     chunks.push(source.subarray(i))
     return {w,h,data:Buffer.concat(chunks)}
    }
    valid(marker===0||(marker>=0xd0&&marker<=0xd7))
   }
   valid(false)
  }else if((k>=0xe0&&k<=0xef)||k===0xfe){i=end;continue}
  else valid(k===0xdd)
  chunks.push(source.subarray(i,end));i=end
 }
 valid(false)
}

export function reportPhotos({db,one,all,run,check,folder,vault,atomic}){
 db.exec(`CREATE TABLE IF NOT EXISTS report_photos(
  file TEXT PRIMARY KEY,visit TEXT NOT NULL REFERENCES structured_reports(visit),actor TEXT NOT NULL,
  created INTEGER NOT NULL,w INTEGER NOT NULL,h INTEGER NOT NULL,bytes INTEGER NOT NULL,
  draft_revision INTEGER,position INTEGER,target TEXT);
  CREATE TABLE IF NOT EXISTS photo_masters(
    preview TEXT PRIMARY KEY REFERENCES report_photos(file) ON DELETE CASCADE,
    storage TEXT UNIQUE NOT NULL, mime TEXT NOT NULL, size INTEGER NOT NULL);
  CREATE INDEX IF NOT EXISTS report_photos_visit ON report_photos(visit,position);`)
 const remove=file=>{try{unlinkSync(join(folder,file))}catch(e){if(e.code!=='ENOENT')console.warn('Verifique o armazenamento das fotos do laudo')}}
 function sweep(){
  const expired=all('SELECT file,storage FROM report_photos LEFT JOIN photo_masters ON preview=file WHERE draft_revision IS NOT NULL AND created<?',Date.now()-86400000)
  if(!expired.length)return
  atomic(()=>{for(const x of expired)run('DELETE FROM report_photos WHERE file=?',x.file)})
  expired.forEach(x=>{remove(x.file);if(x.storage)remove(x.storage)})
 }
 const cleanup=setInterval(sweep,3600000);cleanup.unref()
 const list=id=>all('SELECT file,target FROM report_photos WHERE visit=? AND position IS NOT NULL ORDER BY position',id)
  .map(r=>({file:r.file,...JSON.parse(r.target)}))
 async function upload(q,id,actor,revision,authorize){
  const allowed=()=>check(authorize()?.revision===revision,'A vistoria mudou. Atualize o painel antes de anexar fotos.',409)
  allowed()
  let full=null
  if(q.headers['x-inspecar-image']==='original'){
   full=await processPhoto(q,check)
  }
  if(!full)check(q.headers['content-type']==='image/jpeg','Selecione uma fotografia.')
  const chunks=[];let n=0
  if(!full)for await(const chunk of q){n+=chunk.length;check(n<=maxImage,'Foto maior que 1 MB após compressão.',413);chunks.push(chunk)}
  allowed()
  const {w,h,data}=jpeg(full?.preview||Buffer.concat(chunks),check)
  const used=one('SELECT count(*) AS n,coalesce(sum(bytes),0) AS size FROM report_photos WHERE visit=?',id)
  check(used.n<maxCount*2&&used.size+data.length<=maxTotal*2,'Limite temporário de envio atingido. Salve o rascunho.')
  const file=randomUUID(),master=full?randomUUID():null
  if(full){
   const stored=one('SELECT sum(size) total FROM photo_masters JOIN report_photos ON preview=file WHERE visit=?',id)
   check((stored.total||0)+full.main.length<=1536*MiB,'Limite de 1,5 GB de fotos por vistoria atingido.')
  }
  vault.fileWrite(file,data)
  try{
   if(master)vault.fileWrite(master,full.main)
   atomic(()=>{
    run('INSERT INTO report_photos VALUES(?,?,?,?,?,?,?,?,NULL,NULL)',file,id,actor,Date.now(),w,h,data.length,revision)
    if(master)run('INSERT INTO photo_masters VALUES(?,?,?,?)',file,master,full.mime,full.main.length)
   })
  }catch(e){remove(file);if(master)remove(master);throw e}
  return {file}
 }
 function download(id,file,r,actor,original){
  check(one('SELECT 1 FROM report_photos WHERE visit=? AND file=? AND (position IS NOT NULL OR actor=?)',id,file,actor),'Foto indisponível',404)
  const full=original&&one('SELECT storage,mime FROM photo_masters WHERE preview=?',file)
  const bytes=vault.fileRead(full?.storage||file)
  r.writeHead(200,{'Content-Type':full?.mime||'image/jpeg','Content-Length':bytes.length,'Cache-Control':'private, no-store','Content-Security-Policy':"default-src 'none'; sandbox",'Cross-Origin-Resource-Policy':'same-origin'})
  r.end(bytes)
 }
 function prepare(id,actor,revision,input,checklist,views,final,removed=[]){
  const stored=all('SELECT report_photos.*,storage FROM report_photos LEFT JOIN photo_masters ON preview=file WHERE visit=?',id)
  check(input!==undefined||!stored.some(x=>x.position!==null),'Este laudo tem fotos. Atualize o painel para continuar.',409)
  const requested=input===undefined?[]:input
  check(Array.isArray(requested)&&requested.length<=maxCount,'Até 150 fotos por laudo.')
  const used=new Set();let total=0
  const rows=requested.map((p,i)=>{
   const row=stored.find(x=>x.file===p?.file)
   check(row&&!used.has(row.file)&&(row.position!==null||(row.actor===actor&&row.draft_revision===revision)),'Foto ausente, repetida ou de outro rascunho. Recarregue a foto.',409)
   used.add(row.file);total+=row.bytes
   const target={}
   if(Number.isInteger(p.item)&&p.item>=0&&p.item<checklist.length){
    target.item=p.item;target.label='Item '+(p.item+1)+'  /  '+checklist[p.item]
   }else{
    const mark=Number.isInteger(p.view)&&Number.isInteger(p.mark)&&views[p.view]?.marks[p.mark]
    check(mark,'A foto precisa de um item ou peça do laudo.')
    target.view=p.view;target.mark=p.mark
    const number=views.slice(0,p.view).reduce((n,v)=>n+v.marks.length,p.mark+1)
    target.label='Vista '+(p.view+1)+'  /  Peça '+number+'  /  '+mark.part
   }
   check(!Object.hasOwn(p,'include'),'A tela de fotos mudou. Atualize a página antes de salvar.',409)
   check(typeof p.description==='string'&&p.description.length<=500,'Use até 500 caracteres na descrição da foto '+(i+1)+'.')
   target.description=p.description.normalize('NFC').replace(/[\u0000-\u001f\u007f-\u009f]/g,' ').trim()
   if(final)check(target.description.replace(/[\s\u200b-\u200f\u2060\ufeff]/g,''),'Descreva a foto '+(i+1)+' antes de finalizar o laudo.')
   return {file:row.file,w:row.w,h:row.h,target,load:()=>vault.fileRead(row.file)}
  })
  check(total<=maxTotal,'O conjunto de fotos ultrapassa 60 MB. Retire algumas fotos e salve novamente.')
  check(Array.isArray(removed)&&removed.length<=maxCount,'Lista de remoção inválida.')
  check(stored.every(x=>x.position===null||used.has(x.file)||removed.includes(x.file)),
   'Há fotos do rascunho que não foram carregadas. Atualize o painel antes de continuar.',409)
  const obsolete=stored.filter(x=>!used.has(x.file)&&(x.position!==null||x.draft_revision<=revision))
  return {
   photos:rows,
   commit(){
    for(const row of obsolete)run('DELETE FROM report_photos WHERE file=? AND visit=?',row.file,id)
    rows.forEach((row,index)=>run('UPDATE report_photos SET draft_revision=NULL,position=?,target=? WHERE file=? AND visit=?',index,JSON.stringify(row.target),row.file,id))
   },
   clean(){obsolete.forEach(x=>{remove(x.file);if(x.storage)remove(x.storage)})}
  }
 }
 return {upload,download,list,prepare}
}
