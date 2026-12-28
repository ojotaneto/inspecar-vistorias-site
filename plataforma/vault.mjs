import {DatabaseSync} from 'node:sqlite'
import {randomBytes, createCipheriv, createDecipheriv, createHash, timingSafeEqual} from 'node:crypto'
import {existsSync,readFileSync,writeFileSync,openSync,closeSync,fsyncSync,renameSync,unlinkSync,chmodSync,statSync} from 'node:fs'
import {join,dirname} from 'node:path'
const MAGIC=Buffer.from('INSPECAR-VAULT-1\0'),LIMIT=128*1024*1024
const privateFile=(path,data)=>{const tmp=path+'.'+randomBytes(12).toString('hex')+'.tmp';let fd
 try{fd=openSync(tmp,'wx',0o600);writeFileSync(fd,data);fsyncSync(fd);closeSync(fd);fd=null;renameSync(tmp,path);const d=openSync(dirname(path),'r');try{fsyncSync(d)}finally{closeSync(d)}}
 finally{if(fd!=null)closeSync(fd);if(existsSync(tmp))unlinkSync(tmp)}
}
function encryption(key,context){
 const derived=createHash('sha256').update(key).update('\0'+context).digest()
 return {
 encrypt(data){const iv=randomBytes(12),c=createCipheriv('aes-256-gcm',derived,iv);c.setAAD(MAGIC);const ciphertext=Buffer.concat([c.update(data),c.final()]);return Buffer.concat([MAGIC,iv,c.getAuthTag(),ciphertext])},
 decrypt(data){if(!data.subarray(0,MAGIC.length).equals(MAGIC))throw Error('Arquivo protegido inválido');const p=MAGIC.length,d=createDecipheriv('aes-256-gcm',derived,data.subarray(p,p+12));d.setAAD(MAGIC);d.setAuthTag(data.subarray(p+12,p+28));return Buffer.concat([d.update(data.subarray(p+28)),d.final()])}
 }
}
export function openVault(folder,{secure=false,migrate=false}={}){
 if(typeof DatabaseSync.prototype.serialize!=='function'||typeof DatabaseSync.prototype.deserialize!=='function')throw Error('Node incompatível com banco protegido')
 const legacy=join(folder,'db.sqlite'),path=join(folder,'db.enc'),keyPath=secure?join(process.env.CREDENTIALS_DIRECTORY||'/nonexistent','inspecar-db-key'):join(folder,'.test-key')
 if(!secure&&!existsSync(keyPath)&&!existsSync(path))privateFile(keyPath,randomBytes(32))
 const key=readFileSync(keyPath);if(key.length!==32)throw Error('Chave de armazenamento inválida')
 const crypto=encryption(key,'sqlite'),files=id=>encryption(key,'file:'+id)
 const db=new DatabaseSync(':memory:')
 if(existsSync(path)){if(statSync(path).size>LIMIT+128)throw Error('Banco protegido excede limite operacional');db.deserialize(crypto.decrypt(readFileSync(path)));if(existsSync(legacy)&&!migrate)throw Error('Migração incompleta: banco legado presente')}
 else if(existsSync(legacy)){
  if(secure&&!migrate)throw Error('Migração protegida precisa ser instalada antes de iniciar')
  if(statSync(legacy).size>LIMIT)throw Error('Banco supera capacidade desta versão. Nenhum dado alterado.')
  const old=new DatabaseSync(legacy);try{old.exec('PRAGMA wal_checkpoint(TRUNCATE); PRAGMA journal_mode=DELETE');const data=old.serialize();if(data.length>LIMIT)throw Error('Banco excede limite');db.deserialize(data)}finally{old.close()}
 }
 if(secure&&!migrate&&!existsSync(path))throw Error('Banco protegido ausente: restaurar backup antes de iniciar')
 db.exec('PRAGMA foreign_keys=ON; PRAGMA temp_store=MEMORY; PRAGMA secure_delete=ON;')
 if(db.prepare('PRAGMA quick_check').get().quick_check!=='ok')throw Error('Banco inválido')
 let tx=false,started=false,poisoned=false
 const fail=e=>{poisoned=true;console.error('Falha na persistência criptografada; serviço encerrado para evitar perda de dados.');process.exitCode=1;setImmediate(()=>process.exit(1));throw e}
 const persist=()=>{try{const data=db.serialize();if(data.length>LIMIT)throw Error('Banco protegido excede limite operacional');privateFile(path,crypto.encrypt(data))}catch(e){fail(e)}}
 const dbProxy={
  exec(sql){if(poisoned)throw Error('Banco indisponível');const cmd=sql.trim().toUpperCase()
   if(cmd==='BEGIN IMMEDIATE'||cmd==='BEGIN'){db.exec(sql);tx=true;return}
   if(cmd==='ROLLBACK'){db.exec(sql);tx=false;return}
   if(cmd==='COMMIT'){db.exec(sql);tx=false;if(started)persist();return}
   db.exec(sql);if(started&&!tx&&!/^PRAGMA\b/.test(cmd))persist()
  },
  prepare(sql){if(poisoned)throw Error('Banco indisponível');const s=db.prepare(sql);return {get:(...a)=>s.get(...a),all:(...a)=>s.all(...a),run:(...a)=>{const r=s.run(...a);if(started&&!tx)persist();return r}}},
  activate(){persist();started=true},
  persist,
  fileWrite(id,bytes){if(!/^[a-f0-9-]{36}$/.test(id))throw Error('ID inválido');const p=join(folder,id);if(existsSync(p))throw Error('Arquivo já existe');privateFile(p,files(id).encrypt(bytes))},
  fileRead(id){if(!/^[a-f0-9-]{36}$/.test(id))throw Error('ID inválido');return files(id).decrypt(readFileSync(join(folder,id)))},
  migrateFiles(){for(const {id} of db.prepare("SELECT id FROM files WHERE type='report'").all()){if(!/^[a-f0-9-]{36}$/.test(id))throw Error('ID de laudo legado inválido');const p=join(folder,id);const b=readFileSync(p);if(b.subarray(0,MAGIC.length).equals(MAGIC))files(id).decrypt(b);else{if(!b.subarray(0,5).equals(Buffer.from('%PDF-')))throw Error('Laudo legado inválido');privateFile(p,files(id).encrypt(b))}}}
 }
 return dbProxy
}
export function protectedBackup(folder,keyPath,destination){
 const key=readFileSync(keyPath);if(key.length!==32)throw Error('Chave inválida')
 const crypto=encryption(key,'sqlite'),p=join(folder,'db.enc')
 const data=readFileSync(p);crypto.decrypt(data);privateFile(destination,data)
}

// PostgreSQL uses only the encrypted file store. No SQLite database is opened here.
export function mediaVault(folder,{secure}){
 const keyPath=secure?join(process.env.CREDENTIALS_DIRECTORY,'inspecar-db-key'):join(folder,'.test-key')
 if(!secure&&!existsSync(keyPath))privateFile(keyPath,randomBytes(32))
 const key=readFileSync(keyPath)
 if(key.length!==32)throw Error('Chave de anexos inválida.')
 const file=id=>{
  if(!/^[a-f0-9-]{36}$/.test(id))throw Error('Arquivo inválido.')
  return join(folder,id)
 }
 return {
  keyPath,
  fileWrite(id,bytes){const p=file(id);if(existsSync(p))throw Error('Arquivo existente');privateFile(p,encryption(key,'file:'+id).encrypt(bytes))},
  fileRead(id){return encryption(key,'file:'+id).decrypt(readFileSync(file(id)))}
 }
}
