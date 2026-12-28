import {testDB} from './prepare-test.mjs'
import {renderReport} from './relatorio.mjs'
import {deflateSync} from 'node:zlib'
import ink from './public/tinta.js'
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
import {mercado} from './mercado.mjs'
const dig=(session,path,b,status)=>session('/api/contracts/digital/'+path,b,status)
const create=async(kind,more={})=>{
 const link=await dig(a,'create',{kind,day:'2027-04-01',...more})
 assert.equal(link.travel,kind==='busca'?0:10000)
 const body={token:link.url.split('=')[1]}
 if(kind!=='busca'){
  const uri='/api/vistoria?id='+link.id
  const pending=await a(uri)
  assert.equal(pending.url,link.url)
  await guest(uri,null,401);await buyer(uri,null,404)
 }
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
 const data={...bill,id,method:kind==='saldo'?'maquineta':'pix',confirmed:true}
 const records=async()=> (await a('/admin/data')).orders.filter(x=>x.paid)
 const total=rows=>rows.reduce((n,o)=>n+o.value,0)
 const before=total(await records())
 await dig(buyer,'pay',data,403)
 await buyer('/admin/receipt',data,404)
 await seller('/admin/receipt',data,404)
 await guest('/admin/receipt',data,404)
 await a('/admin/receipt',{...data,value:1},409)
 await a('/admin/receipt',{...data,method:'card'},400)
 await a('/admin/receipt',{...data,confirmed:false},400)
 const preview={...data,confirmed:false,preview:true}
 await buyer('/admin/receipt',preview,404)
 await seller('/admin/receipt',preview,404)
 await guest('/admin/receipt',preview,404)
 await a('/admin/receipt',data,409)
 const review=()=>a('/admin/receipt',preview)
 const first=await review()
 assert.equal(first.name,form.name)
 assert.equal(first.value,value)
 assert.equal(first.ref,data.ref)
 await a('/admin/receipt/cancel',{token:first.token})
 await a('/admin/receipt',{...data,token:first.token},409)
 const second=await review()
 await a('/admin/receipt',{...data,method:data.method==='pix'?'maquineta':'pix',token:second.token},409)
 await a('/admin/receipt',{...data,token:second.token},409)
 const third=await review()
 const another=session()
 await google(another,owner,'owner')
 await another('/admin/receipt',{...data,token:third.token},409)
 await a('/admin/receipt',{...data,token:third.token},403,{Origin:'https://example.invalid'})
 assert.equal(total(await records()),before)
 const order=await a('/admin/receipt',{...data,token:third.token})
 await a('/admin/receipt',{...data,token:third.token},409)
 assert.equal(order.value,value)
 assert(order.paid)
 await a('/admin/receipt',data,409)
 const rows=await records()
 assert.equal(total(rows),before+value)
 const match=rows.filter(o=>o.ref===data.ref&&o.kind===kind)
 assert.equal(match.length,1)
 assert.equal(match[0].method,kind==='saldo'?'Maquineta':'Pix')
 assert.equal((await buyer('/api/me')).orders.find(x=>x.id===order.id).pix,null)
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
 const uri='/api/vistoria?id='+v
 await outsider(uri,null,404)
 const initial=await buyer(uri)
 assert.equal(initial.progress.client,null)
 assert.equal(initial.money.balance,76910)
 assert(!initial.delivery&&!initial.url&&!initial.report)
 assert(initial.agreement.sign)
 assert.equal(initial.place,form.place)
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
 const assigned=await inspector(uri)
 await inspector('/admin/receipt',{id,ref:v,kind:'sinal',method:'pix',confirmed:true,value:18000},404)
 assert(assigned.inspector&&!assigned.money&&!assigned.customer.cpf&&!assigned.staff)
 const contractPdf='/api/contracts/document?id='+id+'&stage=buyer&visit='+v
 await inspector(contractPdf)
 assert(!(await buyer(uri)).delivery)
 await a('/api/laudos/assign',{id:v,email:''})
 await inspector(uri,null,404)
 await inspector(contractPdf,null,404)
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
 await seller(uri,null,404)
 assert(!(await buyer(uri)).progress.ready)
 await pay(id,'sinal',18000)
 assert((await buyer(uri)).progress.ready)
 await buyer('/admin/included-query',{id:v},404)
 assert.equal((await a('/admin/included-query',{id:v})).result,(await buyer('/api/check',{id:o.id})).result)
 await dig(buyer,'pay',{id,ref:v,kind:'saldo',value:76910,method:'pix'},403)
 await a('/admin/receipt',{id,ref:v,kind:'saldo',value:76910,method:'pix',confirmed:true},409)
 await a('/api/laudos/template',{kind:'completa',body:'Estrutura | Longarina',approved:true})
 await a('/api/laudos/start',{id:v})
 assert((await a(uri)).report.editable)
 assert(!(await buyer(uri)).report)
 const checklist=(await a('/api/laudos/data')).visits.find(x=>x.id===v).report.checklist
 assert(checklist.some(x=>x.includes('Câmara de combustão')))
 // An enclosed panel with two separate regions and an open background.
 const pixels=Buffer.alloc(48*36,255)
 for(let i=2;i<=45;i++)pixels[2*48+i]=pixels[33*48+i]=0
 for(let i=2;i<=33;i++)pixels[48*i+2]=pixels[48*i+45]=pixels[48*i+24]=0
 const closed=ink.regions(pixels,48,36,false)
 assert(closed[0]<0&&closed[500]>0&&closed[510]>0&&closed[500]!==closed[510])
 pixels[2*48+10]=255
 assert(ink.regions(pixels,48,36,false)[500]<0)
 assert(ink.regions(pixels,48,36,true)[500]>0)
 const mark={points:[500,510],color:0,part:'Capô',note:'Repintura identificada.'}
 const vista={w:48,h:36,data:deflateSync(pixels).toString('base64'),seal:true,title:'Frente',marks:[mark]}
 const models='/api/laudos/modelos'
 const model={brand:'Toyota',model:'Hilux',generation:'',years:'',body:'Picape',views:['Frente','Traseira','Lateral esquerda','Lateral direita','Superior'].map(title=>({...vista,title,marks:[]}))}
 await buyer(models,null,404)
 await buyer(models,model,404)
 await a(models,{...model,views:model.views.slice(0,4)},400)
 await a(models,{...model,views:[vista,...model.views.slice(1)]},400)
 const added=await a(models,model)
 assert.deepEqual((await a(models)).models,[added])
 const original=models+'?model='+added.id
 assert.deepEqual((await a(original)).views,model.views)
 await buyer(original,null,404)
 const route='/api/laudos/mapas?id='+v
 await buyer(route,null,404);await inspector(route,null,404)
 const reportInput={id:v,revision:0,answers:Object.fromEntries(checklist.map((_,i)=>[i,{status:'OK'}])),vehicle:'Teste',km:'50200',conclusion:'Aprovado',notes:'Teste'}
 for(const bad of [{data:'ABCD'},{w:65000},{marks:[mark,mark]},{marks:[{...mark,points:[0]}]}]){
  await a('/api/laudos/save',{...reportInput,maps:[{...vista,...bad}]},400)
 }
 // Local 8 x 8 JPEG from a blank canvas. No customer files or external services.
 const photoBytes=Buffer.from('/9j/4AAQSkZJRgABAQAAAQABAAD/2wBDAAMCAgICAgMCAgIDAwMDBAYEBAQEBAgGBgUGCQgKCgkICQkKDA8MCgsOCwkJDRENDg8QEBEQCgwSExIQEw8QEBD/2wBDAQMDAwQDBAgEBAgQCwkLEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBD/wAARCAAIAAgDASIAAhEBAxEB/8QAFQABAQAAAAAAAAAAAAAAAAAAAAn/xAAUEAEAAAAAAAAAAAAAAAAAAAAA/8QAFAEBAAAAAAAAAAAAAAAAAAAAAP/EABQRAQAAAAAAAAAAAAAAAAAAAAD/2gAMAwEAAhEDEQA/AJVAA//Z','base64')
 const photoUrl='/api/laudos/foto?id='+v,attach=photoUrl+'&revision=0',jpeg={'Content-Type':'image/jpeg'}
 await guest(photoUrl,null,401);await buyer(photoUrl,null,404);await inspector(photoUrl,null,404)
 await buyer(attach,photoBytes,404,jpeg)
 await a(attach,Buffer.from('not a photo'),400,jpeg)
 await a(attach,photoBytes,400)
 await a(attach,photoBytes.subarray(0,-2),400,jpeg)
 await a(attach,Buffer.alloc(1024*1024+1),413,jpeg)
 const fullHeaders={...jpeg,'x-inspecar-image':'original'}
 await a(attach,Buffer.from('invalid'),400,fullHeaders)
 const itemPhoto={...await a(attach,photoBytes,200,fullHeaders),item:0,description:'Vista da longarina.'}
 const shown={...await a(attach,photoBytes,200,fullHeaders),view:0,mark:0,description:'Marca no capô.'}
 const photos=[itemPhoto,shown]
 for(const bad of [[shown,shown],[{...itemPhoto,item:900}],[{...shown,view:1}],[{...shown,description:'a'.repeat(501)}]]){
  await a('/api/laudos/save',{...reportInput,maps:[vista],photos:bad},bad[0]===shown?409:400)
 }
 await a('/api/laudos/save',{...reportInput,maps:[vista],photos:[{...itemPhoto,include:false}]},409)
 // Original multi-page PDF fixtures without production data.
 const scanRoute='/api/laudos/scanner?id='+v,scanPost=scanRoute+'&revision=0'
 const pdfHeaders={'Content-Type':'application/pdf','X-Scanner-Name':encodeURIComponent('Diagnóstico inicial.pdf')}
 const sample=vehicle=>renderReport({...reportInput,vehicle,plate:'AAA0000',day:'2027-04-01',service:'completa',author:'Teste',checklist:[],views:[],photos:[],version:1})
 const pdf1=sample('Scanner Inicial'),pdf2=sample('Scanner Final')
 await guest(scanRoute,null,401)
 await buyer(scanPost,pdf1,404,pdfHeaders)
 await inspector(scanPost,pdf1,404,pdfHeaders)
 await a(scanPost,Buffer.from('%PDF-1.4\ninvalid\n%%EOF'),400,pdfHeaders)
 await a(scanPost,photoBytes,400,pdfHeaders)
 await a(scanPost,pdf1,400)
 const scan1=await a(scanPost,pdf1,200,pdfHeaders)
 const discarded=await a(scanPost,pdf2,200,pdfHeaders)
 assert.equal(scan1.pages,2)
 assert(readFileSync(join(dir,'teste',scan1.file)).subarray(0,16).toString().startsWith('INSPECAR-VAULT-1'))
 const preview=scanRoute+'&file='+scan1.file
 assert((await a(preview)).subarray(0,5).toString()==='%PDF-')
 await buyer(preview,null,404);await inspector(preview,null,404)
 const scanner={files:[scan1.file,discarded.file],note:'Leitura inicial'}
 await a('/api/laudos/save',{...reportInput,scanner:{note:'',files:[scan1.file,scan1.file]}},400)
 await a('/api/laudos/save',{...reportInput,scanner:{note:'',files:[itemPhoto.file]}},409)
 await a('/api/laudos/save',{...reportInput,scanner,maps:[vista],photos:[itemPhoto,{...shown,description:''}]})
 assert.deepEqual((await a(scanRoute)).files,[scan1,discarded])
 assert.equal((await a(route)).scanner.note,scanner.note)
 await a(scanPost,pdf1,409,pdfHeaders)
 const scan2=await a(scanRoute+'&revision=1',pdf2,200,{...pdfHeaders,'X-Scanner-Name':'Final.pdf'})
 const finalScanner={files:[scan1.file,scan2.file],note:'Falha P0106 registrada.\nSegunda leitura sem falhas presentes.'}
 await a('/api/laudos/save',{...reportInput,photos,maps:[vista],revision:1},409)
 await a('/api/laudos/save',{...reportInput,photos,maps:[vista],revision:1,scanner:finalScanner},409)
 finalScanner.removed=[discarded.file]
 const draft=await a(route)
 assert.equal(draft.revision,1)
 assert.deepEqual(draft.maps,[vista])
 assert.deepEqual(draft.photos.map(({label,...rest})=>rest),[itemPhoto,{...shown,description:''}])
 assert(readFileSync(join(dir,'teste',itemPhoto.file)).subarray(0,16).toString().startsWith('INSPECAR-VAULT-1'))
 await a(attach,photoBytes,409,jpeg)
 const privateUrl=photoUrl+'&file='+itemPhoto.file
 const pg=(await import('pg')).default,pgTest=new pg.Client()
 await pgTest.connect()
 const stats=(await pgTest.query('SELECT count(DISTINCT storage) n,count(*) total FROM photo_masters WHERE preview IN ($1,$2)',[itemPhoto.file,shown.file])).rows[0]
 assert.equal(Number(stats.n),1);assert.equal(Number(stats.total),2)
 assert.equal((await pgTest.query("SELECT count(*) n FROM digital_docs WHERE meta NOT LIKE 'pg1:%' OR body NOT LIKE 'pg1:%'")).rows[0].n,0)
 await pgTest.end()
 const fullUrl=privateUrl+'&original=1'
 await buyer(fullUrl,null,404);await inspector(fullUrl,null,404);await guest(fullUrl,null,401)
 assert((await a(fullUrl)).subarray(0,2).equals(Buffer.from([255,216])))
 await buyer(privateUrl,null,404);await inspector(privateUrl,null,404)
 await a('/api/laudos/finish',{...reportInput,scanner:finalScanner,revision:1,maps:[vista]},409)
 await a('/api/laudos/finish',{...reportInput,scanner:finalScanner,revision:1,maps:[{...vista,marks:[{...mark,note:""}]}]},400)
 for(const description of [undefined,null,' ','\n\t','\u200b','a'.repeat(501)]){
  await a('/api/laudos/finish',{...reportInput,scanner:finalScanner,photos:[itemPhoto,{...shown,description}],revision:1,maps:[vista]},400)
 }
 await a('/api/laudos/finish',{...reportInput,scanner:finalScanner,photos:[shown],revision:1,maps:[vista]},409)
 assert.equal((await a(route)).revision,1)
 await a('/api/laudos/finish',{...reportInput,scanner:finalScanner,photos,revision:1,maps:[vista,{...vista,title:'Lateral'}]})
 assert.deepEqual((await a(original)).views,model.views)
 const mapPdf=await a('/api/laudos/pdf?id='+v)
 await a(scanPost,pdf1,409,pdfHeaders)
 await a(scanRoute+'&file='+discarded.file,null,404)
 await buyer(preview,null,404)
 assert.deepEqual((await a(scanRoute)).files,[scan1,scan2])
 const hex=s=>Buffer.from(s,'latin1').toString('hex')
 const positions=['Diagnóstico eletrônico','Falha P0106 registrada.','Parecer final','Evidências / ','Scanner Inicial','Scanner Final'].map(x=>mapPdf.indexOf(hex(x)))
 assert(positions.every((n,i)=>n>0&&(!i||n>positions[i-1])),positions.join(','))
 if(process.env.SCANNER_TEST_OUTPUT)writeFileSync(process.env.SCANNER_TEST_OUTPUT,mapPdf)
 assert(Number(mapPdf.toString('latin1').match(/\/Count (\d+)/)[1])>=5)
 assert.equal(mapPdf.toString('latin1').split('/Subtype /Image').length,5)
 assert.equal(mapPdf.toString('latin1').split('/DCTDecode').length,3)
 assert(mapPdf.includes(Buffer.from(Buffer.from(mark.part,'latin1').toString('hex'))))
 for(const p of photos)assert(mapPdf.includes(Buffer.from(Buffer.from(p.description,'latin1').toString('hex'))))
 assert.deepEqual((await a(photoUrl)).photos.map(p=>p.description),photos.map(p=>p.description))
 assert.equal((await a(privateUrl)).readUInt16BE(0),0xffd8)
 await a(attach,photoBytes,409,jpeg)
 await a(route,null,404)
  await a('/admin/release',{id:v},400)
 assert.equal((await buyer(uri)).file,null)
 assert(!(await a(uri)).progress.canRelease)
 await pay(id,'saldo',76910)
 assert((await a(uri)).progress.canRelease)
 assert.equal((await buyer(uri)).file,null)
 await a('/admin/release',{id:v})
 assert((await buyer(uri)).file)
 assert.deepEqual(await buyer('/file/'+(await buyer(uri)).file),mapPdf)
 await buyer(privateUrl,null,404)
 assert((await buyer('/api/me')).visits[0].report)
 const l2=await create('cautelar')
 const second=await dig(buyer,'generate',{...form,...l2})
 assert((await get(buyer,second.id)).body.includes('269,90'))
 await signDoc(buyer,await get(buyer,second.id));await signDoc(a,await get(a,second.id))
 await pay(second.id,'sinal',18000)
 const outOfOrder=await buyer('/api/vistoria?id='+second.visit)
 assert(outOfOrder.progress.first&&!outOfOrder.progress.seller&&!outOfOrder.progress.ready)
 assert(!outOfOrder.agreement.dues.length)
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
 const childPanel=await buyer('/api/vistoria?id='+childVisit.id)
 assert(childPanel.caseVisit&&childPanel.progress.first&&!childPanel.progress.seller)
 assert.equal(childPanel.money.initial,10000)
 assert.equal(childPanel.money.balance,0)
 const auth=(await a('/api/contracts/admin')).find(x=>x.target===childVisit.id&&x.kind==='vendedor')
 const invite=auth.delivery.url.split('=')[1]
 await seller('/api/contracts/claim',{role:'seller',token:invite})
 await signDoc(seller,await get(seller,auth.id),{km:'50200',document:form.cpf,plugs:'on'})
 for(let i=0;i<2;i++)assert.equal((await a('/admin/included-query',{id:childVisit.id})).status,'concluída')
 await a('/api/laudos/start',{id:childVisit.id})
 const childScan='/api/laudos/scanner?id='+childVisit.id
 await a(childScan+'&file='+scan1.file,null,404)
 await a(childScan+'&revision=0',pdf1,200,pdfHeaders)
 await buyer(childScan,null,404)
 const cancel=await create('cautelar')
 for(const i of await dig(a,'links',{}))await dig(a,'cancel',{id:i.id})
 await dig(buyer,'open',cancel,403)
 {
 // Operações privadas, inclusive quando os dados opcionais coincidem com uma conta existente.
 const endpoint='/admin/avulsa',internalID=crypto.randomUUID()
 const info={id:internalID,plate:'REC3F15',vehicle:'Modelo 2025',service:'express',status:'pending',value:39000,customer:{name:form.name,phone:form.phone,email:form.email,cpf:form.cpf}}
 await buyer(endpoint,info,404)
 await a(endpoint,info)
 await a(endpoint,info,409)
 const internalURL='/api/vistoria?id='+internalID
 assert.equal((await a(internalURL)).order.value,39000)
 assert(!(await buyer('/api/me')).visits.some(r=>r.id===internalID))
 for(const client of [buyer,inspector,outsider,seller])await client(internalURL,null,404)
 await a('/api/laudos/assign',{id:internalID,email:'inspector@example.org'},404)
 await a('/api/laudos/start',{id:internalID})
 async function finishExpress(id){
  const {report}=await a('/api/vistoria?id='+id)
  assert.equal(report.checklist.length,25)
  assert.equal(report.checklist.at(-1),'Funcionamento básico | Ruídos perceptíveis em movimento')
  const answers=Object.fromEntries(report.checklist.map((_,i)=>[i,{status:'OK'}]))
  await a('/api/laudos/finish',{id,revision:0,answers,vehicle:form.vehicle,km:'20000',conclusion:'Aprovado',notes:'Teste'})
  assert((await a('/api/laudos/pdf?id='+id)).subarray(0,5).toString()==='%PDF-')
 }
 await a('/api/laudos/scanner?id='+internalID,null,404)
 await finishExpress(internalID)
 await buyer('/api/laudos/pdf?id='+internalID,null,404)
 await a('/admin/release',{id:internalID},400)
 const receipt=endpoint+'/receive'
 const pendingData={id:internalID,method:'cash'}
 await a(receipt,{...pendingData,confirmed:true},409)
 const reviewInternal=await a(receipt,{...pendingData,preview:true})
 const confirmed={...pendingData,token:reviewInternal.token,confirmed:true}
 await a(receipt,confirmed)
 await a(receipt,confirmed,409)
 const paidInfo={...info,id:crypto.randomUUID(),status:'paid',method:'mixed'}
 const seen=await a(endpoint,{...paidInfo,preview:true})
 await a(endpoint,{...paidInfo,token:seen.token,confirmed:true})
 const freeID=crypto.randomUUID()
 await a(endpoint,{...info,id:freeID,status:'free',value:0,customer:null})
 const internalOrders=(await a('/admin/data')).orders.filter(x=>x.kind==='avulsa')
 assert.equal(internalOrders.length,2)
 assert(internalOrders.every(o=>o.paid&&o.value===39000))
 assert(!(await a('/api/vistoria?id='+freeID)).order)
 // A modalidade vem da oferta congelada pelo administrador.
 const selfForm={...form,sellerPhone:undefined,sellerPhoneConfirm:undefined}
 const exp=await create('express',{purpose:'Pós-compra'})
 await a('/admin/item',{id:'express',price:22500})
 const issued=await dig(buyer,'generate',{...selfForm,...exp})
 const ownURL='/api/vistoria?id='+issued.visit,ownContract=await get(buyer,issued.id)
 assert.match(ownContract.body,/Pós-compra/)
 assert(!/vendedor|loja|desmontagens serão/i.test(ownContract.body))
 assert.match(ownContract.body,/169,90/)
 assert.equal((await buyer(ownURL)).money.balance,8990)
 await signDoc(buyer,ownContract)
 await signDoc(a,await get(a,issued.id))
 await a('/api/laudos/start',{id:issued.visit},400)
 await pay(issued.id,'sinal',18000)
 const ownPanel=await a(ownURL)
 assert(ownPanel.progress.ready&&!ownPanel.seller&&!ownPanel.delivery)
 await a('/api/laudos/start',{id:issued.visit})
 await finishExpress(issued.visit)
 await a('/admin/release',{id:issued.visit},400)
 await pay(issued.id,'saldo',8990)
 await a('/admin/release',{id:issued.visit})
 assert((await buyer(ownURL)).file)
 for(const kind of ['cautelar','completa']){
  const link=await create(kind,{purpose:'Preparação para venda'})
  const res=await dig(buyer,'generate',{...selfForm,...link,plate:'ABC5D23',fuel:'Flex'})
  const c=await get(buyer,res.id)
  assert(!/vendedor|loja/i.test(c.body))
  assert.equal(c.plugs,kind==='completa')
  await signDoc(buyer,c)
  await signDoc(a,await get(a,res.id))
  await pay(res.id,'sinal',18000)
  await a('/api/laudos/start',{id:res.visit})
  if(kind==='cautelar')await a('/api/laudos/scanner?id='+res.visit,null,404)
  if(kind==='completa')assert((await a('/api/vistoria?id='+res.visit)).report.checklist.some(x=>x.includes('sem autorização')))
 }
 const third=await create('express')
 await dig(buyer,'generate',{...selfForm,...third,purpose:'Pós-compra'},400)
 const res=await dig(buyer,'generate',{...form,...third})
 const contract=await get(buyer,res.id)
 assert.equal(contract.breakdown.price,22500)
 await signDoc(buyer,contract)
 await signDoc(a,await get(a,res.id))
 await pay(res.id,'sinal',18000)
 assert(!(await a('/api/vistoria?id='+res.visit)).progress.ready)
 assert((await a('/api/vistoria?id='+res.visit)).delivery.url)
 console.log('OK Avulsa privada e recebimentos, Express, contratos próprios, pós-compra e vendedor.')
 }
 const add='/admin/cliente-avulso',find='/admin/clientes'
 const data={name:'Contato teste',phone:'+55 (81) 99877-3344'}
 for(const who of [buyer,guest,inspector,seller,outsider]){
  await who(add,data,404);await who(find,{},404)
 }
 for(const err of [{phone:''},{name:' '},{cpf:'123'},{email:'invalido'}])await a(add,{...data,...err},400)
 const contact=(await a(add,data)).id
 await a(add,data,409)
 await a(add,{...data,name:'Outro',cpf:form.cpf,email:form.email})
 const result=await a(find,{query:'99877-3344'})
 assert.equal(result.rows.length,2)
 assert(result.rows.every(x=>!Object.hasOwn(x,'cpf')))
 const avulsa={id:crypto.randomUUID(),plate:'REC3F16',vehicle:'Modelo 2025',service:'express',status:'free',value:0,contact}
 await a('/admin/avulsa',{...avulsa,contact:crypto.randomUUID()},404)
 await a('/admin/avulsa',avulsa)
 assert.equal((await a('/api/vistoria?id='+avulsa.id)).customer.name,data.name)
 await buyer('/api/vistoria?id='+avulsa.id,null,404)
 const panel=await a('/admin/data?view=main'),full=await a('/admin/data')
 assert.equal(panel.stats.clients,full.clients.length+2)
 assert.equal(panel.stats.completed,full.visits.filter(x=>x.status!=='Agendada').length)
 assert.equal(panel.orders.length,8)
 assert(!panel.clients.some(x=>x.email))
 console.log('OK contatos, autorização, pesquisa e vínculo sem acesso Google')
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
 console.log('OK digital, recebimento externo único, faturamento, saldo protegido, CarHunter, Mercado Pago sem rede')
}finally{child?.kill();rmSync(dir,{recursive:true,force:true})}
