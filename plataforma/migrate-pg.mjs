// Version 11: create a fresh database only. Never overwrite a populated target.
import {readFileSync, existsSync} from 'node:fs'
import {join} from 'node:path'
import {createHash} from 'node:crypto'
import assert from 'node:assert/strict'
import pg from 'pg'
import {config} from './pg-config.mjs'
import {protectedFields,privacy} from './pg-fields.mjs'
import {openVault,mediaVault} from './vault.mjs'
const ddl=readFileSync(new URL('./schema11.sql',import.meta.url),'utf8')
const tables=[...ddl.matchAll(/^CREATE TABLE (\w+)\(/gm)].map(x=>x[1]).filter(t=>!['schema_versions','admin_log'].includes(t))
const ident=s=>{if(!/^[a-z_][a-z_0-9]*$/i.test(s))throw Error('Identificador inválido');return '"'+s.toLowerCase()+'"'}
export async function migrate(folder,{secure=true,seed=false}={}){
 const vault=mediaVault(folder,{secure}),crypt=privacy(vault.keyPath)
 if(!seed&&!existsSync(join(folder,'db.enc')))throw Error('Base de origem ausente')
 const source=existsSync(join(folder,'db.enc'))?openVault(folder,{secure}):null
 const names=source?.prepare("SELECT name FROM sqlite_master WHERE type='table' AND name NOT LIKE 'sqlite_%'").all().map(x=>x.name)||[]
 if(names.some(t=>!tables.includes(t)))throw Error('Tabela desconhecida. Conferir versão antes de importar.')
 if(!seed){
  for(const t of tables)assert(names.includes(t),'Tabela ausente: '+t)
  assert.equal(source.prepare('PRAGMA integrity_check').get().integrity_check,'ok')
  assert.equal(source.prepare('PRAGMA foreign_key_check').all().length,0)
 }
 const client=new pg.Client(config())
 await client.connect()
 let total=0
 try{
  await client.query('BEGIN')
  await client.query("SET LOCAL statement_timeout='3min'")
  if((await client.query("SELECT 1 FROM pg_tables WHERE schemaname='public' LIMIT 1")).rowCount)throw Error('Destino já ocupado')
  await client.query(ddl)
  for(const t of tables){
   if(!names.includes(t))continue
   const keys=source.prepare('PRAGMA table_info('+ident(t)+')').all().map(c=>c.name)
   const columns=keys.map(k=>k.toLowerCase())
   if(t==='manual_clients')columns.push('cpf_key')
   const cols=columns.map(ident).join(',')
   const n=Number(source.prepare('SELECT count(*) n FROM '+ident(t)).get().n)
   for(let cursor=-1;;){
    const records=source.prepare('SELECT rowid AS _rid,* FROM '+ident(t)+' WHERE rowid>? ORDER BY rowid LIMIT 100').all(cursor)
    if(!records.length)break
    const args=[]
    const values=records.map(record=>{
     cursor=record._rid
     const row=keys.map(k=>{
      let v=record[k]
      if(v instanceof Uint8Array)v=Buffer.from(v)
      if(protectedFields[t]?.includes(k))v=crypt.encrypt(t+'.'+k,v)
      return v
     })
     if(t==='manual_clients')row.push(crypt.tag(record.cpf))
     return '('+row.map(v=>'$'+args.push(v)).join(',')+')'
    })
    const res=await client.query('INSERT INTO '+ident(t)+' ('+cols+') VALUES '+values.join(',')+' RETURNING '+cols,args)
    assert.equal(res.rowCount,records.length)
    for(let i=0;i<records.length;i++)for(const key of keys){
     const old=records[i][key]
     let v=res.rows[i][key.toLowerCase()]
     if(protectedFields[t]?.includes(key))v=crypt.decrypt(t+'.'+key,v)
     if(!(old instanceof Uint8Array?Buffer.from(old).equals(v):old===v))throw Error('Divergência em '+t+'.'+key)
    }
   }
   if((await client.query('SELECT count(*) n FROM '+ident(t))).rows[0].n!==n)throw Error('Contagem divergente em '+t)
   total+=n
  }
  await client.query('INSERT INTO schema_versions(version,key_check) VALUES(11,$1)',[crypt.tag('inspecar-key-11')])
  await client.query('REVOKE ALL ON SCHEMA public FROM PUBLIC')
  await client.query('REVOKE ALL ON FUNCTION record_admin() FROM PUBLIC')
  if(!seed){
   await client.query('GRANT USAGE ON SCHEMA public TO "inspecar-web"')
   await client.query('GRANT SELECT, INSERT, UPDATE, DELETE ON '+tables.map(ident).join(',')+' TO "inspecar-web"')
   await client.query('GRANT SELECT ON schema_versions TO "inspecar-web"')
   await client.query('GRANT USAGE ON SEQUENCE photos_seq_seq,digital_evidence_seq_seq TO "inspecar-web"')
  }
  await client.query('COMMIT')
  console.log('PostgreSQL: '+tables.length+' tabelas de negócio, '+total+' registros conferidos.')
 }catch(e){await client.query('ROLLBACK').catch(()=>{});throw e}finally{await client.end()}
}
if(process.argv[1]===new URL(import.meta.url).pathname){
 try{await migrate(process.argv[2])}catch(e){console.error('Importação interrompida.',e.code||e.message);process.exitCode=1}
}
