import pg from 'pg'
import {workerData} from 'node:worker_threads'
import {privacy,protectedFields} from './pg-fields.mjs'
import {config,bind} from './pg-config.mjs'
const {port,state,keyPath}=workerData
const flags=new Int32Array(state),client=new pg.Client(config())
const fields=privacy(keyPath),protectedOids=new Map()
let actor='',failed=false
function deliver(o){
 port.postMessage(o)
 Atomics.add(flags,0,1);Atomics.notify(flags,0)
}
client.on('error',()=>{failed=true})
async function start(){
 await client.connect()
 const {rows}=await client.query('SELECT key_check FROM schema_versions WHERE version=11')
 if(rows[0]?.key_check!==fields.tag('inspecar-key-11'))throw Error('Chave ou versão incorreta')
 for(const r of (await client.query("SELECT oid,relname FROM pg_class WHERE relnamespace='public'::regnamespace")).rows)
  if(Object.hasOwn(protectedFields,r.relname))protectedOids.set(r.oid,r.relname)
}
const connected=start().catch(e=>{failed=true;console.error('Falha de inicialização PostgreSQL',e.code||'versão ou chave')})
port.on('message',async({sql,params,mode,who})=>{
 try{
  await connected
  if(failed)throw Error('Conexão encerrada')
  if(who!==actor&&sql!=='ROLLBACK'){
   await client.query("SELECT set_config('inspecar.actor',$1,false)",[who])
   actor=who
  }
  const result=await client.query(bind(sql),params)
  if(sql==='ROLLBACK')actor=''
  if(mode==='run')return deliver({result:{changes:result.rowCount}})
  for(const f of result.fields){
   const t=protectedOids.get(f.tableID)
   if(t&&protectedFields[t].includes(f.name)){
    for(const r of result.rows)r[f.name]=fields.decrypt(t+'.'+f.name,r[f.name])
   }
  }
  for(const r of result.rows)for(const [name,alias] of [['caseid','caseId'],['cardurl','cardUrl'],['cardtotal','cardTotal']])
   if(Object.hasOwn(r,name)){r[alias]=r[name];delete r[name]}
  deliver({result:mode==='one'?result.rows[0]:result.rows})
 }catch(e){
  if(sql==='ROLLBACK')actor=''
  if(!process.env.PUBLIC_ORIGIN)console.error('PG',e.code,e.message,sql.slice(0,180))
  deliver({error:e.code||'database',fatal:failed||e.code?.startsWith('08')})
 }
})
