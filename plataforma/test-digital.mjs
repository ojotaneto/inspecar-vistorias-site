import {spawn} from 'node:child_process'
import {mkdtempSync,rmSync,readFileSync,readdirSync,writeFileSync} from 'node:fs'
import {tmpdir} from 'node:os';import {join} from 'node:path';import assert from 'node:assert/strict';import {generateKeyPairSync,sign} from 'node:crypto'
const dir=mkdtempSync(join(tmpdir(),'inspecar-contracts-')),base='http://127.0.0.1:3839',owner='owner@gmail.com',client='123-test.apps.googleusercontent.com'
const {publicKey,privateKey}=generateKeyPairSync('rsa',{modulusLength:2048}),jwk={...publicKey.export({format:'jwk'}),alg:'RS256',use:'sig',kid:'test'}
let child
async function start(){child=spawn(process.execPath,['--import','./deploy/mock-google.mjs','server.mjs'],{env:{...process.env,PUBLIC_ORIGIN:'',PORT:'3839',ADMIN_GOOGLE_EMAIL:owner,GOOGLE_CLIENT_ID:client,TEST_PUBLIC_KEY:JSON.stringify(jwk),MODE:'test',DATA_DIR:dir},stdio:['ignore','pipe','inherit']});await new Promise((ok,no)=>{const timer=setTimeout(()=>no(Error('startup')),6000);child.stdout.on('data',b=>{if(String(b).includes(base)){clearTimeout(timer);ok()}})})}
function session(){let cookies={};return async(path,data,status=200,headers={})=>{const r=await fetch(base+path,{redirect:'manual',method:data===undefined||data===null?'GET':'POST',body:data===undefined||data===null?undefined:Buffer.isBuffer(data)?data:JSON.stringify(data),headers:{Cookie:Object.entries(cookies).map(([k,v])=>k+'='+v).join('; '),Origin:base,...headers}});for(const set of r.headers.getSetCookie()){const [k,v]=set.split(';')[0].split('=');cookies[k]=v}let t=Buffer.from(await r.arrayBuffer());assert.equal(r.status,status,path+' '+t.toString().slice(0,200));return r.headers.get('content-type')?.includes('json')?JSON.parse(t):t}}
const encode=x=>Buffer.from(JSON.stringify(x)).toString('base64url')
async function google(req,email,sub,invite,role,status=200){const {nonce}=await req('/api/google/start',invite?{invite,role}:{}),n=Math.floor(Date.now()/1000),d=encode({alg:'RS256',kid:'test'})+'.'+encode({sub,iss:'https://accounts.google.com',email,email_verified:true,nonce,iat:n,exp:n+300,aud:client,name:'Teste '+sub});return req('/api/google',{credential:d+'.'+sign('RSA-SHA256',Buffer.from(d),privateKey).toString('base64url')},status)}
const a=session(),buyer=session(),seller=session(),outsider=session(),guest=session()
import {mercado} from './mercado.mjs'
const dig=(session,path,b,status)=>session('/api/contracts/digital/'+path,b,status)
const create=async(kind,more={})=>{
 const link=await dig(a,'create',{kind,day:'2027-04-01',...more})
 assert.equal(link.travel,kind==='busca'?0:10000)
 const body={token:link.url.split('=')[1]}
 if(kind!=='visita'){
  assert.equal((await dig(buyer,'open',body)).unbound,true)
  const account=(await buyer('/api/start')).me.id
  await dig(outsider,'bind',{...body,account,confirm:true},403)
  await dig(buyer,'generate',{...form,...body},403)
  await dig(buyer,'bind',{...body,account,confirm:true})
 }
 await dig(outsider,'open',body,403)
 return body
}
const form={name:'Teste Neto',phone:'81912345678',email:'buyer@example.org',cpf:'52998224725',plate:'ABC1D23',vehicle:'Modelo 2024',place:'Recife',sellerPhone:'81912345678',sellerPhoneConfirm:'(81) 91234-5678',fuel:'Híbrido flex'}
const signDoc=(s,c,more={},status)=>dig(s,'sign',{id:c.id,hash:c.hash,accept:true,name:s===a?'Representante':form.name,cpf:s===a?'11144477735':form.cpf,...more},status)
const get=async(s,id)=>(await s('/api/contracts/mine')).find(x=>x.id===id)
const pay=async(id,kind,value)=>{
 const c=await get(buyer,id),bill=c.dues.find(x=>x.kind===kind)
 assert.equal(bill.value,value)
 const data={...bill,id,method:'pix'}
 await dig(buyer,'pay',{...data,method:'card'},409)
 await dig(buyer,'pay',{...data,value:1},409)
 const order=await dig(buyer,'pay',data)
 assert.equal((await dig(buyer,'pay',data)).id,order.id)
 await buyer('/api/check',{id:order.id,simulate:true})
 await dig(buyer,'pay',data,409)
}
try{
 await start();await google(a,owner,'owner');await google(buyer,form.email,'buyer');await google(outsider,'outsider@example.org','outsider')
 await dig(guest,'create',{},401);await dig(outsider,'create',{},404)
 const link=await create('completa',{email:'ignored@example.org',travel:1})
 const linked=(await dig(a,'links',{})).find(x=>x.kind==='completa')
 assert.equal(linked.email,form.email)
 await dig(outsider,'bind',{...link,account:(await outsider('/api/start')).me.id,confirm:true},403)
 await dig(buyer,'generate',{...form,...link,email:'spoof@example.org'},400)
 await dig(outsider,'open',link,403)
 await a('/admin/item',{id:'completa',price:99000})
 assert.equal((await dig(buyer,'open',link)).price,88900)
 await dig(buyer,'generate',{...form,...link,cpf:'11111111111'},400)
 await dig(buyer,'generate',{...form,...link,sellerPhoneConfirm:''},400)
 await dig(buyer,'generate',{...form,...link,sellerPhoneConfirm:'81912345679'},400)
 const o=await buyer('/api/buy',{id:'placa',expected:3990,plate:form.plate})
 await buyer('/api/check',{id:o.id,simulate:true})
 const {id}=await dig(buyer,'generate',{...form,...link,price:1})
 await dig(buyer,'generate',{...form,...link},409)
 const c=await get(buyer,id),v=c.target
 assert.deepEqual(c.breakdown,{price:88900,credit:3990,travel:10000,fee:10000})
 assert.match(c.body,/integralmente descontado/)
 assert.equal((await get(a,id)).breakdown,undefined)
 assert(c.body.includes('769,10'));assert(c.body.replaceAll(' ',' ').includes('Custos operacionais + deslocamento de R$ 100,00'));assert(!c.body.includes('endoscopia opcional'))
 await signDoc(outsider,c,{},404);await signDoc(buyer,c,{hash:'bad'},409)
 const inviteData={id,visit:v}
 await dig(buyer,'seller-invite',inviteData,403)
 await dig(outsider,'seller-status',{id},404)
 await a('/api/laudos/seller-invite',{id:v},409)
 await a('/api/laudos/staff',{email:'inspector@example.org',name:'Teste',active:true})
 const inspector=session()
 await google(inspector,'inspector@example.org','inspector')
 await inspector('/api/laudos/seller-invite',{id:v},404)
 await a('/api/laudos/assign',{id:v,email:'inspector@example.org'})
 await signDoc(buyer,c);await signDoc(buyer,c,{},409)
 await signDoc(a,await get(a,id))
 const s=(await a('/api/contracts/admin')).find(x=>x.target===v&&x.kind==='vendedor')
 await dig(buyer,'seller-invite',inviteData,403)
 await buyer('/api/laudos/seller-invite',{id:v},404)
 const shared=s.delivery
 assert.match(shared.text,/Teste Neto/)
 assert.match(shared.text,/Modelo 2024 · ABC1D23 · Híbrido flex/)
 assert(!shared.text.includes(form.cpf))
 assert(!JSON.stringify(await buyer('/api/me')).includes(shared.url))
 assert.deepEqual((await inspector('/api/laudos/data')).visits.find(x=>x.id===v).delivery,shared)
 assert.deepEqual(await inspector('/api/laudos/seller-invite',{id:v}),shared)
 await a('/api/laudos/assign',{id:v,email:''})
 await inspector('/api/laudos/seller-invite',{id:v},404)
 await a('/api/laudos/start',{id:v},400)
 assert.equal(shared.phone,'5581912345678')
 assert.equal((await dig(buyer,'seller-status',{id}))[0].signed,false)
 const t=shared.url.split('=')[1]
 await buyer('/api/contracts/claim',{token:t,role:'seller'},403)
 await google(session(),owner,'owner',t,'seller',403)
 await google(session(),'inspector@example.org','inspector',t,'seller',403)
 await google(session(),form.email,'buyer',t,'seller',403)
 await google(seller,'seller@example.org','seller',t,'seller')
 await seller('/api/contracts/claim',{token:t,role:'seller'})
 await outsider('/api/contracts/claim',{token:t,role:'seller'},403)
 await google(session(),'other@example.org','other',t,'seller',403)
 await signDoc(seller,await get(seller,s.id),{km:'50200',document:form.cpf,plugs:'on'})
 assert.equal((await dig(buyer,'seller-status',{id}))[0].signed,true)
 await dig(buyer,'seller-invite',inviteData,403)
 await a('/api/laudos/seller-invite',{id:v},409)
 await seller('/api/contracts/claim',{token:t,role:'seller'},404)
 assert.deepEqual((await get(a,s.id)).delivery,{signed:true})
 assert.equal((await get(a,s.id)).km,'50200')
 await a('/api/laudos/start',{id:v},400)
 await a('/admin/included-query',{id:v},409)
 await pay(id,'sinal',18000)
 await buyer('/admin/included-query',{id:v},404)
 assert.equal((await a('/admin/included-query',{id:v})).result,(await buyer('/api/check',{id:o.id})).result)
 await dig(buyer,'pay',{id,ref:v,kind:'saldo',value:76910,method:'pix'},409)
 await a('/api/laudos/template',{kind:'completa',body:'Estrutura | Longarina',approved:true})
 await a('/api/laudos/start',{id:v})
 const checklist=(await a('/api/laudos/data')).visits.find(x=>x.id===v).report.checklist
 assert(checklist.some(x=>x.includes('Câmara de combustão')))
 await a('/api/laudos/finish',{id:v,revision:0,answers:Object.fromEntries(checklist.map((_,i)=>[i,{status:'OK'}])),vehicle:'Teste',km:'50200',conclusion:'Aprovado',notes:'Teste'})
 await a('/admin/release',{id:v},400)
 await pay(id,'saldo',76910);await a('/admin/release',{id:v})
 assert((await buyer('/api/me')).visits[0].report)
 const l2=await create('cautelar')
 const second=await dig(buyer,'generate',{...form,...l2})
 assert((await get(buyer,second.id)).body.includes('269,90'))
 await signDoc(buyer,await get(buyer,second.id));await signDoc(a,await get(a,second.id))
 await pay(second.id,'sinal',18000)
 const diesel=await dig(buyer,'generate',{...form,...await create('completa'),fuel:'Diesel'})
 assert((await get(buyer,diesel.id)).body.includes('sem acesso à câmara'))
 assert.equal((await get(a,diesel.id)).quote.credit,0)
 const main=await dig(buyer,'generate',{...form,...await create('busca'),wish:'Corolla',budget:8000000})
 const ch=await get(buyer,main.id)
 assert(ch.body.replaceAll(' ',' ').includes('R$ 100,00 por vistoria'));await signDoc(buyer,ch);await signDoc(a,ch);await pay(ch.id,'busca',148990)
 const visit=await create('visita',{caseId:ch.target})
 await dig(buyer,'generate',{...form,...visit})
 await pay(ch.id,'deslocamento',10000)
 const childVisit=(await buyer('/api/me')).visits.find(v=>v.newContract===ch.id)
 const auth=(await a('/api/contracts/admin')).find(x=>x.target===childVisit.id&&x.kind==='vendedor')
 const invite=auth.delivery.url.split('=')[1]
 await seller('/api/contracts/claim',{role:'seller',token:invite})
 await signDoc(seller,await get(seller,auth.id),{km:'50200',document:form.cpf,plugs:'on'})
 for(let i=0;i<2;i++)assert.equal((await a('/admin/included-query',{id:childVisit.id})).status,'concluída')
 const cancel=await create('cautelar')
 for(const i of await dig(a,'links',{}))await dig(a,'cancel',{id:i.id})
 await dig(buyer,'open',cancel,403)
 const mp=mercado({},'https://example.com',true)
 assert.equal(mp.enabled,false);assert.equal(mp.total(8000),null)
 const test=mercado({MP_ENABLED:'true',MP_ACCESS_TOKEN:'fake',MP_COLLECTOR_ID:'15',MP_FEE_BPS:'500'},'https://example.com',true)
 assert.equal(test.total(9500),10000)
 const request=globalThis.fetch
 try{
  globalThis.fetch=async(url,opts)=>{assert.equal(JSON.parse(opts.body).payment_methods.installments,12);return Response.json({collector_id:15,init_point:'https://www.mercadopago.com.br/test'})}
  await test.checkout('test','teste',10000)
  globalThis.fetch=async()=>Response.json({results:[{id:4,payment_type_id:'credit_card',live_mode:true,collector_id:15,status:'approved',transaction_amount:100,transaction_amount_refunded:0,currency_id:'BRL',installments:12,external_reference:'test'}]})
  assert.equal(await test.approved('test',10001),undefined)
  assert.equal(await test.approved('test',10000),4)
 }finally{globalThis.fetch=request}
 console.log('OK digital, Pix simulado, saldo protegido, CarHunter, Mercado Pago sem rede')
}finally{child?.kill();rmSync(dir,{recursive:true,force:true})}
