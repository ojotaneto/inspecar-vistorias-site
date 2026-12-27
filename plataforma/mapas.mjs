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
   check(Number.isInteger(w)&&Number.isInteger(h)&&int(w-1,ink.maxSide)&&int(h-1,ink.maxSide)&&typeof seal==='boolean'&&text(title,60),'Vista inválida.')
   check(typeof data==='string'&&(size+=data.length)<=ink.maxData&&/^[A-Za-z0-9+/]+={0,2}$/.test(data),'Dados da imagem inválidos ou muito grandes.')
   check(Array.isArray(marks)&&marks.length<=ink.maxMarks,'Até 30 apontamentos por vista.')
   // Uma vista pode não apresentar ocorrências.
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
