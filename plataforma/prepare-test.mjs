import {migrate} from './migrate-pg.mjs'
import {mkdirSync} from 'node:fs'
import {join} from 'node:path'
export async function testDB(dir){
 if(!/^inspecar_test_[a-z0-9]+$/.test(process.env.PGDATABASE||'')||process.env.PUBLIC_ORIGIN)throw Error('Use banco PostgreSQL de teste vazio')
 const folder=join(dir,'teste')
 mkdirSync(folder,{recursive:true})
 await migrate(folder,{seed:true,secure:false})
}
