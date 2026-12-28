import {testDB} from './prepare-test.mjs'
import {spawn} from 'node:child_process'
import {mkdtempSync,rmSync,readFileSync,readdirSync,writeFileSync} from 'node:fs'
import {tmpdir} from 'node:os';import {join} from 'node:path';import assert from 'node:assert/strict';import {generateKeyPairSync,sign} from 'node:crypto'
const dir=mkdtempSync(join(tmpdir(),'inspecar-contracts-')),base='http://127.0.0.1:3839',owner='owner@gmail.com',client='123-test.apps.googleusercontent.com'
const {publicKey,privateKey}=generateKeyPairSync('rsa',{modulusLength:2048}),jwk={...publicKey.export({format:'jwk'}),alg:'RS256',use:'sig',kid:'test'}
await testDB(dir)
let child
async function start(){child=spawn(process.execPath,['--import','./deploy/mock-google.mjs','server.mjs'],{env:{...process.env,PUBLIC_ORIGIN:'',PORT:'3839',ADMIN_GOOGLE_EMAIL:owner,GOOGLE_CLIENT_ID:client,TEST_PUBLIC_KEY:JSON.stringify(jwk),MODE:'test',DATA_DIR:dir},stdio:['ignore','pipe','inherit']});await new Promise((ok,no)=>{const timer=setTimeout(()=>no(Error('startup')),6000);child.stdout.on('data',b=>{if(String(b).includes(base)){clearTimeout(timer);ok()}})})}
function session(){let cookies={};return async(path,data,status=200,headers={})=>{const r=await fetch(base+path,{redirect:'manual',method:data===undefined||data===null?'GET':'POST',body:data===undefined||data===null?undefined:Buffer.isBuffer(data)?data:JSON.stringify(data),headers:{Cookie:Object.entries(cookies).map(([k,v])=>k+'='+v).join('; '),Origin:base,...headers}});for(const set of r.headers.getSetCookie()){const [k,v]=set.split(';')[0].split('=');cookies[k]=v}let t=Buffer.from(await r.arrayBuffer());assert.equal(r.status,status,path+' '+t.toString().slice(0,200));return r.headers.get('content-type')?.includes('json')?JSON.parse(t):t}}
const encode=x=>Buffer.from(JSON.stringify(x)).toString('base64url')
async function google(req,email,sub,invite,role,status=200){const {nonce}=await req('/api/google/start',invite?{invite,role}:{}),n=Math.floor(Date.now()/1000),d=encode({alg:'RS256',kid:'test'})+'.'+encode({sub,iss:'https://accounts.google.com',email,email_verified:true,nonce,iat:n,exp:n+300,aud:client,name:'Teste '+sub});return req('/api/google',{credential:d+'.'+sign('RSA-SHA256',Buffer.from(d),privateKey).toString('base64url')},status)}
const a=session(),buyer=session(),seller=session(),outsider=session(),guest=session()
const signed=n=>Buffer.from('%PDF-1.7\n/ByteRange [0 1 2 3] /Contents <'+n+'>\n%%EOF')
const validation=Buffer.from('%PDF-1.7\nRelatorio simulado\n%%EOF')
const doc=(id,stage)=>'/api/contracts/document?id='+id+'&stage='+stage
const cpath=x=>'/api/contracts/'+x
const verify=id=>a(cpath('verify'),{id,signers:true,integrity:true,authority:true,proof:'Somente simulação de teste'})
const makeInvite=async(id,who)=>{let r=await a(cpath('invite'),{id});assert.equal(r.role,who);return r.url.split(who==='seller'?'=':'#')[1]}
async function signBuyer(id){await buyer(doc(id,'buyer'),signed('01'));await a(doc(id,'company'),signed('02'));await a(doc(id,'validation'),validation);await verify(id)}
async function signSeller(id,email,sub){const s=session(),token=await makeInvite(id,'seller');assert.equal((await google(s,email,sub,token,'seller')).role,'seller');await s(doc(id,'seller'),signed('03'));await a(doc(id,'validation'),validation);await verify(id);return s}
const fields={cpf:'123.456.789-00',contact:'comprador@example.org',representative:'Neto',vehicle:'Veículo de teste 2024',km:'10000',place:'Local teste',sellerPhone:'81933334444',sellerPhoneConfirm:'+55 81 93333-4444',travel:1200}
try{
 await start();await google(a,owner,'owner');await google(buyer,'buyer@example.org','buyer');await google(outsider,'outsider@example.org','outsider')
 const user=(await buyer('/api/start')).me.id
 const {id:v}=await a('/admin/visit',{user,plate:'ABC1D23',service:'cautelar',day:'2027-01-01',status:'Agendada'})
 const {buyer:bid,seller:sid}=await a(cpath('generate'),{kind:'visit',target:v,...fields})
 const bPdf=await buyer(doc(bid,'original'));assert.match(bPdf.toString(),/%PDF-1.4/)
 writeFileSync('/tmp/inspecar-cautelar-test.pdf',bPdf)
 await guest(doc(bid,'original'),null,401);await outsider(doc(bid,'original'),null,404);await buyer(doc(sid,'original'),null,404)
 await a('/api/laudos/start',{id:v},400)
 await a(cpath('invite'),{id:sid},409)
 const bt=await makeInvite(bid,'buyer');await buyer(cpath('claim'),{token:bt,role:'buyer'})
 await a(doc(bid,'company'),signed('02'),409);await signBuyer(bid)
 const t=await makeInvite(sid,'seller');await buyer(cpath('claim'),{token:t,role:'seller'},403);await buyer(cpath('claim'),{token:t,role:'buyer'},404)
 assert.equal((await google(seller,'seller@example.org','seller',t,'seller')).role,'seller')
 await outsider(cpath('claim'),{token:t,role:'seller'},403)
 await google(guest,'bad@example.org','bad',t,'seller',403)
 assert.equal((await seller('/api/start')).me.role,'seller');await seller('/admin/data',null,404);await seller(doc(bid,'original'),null,404)
 assert.equal((await seller('/api/me')).contracts.length,1);assert.equal((await seller('/api/me')).orders.length,0)
 const sellerPdf=await seller(doc(sid,'original'));writeFileSync('/tmp/inspecar-vendedor-test.pdf',sellerPdf)
 await seller(doc(sid,'seller'),validation,400);await seller(doc(sid,'seller'),signed('03'));await seller(doc(sid,'seller'),signed('04'),409)
 await a(doc(sid,'validation'),validation);await verify(sid)
 await seller(doc(sid,'validation'),null,404)
 await buyer(doc(bid,'company'));await buyer(doc(bid,'validation'),null,404)
 assert.equal((await buyer(cpath('mine')))[0].verified,true)
 await a('/api/laudos/template',{kind:'cautelar',body:'Estrutura | Longarina',approved:true})
 await a('/admin/release',{id:v},400)
 const deposit=await reviewedBill({confirmed:true,method:'pix',user,ref:v,kind:'sinal',accepted:true,proof:'teste',travel:1200,credit:''});assert.equal(deposit.value,18000)
 await buyer('/api/check',{id:deposit.id,simulate:true});await a('/api/laudos/start',{id:v})
 await a('/api/laudos/finish',{id:v,revision:0,answers:{0:{status:'OK'}},vehicle:'Teste',km:'10000',conclusion:'Aprovado',notes:'Teste'})
 const report=(await a('/api/laudos/data')).visits.find(x=>x.id===v).pdfId
 await buyer('/file/'+report,null,403);await a('/admin/release',{id:v},400)
 const balance=await reviewedBill({confirmed:true,method:'pix',user,ref:v,kind:'saldo'});assert.equal(balance.value,26990)
 await buyer('/api/check',{id:balance.id,simulate:true});await a('/admin/release',{id:v})
 await buyer('/file/'+report);await seller('/file/'+report,null,404);await outsider('/file/'+report,null,403)
 const {id:caseId}=await a('/admin/case',{user,wish:'Corolla',budget:8000000,step:'Em busca'})
 const ch=await a(cpath('generate'),{kind:'case',target:caseId,...fields});await signBuyer(ch.buyer)
 const {id:visit2}=await a('/admin/visit',{user,plate:'DEF2G34',service:'completa',caseId,day:'2027-01-02',status:'Agendada'})
 const chSeller=await a(cpath('generate'),{kind:'visit',target:visit2,...fields});assert.equal(chSeller.buyer,null)
 await a('/api/laudos/start',{id:visit2},400);await signSeller(chSeller.seller,'seller2@example.org','seller2')
 assert.equal((await a('/api/laudos/data')).visits.find(x=>x.id===visit2).verified,true)
 const {id:mechanical}=await a('/admin/visit',{user,plate:'GHI3J45',service:'completa',day:'2027-01-03',status:'Agendada'})
 const mech=await a(cpath('generate'),{kind:'visit',target:mechanical,...fields});writeFileSync('/tmp/inspecar-mecanica-test.pdf',await buyer(doc(mech.buyer,'original')));writeFileSync('/tmp/inspecar-carhunter-test.pdf',await buyer(doc(ch.buyer,'original')))
 await signBuyer(mech.buyer)
 const old=await makeInvite(mech.seller,'seller');await makeInvite(mech.seller,'seller');await google(session(),'seller3@example.org','seller3',old,'seller',404)
 const stored=join(dir,'teste');assert(!readdirSync(stored).includes('db.sqlite'));for(const f of readdirSync(stored).filter(n=>n!==' .test-key'&&n!=='.test-key')){const data=readFileSync(join(stored,f));assert(!data.includes(Buffer.from('comprador@example.org'))&&!data.includes(Buffer.from('123.456.789-00'))&&!data.includes(Buffer.from('%PDF-')))}
 child.kill();await new Promise(ok=>child.once('exit',ok));await start()
 const again=session();await google(again,'buyer@example.org','buyer');assert((await again(cpath('mine'))).some(c=>c.id===bid&&c.verified));await again('/file/'+report)
 console.log('OK: quatro modelos, convites, Google vendedor, isolamento, verificação manual, liberação por pagamento e finalização, criptografia e persistência após reinício.')
}finally{child?.kill();rmSync(dir,{recursive:true,force:true})}

async function reviewedBill(data){
 const path='/admin/bill'
 await a(path,data,409)
 const {token}=await a(path,{...data,confirmed:false,preview:true})
 return a(path,{...data,token})
}
