import pg from 'pg'
import {config} from './pg-config.mjs'
import {mediaVault} from './vault.mjs'
import {statSync} from 'node:fs'
import {join} from 'node:path'
import {createHash} from 'node:crypto'
const folder=process.argv[2],vault=mediaVault(folder,{secure:true})
const c=new pg.Client(config())
await c.connect()
try{
 const refs=await c.query(`SELECT id, type='report' AS private, NULL::text AS hash FROM files
 UNION SELECT storage,true,NULL FROM photos
 UNION SELECT storage,true,sha FROM contract_files_v3
 UNION SELECT file,true,NULL FROM report_photos
 UNION SELECT storage,true,NULL FROM photo_masters
 UNION SELECT file,true,NULL FROM report_maps
 UNION SELECT file,true,NULL FROM scanner_files
 UNION SELECT id,true,NULL FROM vehicle_models
 UNION SELECT storage,true,hash FROM inspection_documents
 UNION SELECT storage,true,hash FROM inspection_document_archive`)
 for(const ref of refs.rows){
  if(!/^[0-9a-f-]{36}$/.test(ref.id)||!statSync(join(folder,ref.id)).isFile())throw Error('Anexo ausente')
  if(ref.private){
   const bytes=vault.fileRead(ref.id)
   if(ref.hash&&createHash('sha256').update(bytes).digest('hex')!==ref.hash)throw Error('Integridade de documento inválida')
  }
 }
 console.log('Referências de anexos verificadas:',refs.rowCount)
 const r=await c.query("SELECT count(*) n FROM manual_clients WHERE cpf IS NOT NULL AND cpf NOT LIKE 'pg1:%'")
 if(+r.rows[0].n)throw Error('CPF exposto')
 await c.query('ANALYZE')
}finally{await c.end()}
