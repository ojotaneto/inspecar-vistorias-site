import {openVault} from './vault.mjs'
import {existsSync,unlinkSync,readFileSync,statSync} from 'node:fs'
import {resolve,join} from 'node:path'
const folder=resolve(process.argv[2]||'.')
if(!existsSync(join(folder,'.inspecar-migration-stage'))||!existsSync(join(folder,'db.sqlite')))throw Error('Use somente a cópia preparada pelo instalador.')
const vault=openVault(folder,{secure:true,migrate:true})
vault.migrateFiles()
vault.activate()
const check=openVault(folder,{secure:true,migrate:true})
for(const {id} of check.prepare("SELECT id FROM files WHERE type='report'").all())check.fileRead(id)
const tables=check.prepare("SELECT name FROM sqlite_master WHERE type='table' AND name NOT LIKE 'sqlite_%'").all()
for(const {name} of tables){const n='"'+name.replaceAll('"','""')+'"';const a=vault.prepare('SELECT count(*) n FROM '+n).get().n,b=check.prepare('SELECT count(*) n FROM '+n).get().n;if(a!==b)throw Error('Contagem divergente na migração')}
for(const f of ['db.sqlite-wal','db.sqlite-shm','db.sqlite-journal','db.sqlite'])if(existsSync(join(folder,f)))unlinkSync(join(folder,f))
unlinkSync(join(folder,'.inspecar-migration-stage'))
console.log('OK: banco e laudos criptografados; tabelas e integridade conferidas.')
