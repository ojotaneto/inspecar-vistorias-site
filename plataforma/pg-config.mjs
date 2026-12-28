import pg from 'pg'
for(const oid of [20,1700])pg.types.setTypeParser(oid,s=>{
 const n=Number(s)
 if(!Number.isSafeInteger(n))throw Error('Número fora da faixa suportada')
 return n
})
export const config=()=>{
 const {PGUSER:user,PGHOST:host,PGPORT,PGDATABASE:database}=process.env
 if(!user||!host||!PGPORT||!database)throw Error('Defina a instância PostgreSQL da INSPECAR.')
 if(process.env.PUBLIC_ORIGIN&&(!host.startsWith('/')||database!=='inspecar'))throw Error('A produção exige um socket PostgreSQL local dedicado.')
 return {user,host,port:Number(PGPORT),database,application_name:'inspecar-v11',connectionTimeoutMillis:5000,statement_timeout:15000,idle_in_transaction_session_timeout:25000,options:'-c search_path=public -c lock_timeout=5000'}
}
export const bind=sql=>{
 let n=0
 return sql.replace(/'([^']|'')*'|\?|\buser\b/gi,t=>t==='?'?'$'+(++n):t[0]==="'"?t:'"user"')
}
