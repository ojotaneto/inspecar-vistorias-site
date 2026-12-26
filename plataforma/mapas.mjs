import ink from './public/tinta.js'
import {deflateSync,inflateSync} from 'node:zlib'
import {randomUUID} from 'node:crypto'
import {unlinkSync} from 'node:fs'
import {join} from 'node:path'

// Persist large binary drafts outside the in-memory database, using the existing encrypted vault.
export function reportMaps({db,run,one,folder,vault,check}){
 db.exec('CREATE TABLE IF NOT EXISTS report_maps(visit TEXT PRIMARY KEY REFERENCES structured_reports(visit),file TEXT NOT NULL)')
 const lookup=id=>one('SELECT file FROM report_maps WHERE visit=?',id)?.file
 function load(id){
  const file=lookup(id)
  return file?JSON.parse(vault.fileRead(file).toString()):[]
 }
 function save(id,views,atomic,update){
  const prev=lookup(id),next=views.length?randomUUID():null
  if(next)vault.fileWrite(next,Buffer.from(JSON.stringify(views)))
  try{atomic(()=>{
   update()
   if(next)run('INSERT OR REPLACE INTO report_maps VALUES(?,?)',id,next)
   else if(prev)run('DELETE FROM report_maps WHERE visit=?',id)
  })}catch(error){
   if(next&&lookup(id)!==next)try{unlinkSync(join(folder,next))}catch{}
   throw error
  }
  if(prev)try{unlinkSync(join(folder,prev))}catch{console.warn('Rascunho de mapa antigo preservado no cofre')}
 }
 function validate(views,final){
  check(Array.isArray(views)&&views.length<=ink.maxViews,'Limite de seis vistas por laudo.')
  const int=(i,max)=>Number.isInteger(i)&&i>=0&&i<max
  const text=(s,n)=>typeof s==='string'&&s.length<=n
  let size=0
  return views.map(view=>{
   const {w,h,data,marks,seal,title}=view||{}
   check(int(w-1,ink.maxSide)&&int(h-1,ink.maxSide)&&typeof seal==='boolean'&&text(title,60),'Vista inválida.')
   check(typeof data==='string'&&(size+=data.length)<=ink.maxData&&/^[A-Za-z0-9+/]+={0,2}$/.test(data),'Dados da imagem inválidos ou muito grandes.')
   check(Array.isArray(marks)&&marks.length<=ink.maxMarks,'Até 30 apontamentos por vista.')
   if(final)check(marks.length,'Marque uma peça ou remova a vista sem apontamentos.')
   const items=marks.map(m=>{
    const {points,color,part,note}=m||{}
    check(int(color,ink.colors.length)&&text(part,65)&&text(note,400)&&Array.isArray(points)&&points.length>0&&points.length<=40&&points.every(i=>int(i,w*h)),'Apontamento inválido.')
    if(final)check(part.trim()&&note.trim(),'Informe a peça e a observação de cada marcação.')
    return {points,color,part:part.trim(),note:note.trim()}
   })
   const clean={w,h,data,seal,title:title.trim(),marks:items}
   let pixels
   try{
    const gray=inflateSync(Buffer.from(data,'base64'),{maxOutputLength:w*h})
    if(gray.length!==w*h)throw Error()
    pixels=ink.paint(gray,ink.regions(gray,w,h,seal),items)
   }catch{check(false,'Mapa inválido. Confira os contornos e as marcações.')}
   return final?{...clean,compressed:deflateSync(pixels,{level:3})}:clean
  })
 }
 return {save,load,validate,lookup}
}

