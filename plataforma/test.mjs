import {spawn} from 'node:child_process'
import {mkdtempSync,rmSync} from 'node:fs'
import {tmpdir} from 'node:os'
import {join} from 'node:path'
import assert from 'node:assert/strict'
import {randomUUID,generateKeyPairSync,sign} from 'node:crypto'
const dir=mkdtempSync(join(tmpdir(),'inspecar-')),pass=randomUUID(),base='http://127.0.0.1:3838'
const owner='owner@gmail.com',client='123-test.apps.googleusercontent.com'
const {publicKey,privateKey}=generateKeyPairSync('rsa',{modulusLength:2048})
const jwk={...publicKey.export({format:'jwk'}),alg:'RS256',use:'sig',kid:'test'}
const child=spawn(process.execPath,['--import','./deploy/mock-google.mjs','server.mjs'],{env:{...process.env,PUBLIC_ORIGIN:'',PORT:'3838',ADMIN_GOOGLE_EMAIL:owner,GOOGLE_CLIENT_ID:client,TEST_PUBLIC_KEY:JSON.stringify(jwk),MODE:'test',DATA_DIR:dir},stdio:['ignore','pipe','inherit']})
const session=()=>{let cookie='';return async(path,data,status=200,headers={})=>{
 const r=await fetch(base+path,{redirect:'manual',method:data?'POST':'GET',body:data?(Buffer.isBuffer(data)?data:JSON.stringify(data)):undefined,headers:{Cookie:cookie,Origin:base,...headers}})
 cookie=r.headers.get('set-cookie')?.split(';')[0]||cookie
 const t=await r.text()
 assert.equal(r.status,status,path+' '+t.slice(0,140));return r.headers.get('content-type')?.includes('json')?JSON.parse(t):t
}}
const a=session(),c=session(),x=session()
try{
 await new Promise((resolve,reject)=>{const timer=setTimeout(()=>reject(Error('startup')),6000);child.stdout.on('data',b=>{if(String(b).includes(base)){clearTimeout(timer);resolve()}})})
 await c('/admin/data',null,404)
 await c('/admin.js',null,404)
 const missing=await c('/nao-existe',null,404)
 assert.match(missing,/Página não encontrada/)
 assert.doesNotMatch(missing,/admin|Google/i)
 assert.doesNotMatch(await c('/'),/href="\/admin"/)
 for(const path of ['/admin','/admin/','/admin.html','/admin?next=x']){
  const res=await fetch(base+path,{redirect:'manual'})
  assert.equal(res.status,404);assert.equal(res.headers.get('location'),null);assert.equal(await res.text(),missing)
 }
 await a('/api/auth',{email:'admin@inspecar.local',password:pass},403)
 await a('/api/auth',{email:owner,password:pass,register:true,name:'Fake'},403)
 const encode=x=>Buffer.from(JSON.stringify(x)).toString('base64url')
 async function token(req,extra={}){
  const {nonce}=await req('/api/google/start',{})
  const now=Math.floor(Date.now()/1000)
  const data=encode({alg:'RS256',kid:'test'})+'.'+encode({sub:'123',iss:'https://accounts.google.com',email:owner,email_verified:true,nonce,iat:now,exp:now+300,aud:client,...extra})
  return data+'.'+sign('RSA-SHA256',Buffer.from(data),privateKey).toString('base64url')
 }
 for(const extra of [{aud:'other'},{email_verified:false},{exp:1},{nonce:'incorrect'},{iss:'other'},{azp:'other'}])
  await a('/api/google',{credential:await token(a,extra)},401)
 await a('/api/google',{credential:(await token(a))+'bad'},401)
 const other=session()
 const used=await token(other,{email:'other@gmail.com',sub:'321'})
 assert.equal((await other('/api/google',{credential:used,role:'admin',email:owner})).role,'client')
 await other('/api/google',{credential:used},401)
 assert.equal(await other('/admin',null,404),missing)
 await other('/admin/data',null,404)
 await other('/admin/upload',{},404)
 await other('/admin.js',null,404)
 await other('/admin/item',{},404)
 assert.equal((await a('/api/google',{credential:await token(a)})).role,'admin')
 await a('/admin')
 await a('/admin.js')
 const stranger=session()
 await stranger('/api/google',{credential:await token(stranger,{sub:'222'})},403)
 await a('/api/out',{})
 await a('/admin/data',null,404)
 await a('/api/google',{credential:await token(a)})
 console.log('OK • Google simulado, conta exclusiva, assinatura, nonce, expiração, senha antiga, rotas e logout')
 for(const [req,email] of [[c,'a@example.org'],[x,'b@example.org']])await req('/api/auth',{register:true,email,name:'Teste',password:pass})
 assert.equal(await c('/admin',null,404),missing)
 await c('/admin/data',null,404)
 const listing={name:'Corolla',km:34000,year:2023,price:12300000,category:'Sedã',city:'Recife',description:'Avaliado',status:'Rascunho',checked:false}
 await session()('/admin/listing',listing,404)
 await c('/admin/listing',listing,404)
 const record=await a('/admin/listing',listing)
 const img=await a('/admin/listing/photo?id='+record.id,Buffer.from('ffd8ff010203','hex'))
 const photo='/foto/'+img.id
 await c(photo,null,404);assert.equal((await c('/api/listings')).length,0)
 await a('/admin/listing',{...listing,...record,status:'Disponível'},400)
 await a('/admin/listing',{...listing,...record,checked:true,status:'Disponível'})
 assert.equal((await session()('/api/listings'))[0].cover,img.id)
 await c(photo);await c('/admin/listing/photo?id='+record.id,Buffer.from('ffd8ff','hex'),404)
 await c('/admin/listing/remove-photo',{...record,photo:img.id},404)
 await c('/admin/listing',{...listing,...record,status:'Vendido'},404)
 await a('/admin/listing',{...listing,...record,status:'Vendido'})
 assert.equal((await c('/api/listings')).length,0);await c(photo,null,404)
 await a('/admin/listing/remove-photo',{...record,photo:img.id})
 console.log('OK • acesso exclusivo do proprietário, fotos e visibilidade da vitrine')
 const user=(await c('/api/start')).me.id,plate='ABC1D23',confirm=id=>c('/api/check',{id,simulate:true})
 const pay=await c('/api/buy',{id:'placa',expected:3990,plate})
 assert(!pay.paid);await x('/api/check',{id:pay.id},404)
 const paid=await confirm(pay.id);assert(paid.result);assert.equal((await confirm(pay.id)).paid,paid.paid)
 const v={user,service:'completa',day:'2027-01-01',plate,status:'Agendada'}
 const {id}=await a('/admin/visit',v)
 const bill=kind=>a('/admin/bill',{user,ref:id,kind,accepted:true,proof:'Contrato teste',credit:pay.id,travel:1200})
 const deposit=await bill('sinal');assert.equal(deposit.value,9200)
 await confirm(deposit.id)
 await a('/admin/bill',{user,ref:id,kind:'saldo'},400)
 await a('/admin/visit',{...v,id,status:'Realizada'})
 const pdf=Buffer.from('%PDF-1.7\n%%EOF')
 const file=await a('/admin/upload?title=Laudo&type=report&ext=pdf&parent='+id,pdf)
 await a('/admin/release',{id},400);await c('/file/'+file.id,null,403)
 const balance=await bill('saldo');assert.equal(balance.value,76910)
 await confirm(balance.id);await a('/admin/release',{id})
 await x('/file/'+file.id,null,403);await c('/file/'+file.id)
 const {id:caseId}=await a('/admin/case',{user,wish:'Onix',step:'Em busca',budget:6500000})
 await a('/admin/car',{caseId,name:'Onix',price:6000000,link:'https://www.olx.com.br/',status:'Selecionado'})
 const ch=await a('/admin/bill',{user,ref:caseId,kind:'busca'});assert.equal(ch.value,148990)
 await a('/admin/visit',{...v,caseId})
 await a('/admin/item',{id:'completa',price:99000});assert.match(await c('/'),/R\$ 990/)
 const lesson=await a('/admin/upload?title=Video&type=lesson&ext=mp4&parent=curso',Buffer.from('0000ftypisom0000'))
 await c('/file/'+lesson.id,null,403)
 const course=await c('/api/buy',{id:'curso',expected:4990})
 await confirm(course.id);await c('/file/'+lesson.id,null,206,{Range:'bytes=0-5'})
 await x('/file/'+lesson.id,null,403)
 const book=await a('/admin/upload?title=Ebook&type=ebook&ext=pdf&parent=guia',pdf)
 await confirm((await c('/api/buy',{id:'guia',expected:499})).id);await c('/file/'+book.id)
 await c('/api/buy',{id:'app',expected:1990},400)
 assert.equal((await a('/admin/data')).orders.filter(x=>x.paid).reduce((n,o)=>n+o.value,0),95589)
 console.log('OK • conta, acesso, consulta, sinal, saldo, laudo, CarHunter, preços, cursos, PDF e receita')
}finally{child.kill();await new Promise(r=>child.once('exit',r));rmSync(dir,{recursive:true,force:true})}
