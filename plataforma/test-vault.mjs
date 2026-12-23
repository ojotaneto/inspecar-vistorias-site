import {DatabaseSync} from 'node:sqlite'
import {randomBytes,randomUUID} from 'node:crypto'
import {mkdirSync,mkdtempSync,writeFileSync,readFileSync,existsSync,rmSync} from 'node:fs'
import {spawnSync} from 'node:child_process'
import {join} from 'node:path';import {tmpdir} from 'node:os';import assert from 'node:assert/strict'
import {openVault} from './vault.mjs'
const p=mkdtempSync(join(tmpdir(),'inspecar-migration-')),cred=join(p,'keys'),stage=join(p,'stage')
try{mkdirSync(cred);mkdirSync(stage);const k=randomBytes(32);writeFileSync(join(cred,'inspecar-db-key'),k,{mode:0o600});process.env.CREDENTIALS_DIRECTORY=cred
 const db=new DatabaseSync(join(stage,'db.sqlite'));const id=randomUUID();db.exec("PRAGMA journal_mode=WAL; CREATE TABLE files(id TEXT,type TEXT); CREATE TABLE users(name TEXT,email TEXT); INSERT INTO users VALUES('Teste confidencial','private@example.org');");db.prepare("INSERT INTO files VALUES(?,'report')").run(id);db.close()
 const pdf=Buffer.from('%PDF-1.7\ncliente protegido\n%%EOF');writeFileSync(join(stage,id),pdf);writeFileSync(join(stage,'.inspecar-migration-stage'),'')
 const result=spawnSync(process.execPath,['migrate-vault.mjs',stage],{env:process.env,encoding:'utf8'});assert.equal(result.status,0,result.stderr)
 assert(!existsSync(join(stage,'db.sqlite')));assert(!readFileSync(join(stage,'db.enc')).includes(Buffer.from('private@example.org')));assert(!readFileSync(join(stage,id)).includes(pdf))
 let v=openVault(stage,{secure:true});assert.equal(v.prepare('SELECT email FROM users').get().email,'private@example.org');assert.deepEqual(v.fileRead(id),pdf);v.activate()
 v.exec('BEGIN IMMEDIATE');v.prepare("INSERT INTO users VALUES('new','new@example.org')").run();v.exec('ROLLBACK');v=openVault(stage,{secure:true});assert.equal(v.prepare('SELECT count(*) n FROM users').get().n,1)
 writeFileSync(join(cred,'inspecar-db-key'),randomBytes(32));assert.throws(()=>openVault(stage,{secure:true}))
 writeFileSync(join(cred,'inspecar-db-key'),k);const bad=readFileSync(join(stage,'db.enc'));bad[bad.length-1]^=1;writeFileSync(join(stage,'db.enc'),bad);assert.throws(()=>openVault(stage,{secure:true}))
 console.log('OK: SQLite legado/WAL, contagem, laudo, rollback transacional, chave errada e adulteração bloqueados.')
}finally{rmSync(p,{recursive:true,force:true})}