// One plate per view, with the graphic repeated when the list of findings spans several pages.
export function appendMaps(views,plate,obj,refs,hex,photos=[]){
 if(!views.length&&!photos.length)return
 const bold=obj.push('<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica-Bold /Encoding /WinAnsiEncoding >>')
 const dark='0.09 0.10 0.12',grey='0.30 0.33 0.37',accent='0.91 0.36 0.14'
 const rgb=c=>ink.colors[c].match(/\w\w/g).map(v=>(parseInt(v,16)/255).toFixed(3)).join(' ')
 const block=(x,y,w,h,c)=>c+' rg '+[x,y,w,h].join(' ')+' re f\n'
 const text=(x,y,s,n=10,c=dark,font='F1')=>c+' rg BT /'+font+' '+n+' Tf '+x+' '+y+' Td <'+hex(s)+'> Tj ET\n'
 const lines=(s,width)=>s.replace(/\s+/g,' ').split(/\n/).flatMap(par=>{
  const a=[];let line='',len=0
  for(const word of par.split(/\s+/)){
   for(const ch of (line?' ':'')+word){
    const v=/[ilI.,:! ']/.test(ch)?0.29:/[MW@%mw]/.test(ch)?0.95:/[A-ZÁÉÍÓÚÃÕÇ]/.test(ch)?0.78:0.61
    if(len+v>width){a.push(line);line='';len=0}
    if(ch!==' '||line){len+=v;line+=ch}
   }
  }
  if(line)a.push(line)
  return a
 })
 views.forEach(({title,compressed,w,h,marks},index)=>{
  const img=obj.push('<< /Type /XObject /Subtype /Image /Width '+w+' /Height '+h+' /ColorSpace /DeviceRGB /BitsPerComponent 8 /Filter /FlateDecode /Length '+compressed.length+' >>\nstream\n'+compressed.toString('latin1')+'\nendstream')
  const scale=Math.min(515/w,350/h),left=(595-w*scale)/2,bottom=720-h*scale
  const rows=marks.map((m,i)=>({i,color:m.color,part:lines(m.part,49),note:lines(m.note,76)}))
  let count=0
  while(rows.length){
   let stream=block(0,765,595,77,dark)+block(39,783,4,38,accent)+text(54,810,'INSPECAR    /    LAUDO DE VISTORIA',10,'1 0.64 0.4','B')+
    text(54,784,'Mapa de carroceria',20,'1 1 1','B')+text(476,790,plate,14,'1 1 1','B')+
    text(40,737,'VISTA '+String(index+1).padStart(2,'0'),10,grey,'B')+text(103,737,title||'Veículo',10,dark,'B')+
    'q '+[w*scale,0,0,h*scale,left,bottom].join(' ')+' cm /Car Do Q\n'
   const badge=(x,y,i)=>block(x-9,y-8,18,16,'1 1 1')+block(x-8,y-7,16,14,dark)+text(x-5,y-3,String(i+1).padStart(2,'0'),9,'1 1 1','B')
   marks.forEach((m,i)=>{
    const p=m.points[0]
    stream+=badge(left+(p%w+0.5)*scale,720-(Math.floor(p/w)+0.5)*scale,i)
   })
   let y=bottom-25
   stream+=text(40,y,'APONTAMENTOS'+(count++?'   /   CONTINUAÇÃO':''),10,grey,'B')
   y-=12
   while(rows.length){
    const row=rows[0],height=24+row.part.length*14+row.note.length*13
    if(y-height<48){if(y===bottom-37)throw Error('Texto excede o tamanho da página');break}
    stream+=block(40,y,515,0.6,'0.82 0.84 0.86')+block(40,y-height+7,5,height-14,rgb(row.color))+badge(60,y-19,row.i)
    let baseline=y-22
    for(const s of row.part){stream+=text(80,baseline,s,11,dark,'B');baseline-=14}
    for(const s of row.note){stream+=text(80,baseline,s,10,grey);baseline-=13}
    y-=height;rows.shift()
   }
   stream+=block(40,45,515,0.7,'0.82 0.84 0.86')+text(40,27,'INSPECAR    /    '+plate,9,grey,'B')+'%PAGE%'
   refs.push((obj.length+1)+' 0 R')
   obj.push('<< /Type /Page /Parent 2 0 R /MediaBox [0 0 595 842] /Resources << /Font << /F1 3 0 R /B '+bold+' 0 R >> /XObject << /Car '+img+' 0 R >> >> /Contents '+(obj.length+2)+' 0 R >>',{stream})
  }
 })
 // Two uncropped photographs per A4 page. Only explicitly released images are passed in.
 for(let first=0;first<photos.length;first+=2){
  let stream=block(0,765,595,77,dark)+block(39,783,4,38,accent)+text(54,810,'INSPECAR    /    LAUDO DE VISTORIA',10,'1 0.64 0.4','B')+
   text(54,784,'Registro fotográfico',20,'1 1 1','B')+text(476,790,plate,14,'1 1 1','B')
  const group=photos.slice(first,first+2),images=[]
  group.forEach(({w,h,load,target},i)=>{
   const bytes=load()
   const ref=obj.push('<< /Type /XObject /Subtype /Image /Width '+w+' /Height '+h+' /ColorSpace /DeviceRGB /BitsPerComponent 8 /Filter /DCTDecode /Length '+bytes.length+' >>\nstream\n'+bytes.toString('latin1')+'\nendstream')
   images.push('/Foto'+i+' '+ref+' 0 R')
   const top=737-i*345,height=group.length===1?614:268
   const scale=Math.min(515/w,height/h),bottom=top-49-height
   stream+=block(40,top-4,4,14,accent)+text(52,top,'FOTO '+String(first+i+1).padStart(2,'0'),10,grey,'B')
   lines(target.label,62).forEach((line,j)=>{stream+=text(117,top-13*j,line,10,dark,'B')})
   stream+=block(40,bottom,515,height,'0.96 0.96 0.96')+
    'q '+[scale*w,0,0,scale*h,(595-scale*w)/2,bottom+(height-scale*h)/2].join(' ')+' cm /Foto'+i+' Do Q\n'
  })
  stream+=block(40,45,515,0.7,'0.82 0.84 0.86')+text(40,27,'INSPECAR    /    '+plate,9,grey,'B')+'%PAGE%'
  refs.push((obj.length+1)+' 0 R')
  obj.push('<< /Type /Page /Parent 2 0 R /MediaBox [0 0 595 842] /Resources << /Font << /F1 3 0 R /B '+bold+' 0 R >> /XObject << '+images.join(' ')+' >> >> /Contents '+(obj.length+2)+' 0 R >>',{stream})
 }
 for(let i=0;i<refs.length;i++){
  const j=parseInt(refs[i])
  if(!obj[j].stream)continue
  const stream=obj[j].stream.replace('%PAGE%',text(475,27,'Página '+(i+1)+' de '+refs.length,9,grey))
  obj[j]='<< /Length '+stream.length+' >>\nstream\n'+stream+'\nendstream'
 }
}
