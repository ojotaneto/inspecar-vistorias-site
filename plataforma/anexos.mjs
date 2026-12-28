import {randomUUID,createHash} from 'node:crypto'
import {unlinkSync} from 'node:fs'
import {join} from 'node:path'
export function attachments({db,vault,folder}){
 const drop=id=>{
  if(!id||!/^[a-f0-9-]{36}$/.test(id))return
  try{unlinkSync(join(folder,id))}catch(e){if(e.code!=='ENOENT')console.warn('Anexo antigo preservado por falha de remoção.')}
 }
 function write(data){
  const id=randomUUID()
  vault.fileWrite(id,data)
  return id
 }
 // The encrypted database is committed only after all new files are readable.
 function migrate(){
  let count=0
  for(const table of ['photos','inspection_documents','inspection_document_archive']){
   if(!db.prepare('PRAGMA table_info('+table+')').all().some(c=>c.name==='storage'))
    db.exec('ALTER TABLE '+table+' ADD COLUMN storage TEXT')
   for(const {rowid} of db.prepare('SELECT rowid FROM '+table+' WHERE storage IS NULL').all()){
    const record=db.prepare('SELECT * FROM '+table+' WHERE rowid=?').get(rowid)
    const data=Buffer.from(record.bytes)
    if(!data.length||record.hash&&record.hash!==createHash('sha256').update(data).digest('hex'))throw Error('Falha de integridade no anexo')
    const id=write(data)
    if(!vault.fileRead(id).equals(data))throw Error('Falha de leitura no anexo')
    db.prepare('UPDATE '+table+' SET storage=?,bytes=? WHERE rowid=?').run(id,Buffer.alloc(0),rowid)
    count++
   }
  }
  if(count)db.exec('VACUUM')
  db.exec('PRAGMA optimize')
  return count
 }
 return {migrate,write,drop}
}
