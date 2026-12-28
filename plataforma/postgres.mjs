import {Worker,MessageChannel,receiveMessageOnPort} from 'node:worker_threads'
import {AsyncLocalStorage} from 'node:async_hooks'
import pg from 'pg'
import {privacy} from './pg-fields.mjs'
import {bind,config} from './pg-config.mjs'

// Transactions in the legacy inspection engine stay on one backend connection.
// Independent paginated reads use the asynchronous pool.
export const actorScope=new AsyncLocalStorage()
export function postgres(keyPath){
 const {port1,port2}=new MessageChannel(),state=new SharedArrayBuffer(4),flags=new Int32Array(state)
 const thread=new Worker(new URL('./pg-worker.mjs',import.meta.url),{workerData:{port:port2,state,keyPath},transferList:[port2]})
 thread.unref()
 const pool=new pg.Pool({...config(),max:4,idleTimeoutMillis:15000,allowExitOnIdle:true})
 pool.on('error',()=>console.warn('Conexão ociosa encerrada.'))
 const fields=privacy(keyPath)
 function query(mode,sql,params){
  const n=Atomics.load(flags,0)
  port1.postMessage({mode,sql,params,who:actorScope.getStore()?.id||'system'})
  if(Atomics.wait(flags,0,n,24000)==='timed-out')process.exit(1)
  const response=receiveMessageOnPort(port1)?.message
  if(!response||response.fatal)process.exit(1)
  if(response.error){
   if(['23505','40001','40P01','55P03'].includes(response.error))
    throw Object.assign(Error('Registro duplicado ou atualizado em outra sessão. Confira o painel.'),{codeHTTP:409})
   throw Error('Erro de banco '+response.error)
  }
  return response.result
 }
 return {
  ...fields,exec:sql=>query('run',sql,[]),
  prepare:sql=>({get:(...a)=>query('one',sql,a),all:(...a)=>query('all',sql,a),run:(...a)=>query('run',sql,a)}),
  page:async(sql,...params)=>(await pool.query(bind(sql),params)).rows
 }
}
