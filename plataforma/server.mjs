import {attachments} from './anexos.mjs'
import {processPhoto} from './imagem.mjs'
import {directory} from './clientes.mjs'
import {visitPanel} from './painel.mjs'
import {VISIT_FEE} from './digital.mjs'
import {mercado} from './mercado.mjs'
import {identity} from './google.mjs'
import {createLaudos} from './laudos.mjs'
import http from 'node:http'
import {spawn} from 'node:child_process'
import {openVault} from './vault.mjs'
import {createContracts} from './contratos.mjs'
import {randomUUID as uid,randomBytes,createHash} from 'node:crypto'
import {mkdirSync,readFileSync,existsSync,createReadStream,statSync,unlinkSync,renameSync} from 'node:fs'
import {open,unlink} from 'node:fs/promises'
import {fileURLToPath} from 'node:url'
import {upstreamQuery} from './inspec.mjs'
process.chdir(fileURLToPath(new URL('.',import.meta.url)))
if(existsSync('.env')) process.loadEnvFile('.env')
const env=process.env,live=env.MODE==='live',port=Number(env.PORT||3030),base=env.PUBLIC_ORIGIN||('http://127.0.0.1:'+port)
const catalog=env.MODE==='catalog',secure=Boolean(env.PUBLIC_ORIGIN)
if(secure&&(!/^https:\/\/[a-z0-9.-]+$/.test(base)||!['live','catalog'].includes(env.MODE)||!env.DATA_DIR)) throw Error('Configuração HTTPS incompleta. Use catalog ou live e defina DATA_DIR.')
checkPort(port)
function checkPort(port){if(!Number.isInteger(port)||port<1024||port>65535)throw Error('PORT inválida')}
if(live&&(!env.WOOVI_APP_ID||!env.INSPEC_API_TOKEN))throw Error('Configure as duas chaves antes de ativar o modo real.')
const folder=(env.DATA_DIR||'./dados')+'/'+(live||catalog?'real':'teste')
mkdirSync(folder,{recursive:true,mode:0o700})
const vault=openVault(folder,{secure})
const db=vault
const media=attachments({db,vault,folder})
const run=(sql,...args)=>db.prepare(sql).run(...args),one=(s,...a)=>db.prepare(s).get(...a),all=(s,...a)=>db.prepare(s).all(...a)
db.exec(`PRAGMA journal_mode=WAL; PRAGMA foreign_keys=ON;
CREATE TABLE IF NOT EXISTS users(id TEXT PRIMARY KEY,name TEXT,email TEXT UNIQUE,hash TEXT,role TEXT,created INTEGER);
CREATE TABLE IF NOT EXISTS listings(id TEXT PRIMARY KEY,name TEXT,year INTEGER,km INTEGER,price INTEGER,category TEXT,city TEXT,description TEXT,status TEXT,checked INTEGER,updated INTEGER);
CREATE TABLE IF NOT EXISTS photos(id TEXT PRIMARY KEY,listing TEXT REFERENCES listings(id),mime TEXT,bytes BLOB);
CREATE TABLE IF NOT EXISTS items(id TEXT PRIMARY KEY,title TEXT,price INTEGER,kind TEXT,published INTEGER DEFAULT 1);
CREATE TABLE IF NOT EXISTS files(id TEXT PRIMARY KEY,title TEXT,type TEXT,parent TEXT,owner TEXT,mime TEXT,created INTEGER);
CREATE TABLE IF NOT EXISTS orders(id TEXT PRIMARY KEY,user TEXT REFERENCES users(id),kind TEXT,label TEXT,value INTEGER,plate TEXT,status TEXT,created INTEGER,paid INTEGER,pix TEXT,result TEXT,ref TEXT);
CREATE TABLE IF NOT EXISTS cases(id TEXT PRIMARY KEY,user TEXT REFERENCES users(id),wish TEXT,budget INTEGER,step TEXT,next TEXT,created INTEGER);
CREATE TABLE IF NOT EXISTS cars(id TEXT PRIMARY KEY,caseId TEXT REFERENCES cases(id),name TEXT,price INTEGER,link TEXT,status TEXT,notes TEXT);
CREATE TABLE IF NOT EXISTS visits(id TEXT PRIMARY KEY,user TEXT REFERENCES users(id),plate TEXT,service TEXT,day TEXT,notes TEXT,status TEXT,caseId TEXT,report TEXT);
CREATE TABLE IF NOT EXISTS receipts(order_id TEXT PRIMARY KEY REFERENCES orders(id),ref TEXT NOT NULL,kind TEXT NOT NULL,method TEXT NOT NULL,actor TEXT NOT NULL REFERENCES users(id),confirmed INTEGER NOT NULL,UNIQUE(ref,kind));
CREATE INDEX IF NOT EXISTS orders_user ON orders(user,status);`)
db.exec('CREATE TABLE IF NOT EXISTS store_settings(id INTEGER PRIMARY KEY CHECK(id=1), enabled INTEGER NOT NULL CHECK(enabled IN (0,1)))')
run('INSERT OR IGNORE INTO store_settings VALUES(1,0)')
const storeEnabled=()=>one('SELECT enabled FROM store_settings WHERE id=1')?.enabled===1
db.exec('CREATE TABLE IF NOT EXISTS internal_visits(visit TEXT PRIMARY KEY REFERENCES visits(id), vehicle TEXT NOT NULL, customer TEXT NOT NULL)')
const privateVisit=id=>one('SELECT * FROM internal_visits WHERE visit=?',id)
const defaults=[
 ['express','Vistoria Express',16990,'base'],
 ['cautelar','Vistoria cautelar',34990,'base'],['busca','CarHunter',148990,'base'],['completa','Vistoria mecânica',88900,'base'],['sinal','Sinal de reserva',8000,'base'],['placa','Consulta de placa',3990,'service'],['curso','Como avaliar um carro',4990,'course'],['guia','Carros e seus problemas crônicos',0,'ebook'],['app','App INSPEC',1990,'app']]
for(const row of defaults)run('INSERT OR IGNORE INTO items(id,title,price,kind) VALUES(?,?,?,?)',...row)
// Aplicar uma única vez, sem recalcular pedidos ou contratos já emitidos.
db.exec('CREATE TABLE IF NOT EXISTS precos_escolha5(id TEXT PRIMARY KEY, anterior INTEGER, novo INTEGER)')
for(const [id,novo] of [['express',16990],['guia',0]]){
 const saved=one('SELECT * FROM precos_escolha5 WHERE id=?',id)
 if(existsSync('./.reverter-escolha5')){
  if(saved){
   run('UPDATE items SET price=? WHERE id=? AND price=?',saved.anterior,id,saved.novo)
   run('DELETE FROM precos_escolha5 WHERE id=?',id)
  }
 }else if(!saved){
  run('INSERT INTO precos_escolha5 SELECT id,price,? FROM items WHERE id=?',novo,id)
  run('UPDATE items SET price=? WHERE id=?',novo,id)
 }
}
const salt=()=>randomBytes(24).toString('hex'),digest=s=>createHash('sha256').update(s).digest('hex')
const googleId=env.GOOGLE_CLIENT_ID||'',ownerEmail=(env.ADMIN_GOOGLE_EMAIL||'').toLowerCase()
const challenges=new Map()
db.exec('CREATE TABLE IF NOT EXISTS google_accounts(sub TEXT PRIMARY KEY,user TEXT UNIQUE NOT NULL REFERENCES users(id))')
run("INSERT OR IGNORE INTO users VALUES(?,?,?,NULL,'admin',?)",uid(),'Neto','admin@inspecar.local',Date.now())
const sessions=new Map(),limits=new Map()
const check=(ok,msg='Dados inválidos',code=400)=>{if(!ok)throw Object.assign(Error(msg),{codeHTTP:code})}
const txt=(v,n=200)=>{check(typeof v==='string'&&v.trim()&&v.length<=n);return v.trim()}
const money=n=>{check(Number.isSafeInteger(n)&&n>=0&&n<=1000000000,'Valor inválido');return n}
const plate=x=>{let p=txt(x,10).toUpperCase().replace(/[ -]/g,'');check(/^[A-Z]{3}\d[A-Z0-9]\d{2}$/.test(p),'Placa inválida');return p}
const prices=()=>Object.fromEntries(all('SELECT id,price FROM items').map(i=>[i.id,i.price]))
function bodyError(){check(false,'Requisição inválida')}
async function read(q,max=65536){let chunks=[],n=0;for await(const c of q){n+=c.length;if(n>max)bodyError();chunks.push(c)}try{return JSON.parse(Buffer.concat(chunks).toString()||'{}')}catch{bodyError()}}
function limit(k,n,t){let a=(limits.get(k)||[]).filter(i=>i>Date.now()-t);check(a.length<n,'Aguarde antes de tentar novamente.',429);limits.set(k,[...a,Date.now()])}
const mp=mercado(env,base,live)
db.exec("CREATE TABLE IF NOT EXISTS card_orders(id TEXT PRIMARY KEY REFERENCES orders(id),total INTEGER NOT NULL,url TEXT,payment TEXT UNIQUE)")
const contracts=createContracts({charge,mp,catalog,live,plate,limit,prepare:id=>laudos.prepare(id),db,run,one,all,check,txt,read,prices,ownerEmail,vault})
const laudos=createLaudos({db,run,one,all,check,txt,folder,read:(q,maps=false)=>read(q,(maps?8:1)*1024*1024),ownerEmail,vault,contracts})
const item=id=>one('SELECT * FROM items WHERE id=?',id)
const customer=id=>{check(one("SELECT id FROM users WHERE id=? AND role='client'",id),'Escolha um cliente cadastrado');return id}
const getOrder=id=>one('SELECT * FROM orders WHERE id=?',id)
const outside=kind=>['avulsa','sinal','saldo','deslocamento','busca'].includes(kind)
// This operation never starts a charge. The orders row is the only source of revenue.
function recordReceipt(ctx,b,user,ref,kind,label,value,plate='',agreement=null){
 const {actor,session,path}=ctx
 check(actor.role==='admin'&&actor.email===ownerEmail,'Acesso restrito',403)
 check((b.preview===true||b.confirmed===true)&&(kind==='avulsa'?typeof b.method==='string'&&Object.hasOwn(internalMethods,b.method):['pix','maquineta'].includes(b.method)),'Confira o recebimento e escolha Pix ou maquineta.')
 check(outside(kind)&&money(value)>0,'Valor de serviço inválido.')
 const at=Date.now(),method=kind==='avulsa'?internalMethods[b.method]:b.method==='pix'?'Pix':'Maquineta'
 // The review is held on the server session. The browser never selects the amount to post.
 const stage={avulsa:'Vistoria Avulsa',sinal:'Confirmação do agendamento e taxa',saldo:'Saldo da vistoria',busca:'CarHunter',deslocamento:'Taxa da vistoria CarHunter'}[kind]
 const contract=path==='/admin/receipt'?one('SELECT meta FROM digital_docs WHERE id=?',b.id):null
 const name=ctx.internalName||(contract&&JSON.parse(contract.meta).name)||one('SELECT name FROM users WHERE id=?',user)?.name
 const details={stage,method,value,plate,ref,name}
 const fingerprint=digest(JSON.stringify([path,actor.id,user,b.id,kind,label,details,agreement,ctx.snapshot]))
 if(b.preview===true){
  const token=salt()
  session.receiptReview={hash:digest(token),fingerprint,until:Math.min(session.until,at+120000)}
  return {...details,token}
 }
 const review=session.receiptReview
 check(review&&typeof b.token==='string'&&digest(b.token)===review.hash,'Abra a confirmação novamente para registrar o recebimento.',409)
 delete session.receiptReview
 check(review.until>at&&review.fingerprint===fingerprint,'Confirmação expirada ou dados alterados. Confira o recebimento novamente.',409)
 db.exec('BEGIN IMMEDIATE')
 try{
  const previous=all("SELECT * FROM orders WHERE ref=? AND kind=? AND (paid IS NOT NULL OR status!='expirada')",ref,kind)
  check(!previous.some(o=>o.paid)&&!one('SELECT 1 FROM receipts WHERE ref=? AND kind=?',ref,kind),'Este pagamento já foi contabilizado. Atualize a página.',409)
  const old=previous[0]
  check(previous.length<=1&&(!old||(old.user===user&&old.value===value)),'Confira a cobrança anterior antes de prosseguir.',409)
  if(ctx.insert)ctx.insert()
  if(agreement)run('INSERT INTO agreements VALUES(?,?,?,?,?,?,?)',...agreement,at)
  const id=old?.id||uid()
  if(old)run("UPDATE orders SET paid=?,status='pago',pix=NULL WHERE id=? AND paid IS NULL",at,id)
  else run("INSERT INTO orders VALUES(?,?,?,?,?,?,'pago',?,?,NULL,NULL,?)",id,user,kind,label,value,plate,at,at,ref)
  run("INSERT INTO receipts VALUES(?,?,?,?,?,?)",id,ref,kind,method,actor.id,at)
  db.exec('COMMIT')
  return {id,value,paid:at,method}
 }catch(e){db.exec('ROLLBACK');throw e}
}
const internalMethods={pix:'Pix',maquineta:'Cartão',cash:'Dinheiro',mixed:'Pagamento combinado'}
import {cpf,whatsapp} from './digital.mjs'
function internalVisit(ctx,b){
 const id=txt(b.id,36)
 check(/^[a-f0-9]{8}-(?:[a-f0-9]{4}-){3}[a-f0-9]{12}$/.test(id),'Identificador inválido')
 if(ctx.path==='/admin/avulsa/receive'){
  const entry=privateVisit(id),order=one("SELECT * FROM orders WHERE kind='avulsa' AND ref=?",id)
  check(entry&&order&&!order.paid,'Recebimento indisponível ou já registrado.',409)
  ctx.internalName=JSON.parse(entry.customer).name||'Uso interno'
  return recordReceipt(ctx,b,order.user,id,'avulsa',order.label,order.value,order.plate)
 }
 check(!one('SELECT id FROM visits WHERE id=?',id)&&!contracts.digitalTarget(id),'Vistoria já cadastrada. Atualize a lista.',409)
 const service=b.service,number=plate(b.plate),vehicle=txt(b.vehicle,150),notes=b.notes?txt(b.notes,1200):''
 check(['cautelar','completa','express'].includes(service),'Serviço inválido')
 check(!(b.contact&&b.customer),'Escolha apenas um cliente.')
 const customer=b.contact?contacts.get(b.contact):{}
 if(b.customer){
  customer.name=txt(b.customer.name,150)
  customer.phone=whatsapp(b.customer.phone)
  check(/^\d{10,11}$/.test(customer.phone),'Informe o WhatsApp com DDD.')
  if(b.customer.cpf){check(cpf(b.customer.cpf),'CPF inválido');customer.cpf=txt(b.customer.cpf,18)}
  if(b.customer.email){customer.email=txt(b.customer.email,200);check(/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(customer.email),'E-mail inválido')}
 }
 const status=b.status,amount=money(b.value),at=Date.now()
 check(status==='free'?amount===0:['paid','pending'].includes(status)&&amount>0,'Confira o valor da vistoria.')
 const user=ctx.actor.id,day=new Date(at).toLocaleDateString('sv-SE',{timeZone:'America/Recife'})
 const label='Avulsa · '+item(service).title
 const insert=()=>{
  run("INSERT INTO visits VALUES(?,?,?,?,?,?,'Agendada','',NULL)",id,user,number,service,day,notes)
  run('INSERT INTO internal_visits VALUES(?,?,?)',id,vehicle,JSON.stringify(customer))
  if(b.contact)run('INSERT INTO manual_visits VALUES(?,?)',id,b.contact)
  laudos.prepare(id)
  if(status==='pending')run("INSERT INTO orders VALUES(?,?,?,?,?,?,'pendente',?,NULL,NULL,NULL,?)",uid(),user,'avulsa',label,amount,number,at,id)
 }
 if(status==='paid'){
  ctx.insert=insert
  ctx.snapshot={customer,contact:b.contact,vehicle,notes,service}
  ctx.internalName=customer.name||'Uso interno'
  const result=recordReceipt(ctx,b,user,id,'avulsa',label,amount,number)
  return b.preview?result:{id}
 }
 check(!b.confirmed&&!b.preview,'Situação do pagamento alterada.',409)
 db.exec('BEGIN IMMEDIATE')
 try{insert();db.exec('COMMIT')}catch(err){db.exec('ROLLBACK');throw err}
 return {id}
}
function confirmService(ctx,b){
 const {actor}=ctx
 const ref=txt(b.ref,80)
 const v=one('SELECT * FROM visits WHERE id=?',ref)
 const c=v?contracts.contractForVisit(v):contracts.by(ref,'busca')
 check(c&&contracts.digitalTarget(ref)&&c.id===b.id&&c.verified,'Aguarde as assinaturas do contrato.',409)
 if(v)check(v.user===c.buyer&&v.status!=='Liberada','Vistoria indisponível.',409)
 const bill=contracts.summary(c,actor,true).dues.find(d=>d.ref===ref&&d.kind===b.kind)
 check(bill&&bill.value===b.value,'Valor ou etapa indisponível. Atualize a página.',409)
 return recordReceipt(ctx,b,c.buyer,ref,bill.kind,bill.label,bill.value,v?.plate)
}
async function woovi(path='',payload){
 const r=await fetch('https://api.woovi.com/api/v1/charge'+path,{method:payload?'POST':'GET',headers:{Authorization:env.WOOVI_APP_ID,'Content-Type':'application/json'},body:payload?JSON.stringify(payload):undefined,signal:AbortSignal.timeout(15000),redirect:'error'})
 check(r.ok,'Woovi indisponível. Confira a cobrança no painel.',502)
 const data=await r.json();return data.charge
}
function verify(c,o){return c&&c.correlationID===o.id&&Number.isSafeInteger(c.value)&&c.value===o.value}
async function charge(user,kind,label,value,plate='',ref='',cardTotal=null){
 check(money(value)>0,'Valor deve ser positivo')
 const old=one("SELECT * FROM orders WHERE user=? AND kind=? AND plate=? AND ref=? AND status IN ('gerando','pendente','verificar')",user,kind,plate,ref)
 if(old)return old
 if(cardTotal!==null)check(mp.enabled&&mp.total(value)===cardTotal,'Total do cartão inválido')
 const o={id:uid(),value}
 run("INSERT INTO orders VALUES(?,?,?,?,?,?,'gerando',?,NULL,NULL,NULL,?)",o.id,user,kind,label,value,plate,Date.now(),ref)
 if(cardTotal!==null){
  run('INSERT INTO card_orders(id,total) VALUES(?,?)',o.id,cardTotal)
  try{
   const link=await mp.checkout(o.id,label,cardTotal)
   run('UPDATE card_orders SET url=? WHERE id=?',link,o.id)
   run("UPDATE orders SET status='pendente' WHERE id=?",o.id)
  }catch{run("UPDATE orders SET status='verificar' WHERE id=?",o.id)}
  return getOrder(o.id)
 }
 try{
 const c=live?await woovi('',{value,correlationID:o.id,comment:label.slice(0,100)}):{value,correlationID:o.id,brCode:'DEMONSTRAÇÃO • sem pagamento real'}
 check(verify(c,o)&&c.brCode,'Resposta da Woovi não confirmada')
 run("UPDATE orders SET status='pendente',pix=? WHERE id=? AND paid IS NULL",c.brCode,o.id)
 }catch{run("UPDATE orders SET status='verificar' WHERE id=? AND paid IS NULL",o.id)}
 return getOrder(o.id)
}
function summarize(raw){
 const out={},map={marca:'Marca',modelo:'Modelo',marcamodelo:'Marca e modelo',anomodelo:'Ano modelo',anofabricacao:'Ano de fabricação',combustivel:'Combustível',cor:'Cor',municipio:'Município',uf:'UF',leilao:'Leilão',sinistro:'Sinistro',roubofurto:'Roubo ou furto',restricoes:'Restrições',gravame:'Gravame',ipva:'IPVA',licenciamento:'Licenciamento',multas:'Multas',recall:'Recall'}
 function walk(v,depth=0){
 if(!v||typeof v!=='object'||depth>12)return
 for(const [k,x] of Object.entries(v)){
 let n=k.normalize('NFD').toLowerCase().replace(/[^a-z]/g,'')
 if(/propriet|pessoa|endereco|contato/.test(n))continue
 if(Object.hasOwn(map,n)&&['boolean','number','string'].includes(typeof x)&&String(x).trim()){
 const label=map[n],s=typeof x==='boolean'?(x?'Sim':'Não'):String(x).slice(0,180)
 if(out[label]&&out[label]!==s)out[label]='Dados divergentes • solicitar revisão';else out[label]=s
 }else walk(x,depth+1)
 }}
 walk(raw);return out
}
db.exec('CREATE TABLE IF NOT EXISTS included_queries(visit TEXT PRIMARY KEY REFERENCES visits(id),id TEXT UNIQUE,status TEXT,result TEXT)')
run("UPDATE included_queries SET status='revisão' WHERE status='consultando'")
async function includedQuery(id){
 const v=one("SELECT * FROM visits WHERE id=? AND service='completa'",id)
 check(v&&contracts.digitalTarget(id)&&contracts.visitState(v).ready,'Aguarde as assinaturas e o pagamento inicial.',409)
 const previous=one('SELECT o.status,o.result FROM agreements a JOIN orders o ON o.id=a.credit WHERE a.visit=?',id)
 if(previous)return previous
 const saved=one('SELECT status,result FROM included_queries WHERE visit=?',id)
 if(saved)return saved
 check(!catalog,'Consulta indisponível em modo catálogo',503)
 const key=uid()
 run("INSERT INTO included_queries VALUES(?,?,'consultando',NULL)",id,key)
 try{
  const result=live?summarize(await upstreamQuery({plate:v.plate,token:env.INSPEC_API_TOKEN,key,timeout:120000,endpoint:3233})):{Ambiente:'Consulta de teste sem custo'}
  check(Object.keys(result).length>0)
  run("UPDATE included_queries SET status='concluída',result=? WHERE visit=?",JSON.stringify(result),id)
 }catch{run("UPDATE included_queries SET status='revisão' WHERE visit=?",id)}
 return one('SELECT status,result FROM included_queries WHERE visit=?',id)
}
async function settle(id,simulate=false){
 let o=getOrder(id);check(o,'Pedido inexistente',404)
 if(o.paid||o.status==='expirada'||outside(o.kind))return o
 const card=one('SELECT * FROM card_orders WHERE id=?',id)
 if(card){
  const payment=await mp.approved(id,card.total)
  if(!payment)return o
  run('UPDATE card_orders SET payment=? WHERE id=?',String(payment),id)
 }else if(live){
 const c=await woovi('/'+encodeURIComponent(id));check(verify(c,o),'Valor ou identificação divergente')
 if(c.status==='EXPIRED')run("UPDATE orders SET status='expirada' WHERE id=? AND paid IS NULL",id)
 if(c.status!=='COMPLETED'){
 if(c.status==='ACTIVE'&&c.brCode)run("UPDATE orders SET status='pendente',pix=? WHERE id=? AND paid IS NULL",c.brCode,id)
 return getOrder(id)
 }
 }else if(!simulate)return o
 const query=o.kind==='placa'
 if(!run("UPDATE orders SET paid=?,status=? WHERE id=? AND paid IS NULL",Date.now(),query?'consultando':'pago',id).changes)return getOrder(id)
 if(query){
 try{
 const result=live?summarize(await upstreamQuery({plate:o.plate,token:env.INSPEC_API_TOKEN,key:id,timeout:120000,endpoint:3233})):
 {'Ambiente':'Exemplo fictício • sem consulta externa','Marca e modelo':'Veículo de demonstração','Ano modelo':'2023','Cor':'Prata','Restrições':'Dados indisponíveis na simulação'}
 check(Object.keys(result).length>0)
 run("UPDATE orders SET result=?,status='concluída' WHERE id=?",JSON.stringify(result),id)
 }catch{run("UPDATE orders SET status='revisão' WHERE id=?",id)}
 }
 return getOrder(id)
}
run("UPDATE orders SET status='revisão' WHERE status='consultando'")
run("UPDATE orders SET status='verificar' WHERE status='gerando'")
let busy=false
if(live)setInterval(async()=>{if(busy||existsSync(folder+'/.maintenance'))return;busy=true;try{
 for(const {id} of all("SELECT id FROM orders WHERE kind IN ('placa','produto') AND status IN ('pendente','verificar') ORDER BY random() LIMIT 8"))await settle(id).catch(()=>{})
}finally{busy=false}},45000).unref()
const types={pdf:'application/pdf',mp4:'video/mp4',webm:'video/webm'}
async function upload(q,u){
 const id=uid(),path=folder+'/'+id,tmp=path+'.part',title=txt(u.get('title')),type=u.get('type'),ext=u.get('ext'),parent=u.get('parent'),mime=Object.hasOwn(types,ext)?types[ext]:null
 check(mime,'Formato não aceito')
 let owner=null
 if(type==='report'){let v=one('SELECT * FROM visits WHERE id=?',parent);check(v&&v.status==='Realizada'&&ext==='pdf'&&!laudos.job(v.id)&&!laudos.report(v.id),'Use a geração de laudos no painel. Upload avulso permitido apenas em vistorias antigas já realizadas.');owner=v.user}
 else check((type==='lesson'&&item(parent)?.kind==='course')||(type==='ebook'&&item(parent)?.kind==='ebook'&&ext==='pdf'),'Escolha o curso ou e-book correto')
 if(owner){let n=0;const parts=[];for await(const c of q){n+=c.length;check(n<=10*1024*1024,'Limite de 10 MB para laudo');parts.push(c)}const b=Buffer.concat(parts);check(b.subarray(0,5).toString()==='%PDF-','PDF inválido');vault.fileWrite(id,b);run('INSERT INTO files VALUES(?,?,?,?,?,?,?)',id,title,type,parent,owner,mime,Date.now());run("UPDATE visits SET report=? WHERE id=? AND status!='Liberada'",id,parent);return {id}}
 const f=await open(tmp,'wx',0o600)
 try{
 let length=0
 for await(const c of q){length+=c.length;check(length<=1024**3,'Limite de 1 GB por arquivo');await f.writeFile(c)}
 await f.close()
 const reader=await open(tmp,'r'),buf=Buffer.alloc(12);await reader.read(buf);await reader.close()
 check(ext==='pdf'?buf.toString().startsWith('%PDF-'):ext==='mp4'?buf.toString('ascii',4,8)==='ftyp':buf.readUInt32BE(0)===0x1a45dfa3,'O arquivo não corresponde ao formato declarado')
 renameSync(tmp,path)
 run('INSERT INTO files VALUES(?,?,?,?,?,?,?)',id,title,type,parent,owner,mime,Date.now())
 if(owner)run("UPDATE visits SET report=? WHERE id=? AND status!='Liberada'",id,parent)
 return {id}
 }finally{await f.close();await unlink(tmp).catch(()=>{})}
}
function access(user,parent){
 const i=item(parent)
 return i&&(i.published&&i.price===0||one("SELECT id FROM orders WHERE user=? AND ref=? AND kind='produto' AND paid IS NOT NULL",user,parent))
}
function eligible(v){
 if(!v?.report||privateVisit(v.id)||!['Realizada','Liberada'].includes(v.status))return false
 const report=laudos.report(v.id)
 if(laudos.job(v.id)||contracts.visitState(v).exists){if(report?.status!=='finished'||!laudos.ready(v.id))return false}
 if(v.caseId)return !!one("SELECT 1 FROM orders WHERE ref=? AND user=? AND kind='busca' AND paid IS NOT NULL",v.caseId,v.user)
 const a=one('SELECT * FROM agreements WHERE visit=?',v.id)
 if(!a)return !contracts.visitState(v).exists&&!!one("SELECT 1 FROM orders WHERE ref=? AND user=? AND kind='saldo' AND paid IS NOT NULL",v.id,v.user) // legacy only
 const paid=all("SELECT kind,value FROM orders WHERE ref=? AND user=? AND paid IS NOT NULL",v.id,v.user),credit=a.credit?getOrder(a.credit)?.value||0:0
 return paid.some(o=>o.kind==='sinal'&&o.value===a.deposit+a.travel)&&paid.some(o=>o.kind==='saldo'&&o.value===a.price-a.deposit-credit)
}
function serveFile(q,r,user,id){
 const f=one('SELECT * FROM files WHERE id=?',id)
 check(f&&(user.role==='admin'||(f.type==='report'?f.owner===user.id&&eligible(one("SELECT * FROM visits WHERE report=? AND status='Liberada'",id)):access(user.id,f.parent))),'Acesso indisponível',403)
 if(f.type==='report'){const bytes=vault.fileRead(f.id);r.writeHead(200,{'Content-Type':'application/pdf','Content-Length':bytes.length,'Content-Disposition':'attachment; filename="inspecar-laudo.pdf"','Content-Security-Policy':"default-src 'none'; sandbox"});return r.end(bytes)}
 const path=folder+'/'+f.id,size=statSync(path).size
 let start=0,end=size-1,partial=q.headers.range
 if(partial){const m=/^bytes=(\d+)-(\d*)$/.exec(partial);check(m,'Intervalo inválido',416);start=Number(m[1]);end=m[2]?Math.min(Number(m[2]),end):end;check(start<=end,'Intervalo inválido',416);r.setHeader('Content-Range','bytes '+start+'-'+end+'/'+size)}
 r.writeHead(partial?206:200,{'Content-Type':f.mime,'Content-Length':end-start+1,'Accept-Ranges':'bytes','Content-Disposition':'inline; filename="inspecar.'+f.mime.split('/')[1]+'"'})
 createReadStream(path,{start,end}).on('error',()=>r.destroy()).pipe(r)
}
import {blogResponse} from './blog.mjs'
const assets={'/blog.css':'blog.css','/carros-br.json':'carros-br.json','/scanner.js':'scanner.js','/scanner.css':'scanner.css','/modelos.js':'modelos.js','/modelos.css':'modelos.css','/fotos.js':'fotos.js','/fotos.css':'fotos.css','/mapas.js':'mapas.js','/tinta.js':'tinta.js','/mapas.css':'mapas.css','/recebimento.js':'recebimento.js','/recebimento.css':'recebimento.css','/vistoria':'vistoria.html','/vistoria.js':'vistoria.js','/vistoria.css':'vistoria.css','/vistoriados.css':'vistoriados.css','/vistoriados.js':'vistoriados.js','/vistoriados/vistoria-01.webp':'vistoriados/vistoria-01.webp','/vistoriados/vistoria-02.webp':'vistoriados/vistoria-02.webp','/vistoriados/vistoria-03.webp':'vistoriados/vistoria-03.webp','/vistoriados/vistoria-04.webp':'vistoriados/vistoria-04.webp','/vistoriados/vistoria-05.webp':'vistoriados/vistoria-05.webp','/vistoriados/vistoria-06.webp':'vistoriados/vistoria-06.webp','/vistoriados/vistoria-07.webp':'vistoriados/vistoria-07.webp','/vistoriados/vistoria-08.webp':'vistoriados/vistoria-08.webp','/vistoriados/vistoria-09.webp':'vistoriados/vistoria-09.webp','/vistoriados/vistoria-10.webp':'vistoriados/vistoria-10.webp','/vistoriados/vistoria-11.webp':'vistoriados/vistoria-11.webp','/vistoriados/vistoria-12.webp':'vistoriados/vistoria-12.webp','/vistoriados/vistoria-13.webp':'vistoriados/vistoria-13.webp','/vistoriados/vistoria-14.webp':'vistoriados/vistoria-14.webp','/vistoriados/vistoria-15.webp':'vistoriados/vistoria-15.webp','/vistoriados/vistoria-16.webp':'vistoriados/vistoria-16.webp','/vistoriados/vistoria-17.webp':'vistoriados/vistoria-17.webp','/vistoriados/vistoria-18.webp':'vistoriados/vistoria-18.webp','/vistoriados/vistoria-19.webp':'vistoriados/vistoria-19.webp','/vistoriados/vistoria-20.webp':'vistoriados/vistoria-20.webp','/vistoriados/vistoria-21.webp':'vistoriados/vistoria-21.webp','/vistoriados/vistoria-22.webp':'vistoriados/vistoria-22.webp','/vistoriados/vistoria-23.webp':'vistoriados/vistoria-23.webp','/vistoriados/vistoria-24.webp':'vistoriados/vistoria-24.webp','/vistoriados/vistoria-25.webp':'vistoriados/vistoria-25.webp','/vistoriados/vistoria-26.webp':'vistoriados/vistoria-26.webp','/vistoriados/vistoria-27.webp':'vistoriados/vistoria-27.webp','/vistoriados/vistoria-28.webp':'vistoriados/vistoria-28.webp','/vistoriados/vistoria-29.webp':'vistoriados/vistoria-29.webp','/vistoriados/vistoria-30.webp':'vistoriados/vistoria-30.webp','/vistoriados/vistoria-31.webp':'vistoriados/vistoria-31.webp','/vistoriados/vistoria-32.webp':'vistoriados/vistoria-32.webp','/vistoriados/vistoria-33.webp':'vistoriados/vistoria-33.webp','/vistoriados/vistoria-34.webp':'vistoriados/vistoria-34.webp','/vistoriados/vistoria-35.webp':'vistoriados/vistoria-35.webp','/vistoriados/vistoria-36.webp':'vistoriados/vistoria-36.webp','/vistoriados/vistoria-37.webp':'vistoriados/vistoria-37.webp','/vistoriados/vistoria-38.webp':'vistoriados/vistoria-38.webp','/vistoriados/vistoria-39.webp':'vistoriados/vistoria-39.webp','/vistoriados/vistoria-40.webp':'vistoriados/vistoria-40.webp','/vistoriados/vistoria-41.webp':'vistoriados/vistoria-41.webp','/vistoriados/vistoria-42.webp':'vistoriados/vistoria-42.webp','/vistoriados/vistoria-43.webp':'vistoriados/vistoria-43.webp','/vistoriados/vistoria-44.webp':'vistoriados/vistoria-44.webp','/vistoriados/vistoria-45.webp':'vistoriados/vistoria-45.webp','/vistoriados/vistoria-46.webp':'vistoriados/vistoria-46.webp','/vistoriados/vistoria-47.webp':'vistoriados/vistoria-47.webp','/vistoriados/vistoria-48.webp':'vistoriados/vistoria-48.webp','/vistoriados/vistoria-49.webp':'vistoriados/vistoria-49.webp','/vistoriados/vistoria-50.webp':'vistoriados/vistoria-50.webp','/vistoriados/vistoria-51.webp':'vistoriados/vistoria-51.webp','/vistoriados/vistoria-52.webp':'vistoriados/vistoria-52.webp','/vistoriados/vistoria-53.webp':'vistoriados/vistoria-53.webp','/vistoriados/vistoria-54.webp':'vistoriados/vistoria-54.webp','/vistoriados/vistoria-55.webp':'vistoriados/vistoria-55.webp','/vistoriados/vistoria-56.webp':'vistoriados/vistoria-56.webp','/vistoriados/vistoria-57.webp':'vistoriados/vistoria-57.webp','/vistoriados/vistoria-58.webp':'vistoriados/vistoria-58.webp','/vistoriados/vistoria-59.webp':'vistoriados/vistoria-59.webp','/vistoriados/vistoria-60.webp':'vistoriados/vistoria-60.webp','/vistoriados/vistoria-61.webp':'vistoriados/vistoria-61.webp','/vistoriados/vistoria-62.webp':'vistoriados/vistoria-62.webp','/vistoriados/vistoria-63.webp':'vistoriados/vistoria-63.webp','/vistoriados/vistoria-64.webp':'vistoriados/vistoria-64.webp','/vistoriados/vistoria-65.webp':'vistoriados/vistoria-65.webp','/vistoriados/vistoria-66.webp':'vistoriados/vistoria-66.webp','/vistoriados/vistoria-67.webp':'vistoriados/vistoria-67.webp','/vistoriados/vistoria-68.webp':'vistoriados/vistoria-68.webp','/vistoriados/vistoria-69.webp':'vistoriados/vistoria-69.webp','/vistoriados/vistoria-70.webp':'vistoriados/vistoria-70.webp','/vistoriados/vistoria-71.webp':'vistoriados/vistoria-71.webp','/vistoriados/vistoria-72.webp':'vistoriados/vistoria-72.webp','/assinar':'assinar.html','/assinar.js':'assinar.js','/assinar.css':'assinar.css','/contratos-admin':'contratos-admin.html','/contratos-admin.js':'contratos-admin.js','/laudos':'laudos.html','/envio-vendedor.js':'envio-vendedor.js','/laudos.js':'laudos.js','/laudos.css':'laudos.css','/politica-de-privacidade.html':'politica-de-privacidade.html','/index.html':'index.html','/':'index.html','/admin':'admin.html','/admin.js':'admin.js','/style.css':'style.css','/placa.js':'placa.js','/carros.webp':'carros.webp','/neto.jpg':'neto.jpg','/logo-dark.svg':'logo-dark.svg','/logo-light.svg':'logo-light.svg','/brand-symbol.svg':'brand-symbol.svg','/favicon.svg':'favicon.svg','/favicon.ico':'favicon.ico','/apple-touch-icon.png':'apple-touch-icon.png','/brand-tokens.json':'brand-tokens.json','/Manrope_400Regular.ttf':'Manrope_400Regular.ttf','/Manrope_700Bold.ttf':'Manrope_700Bold.ttf','/OFL.txt':'OFL.txt','/brand.css':'brand.css','/equipe-retratos.webp':'equipe-retratos.webp'}
const mimes={js:'text/javascript',html:'text/html',css:'text/css',jpg:'image/jpeg',webp:'image/webp',svg:'image/svg+xml',ico:'image/x-icon',png:'image/png',ttf:'font/ttf',json:'application/json',txt:'text/plain'}
const server=http.createServer(async(q,r)=>{
 try{
 const send=data=>{r.setHeader('Content-Type','application/json');r.end(JSON.stringify(data))}
 r.setHeader('Cache-Control','no-store');r.setHeader('X-Content-Type-Options','nosniff');r.setHeader('X-Frame-Options','SAMEORIGIN');r.setHeader('Referrer-Policy','strict-origin-when-cross-origin');r.setHeader('Permissions-Policy','camera=(), microphone=(), geolocation=()')
 if(secure)r.setHeader('Strict-Transport-Security','max-age=31536000')
 const url=new URL(q.url,base),path=url.pathname,post=q.method==='POST'
 check(q.headers.host===new URL(base).host&&(!post||q.headers.origin===base),'Origem inválida',403)
 const publicHead=q.method==='HEAD'&&(path==='/'||path==='/blog.css'||path==='/index.html')
 if(q.method==='GET'||q.method==='HEAD'){
  if(blogResponse(path,r))return
  if(path.startsWith('/api/')||['/assinar','/vistoria','/admin','/laudos','/contratos-admin','/healthz'].includes(path))r.setHeader('X-Robots-Tag','noindex')
 }
 check(post||q.method==='GET'||publicHead,'Método inválido',405)
 if(post&&['/api/contracts/digital/create','/api/contracts/digital/links','/api/contracts/invite','/api/contracts/digital/seller-invite','/api/contracts/digital/generate'].includes(path)){
  const at=Date.now()
  // Never log a token, query string, contact, cookie or request body.
  r.once('close',()=>console.info('INSPECAR_LINK',path,r.writableFinished?r.statusCode:'interrompido',Date.now()-at+'ms'))
 }
 if(path==='/healthz')return send({service:'inspecar',ready:one('SELECT 1 AS ok').ok===1,storage:'encrypted'})
 if(path==='/assinar')r.setHeader('Referrer-Policy','no-referrer')
 if(secure&&existsSync(folder+'/.maintenance'))check(!post&&['/api/start','/admin','/contratos-admin','/assinar','/api/contracts/mine','/api/laudos/data','/api/listings'].includes(path),'Atualização em andamento. Tente novamente em instantes.',503)
 const cookie=name=>(q.headers.cookie||'').split(/;\s*/).find(x=>x.startsWith(name+'='))?.slice(name.length+1)||''
 const sid=digest(cookie('inspec_session')),session=sessions.get(sid)
 let me=session?.googleSub&&session.until>Date.now()&&googleId?one('SELECT u.id,u.name,u.email,u.role FROM users u JOIN google_accounts g ON g.user=u.id WHERE u.id=? AND g.sub=?',session.id,session.googleSub):null
 if(me&&me.role!=='admin'&&me.email!==session.email)me=null
 const owner=Boolean(me?.role==='admin'&&googleId&&ownerEmail&&session.googleSub&&session.email===ownerEmail&&
   one('SELECT 1 FROM google_accounts WHERE sub=? AND user=?',session.googleSub,me.id))
 if(me?.role==='admin'){
  if(!owner)me=null
  else me.email=ownerEmail
 }
 const notFound=()=>{
  r.statusCode=404
  if(post||path.startsWith('/api/')||path.endsWith('.js')||
     (path.startsWith('/admin/')&&path!=='/admin/'&&!q.headers.accept?.includes('text/html'))){
   return send({error:'Página não encontrada'})
  }
  r.setHeader('Content-Type','text/html; charset=utf-8')
  return r.end(readFileSync('./public/404.html'))
 }
 const inspector=Boolean(me?.role==='client'&&session.googleSub&&session.email===me.email&&googleId&&laudos.isStaff(me.email)&&one('SELECT 1 FROM google_accounts WHERE sub=? AND user=?',session.googleSub,me.id))
 if(inspector)me.role='inspector'
 const reportPanel=path==='/envio-vendedor.js'||path==='/laudos'||path==='/laudos.js'||path==='/laudos.css'
 if(reportPanel&&!owner&&!inspector)return notFound()
 if(inspector&&path==='/admin'&&!post){r.writeHead(303,{Location:'/laudos'});return r.end()}
 const restricted=path==='/admin'||path==='/admin.js'||path.startsWith('/admin/')||path==='/contratos-admin'||path==='/contratos-admin.js'
 if(!owner&&restricted)return notFound()
 if(!restricted&&!Object.hasOwn(assets,path)&&!['/api/','/foto/','/file/'].some(prefix=>path.startsWith(prefix)))return notFound()
 if(!post&&path==='/admin/'){r.writeHead(303,{Location:'/admin'});return r.end()}
 const flags='; Path=/; HttpOnly; SameSite=Strict'+(secure?'; Secure':'')
 function login(row,googleSub,email){
  check(googleId&&googleSub&&email,'Use o login com Google.',403)
  const token=salt()
  sessions.delete(sid)
  sessions.set(digest(token),{id:row.id,googleSub,email,until:Date.now()+8*3600000})
  r.appendHeader('Set-Cookie','inspec_session='+token+flags+'; Max-Age=28800')
  return send({role:row.role==='client'&&googleSub&&laudos.isStaff(email)?'inspector':row.role})
 }
 if(post&&(path==='/api/google/start'||path==='/api/google')){
  check(googleId,'Login com Google ainda não configurado.',503)
  limit('google:'+(secure?q.headers['x-real-ip']||q.socket.remoteAddress:q.socket.remoteAddress),60,60000)
  const body=await read(q)
  const starting=path==='/api/google/start'
  const attempt=starting?(body.isolated===true?salt():''):(body.attempt??'')
  check(typeof attempt==='string'&&(!attempt||/^[a-f0-9]{48}$/.test(attempt)),'Login expirado. Tente novamente.',401)
  const name=attempt?'inspec_google_'+attempt:'inspec_google'
  const attrs=attempt?flags.replace('Path=/','Path=/api/google'):flags
  const challenge=digest(cookie(name))
  if(path==='/api/google/start'){
   const token=salt(),nonce=salt(),b=body
   challenges.delete(challenge)
   const invite=b.invite?{token:txt(b.invite,43),role:txt(b.role,10)}:null
   challenges.set(digest(token),{nonce,invite,attempt,until:Date.now()+600000})
   r.setHeader('Set-Cookie',name+'='+token+attrs+'; Max-Age=600')
   return send({clientId:googleId,nonce,attempt})
  }
  const state=challenges.get(challenge)
  challenges.delete(challenge)
  if(attempt)r.setHeader('Set-Cookie',name+'='+attrs+'; Max-Age=0')
  check(state&&state.attempt===attempt&&state.until>Date.now(),'Login expirado. Tente novamente.',401)
  const user=await identity(body.credential,googleId,state.nonce).catch(()=>null)
  check(user,'Não foi possível confirmar sua conta Google.',401)
  const isOwner=user.email===ownerEmail
  const invitation=state.invite?contracts.googleInvitation(state.invite.token,state.invite.role,user.email):null
  if(invitation)check(!isOwner&&!laudos.isStaff(user.email),'Use a conta Google do comprador ou vendedor autorizado.',403)
  let row=one('SELECT u.id,u.role,u.email FROM users u JOIN google_accounts g ON g.user=u.id WHERE g.sub=?',user.sub)
  if(!row){
   if(isOwner){
    row=one("SELECT id,role FROM users WHERE email='admin@inspecar.local' AND role='admin'")
    check(row&&!one('SELECT 1 FROM google_accounts WHERE user=?',row.id),'Conta administrativa indisponível.',403)
   }else{
    const existing=one('SELECT id,role,email,hash FROM users WHERE email=?',user.email)
    if(existing){
     // A different sub must never replace an existing Google identity.
     check(existing.role==='client'&&existing.hash&&!one('SELECT 1 FROM google_accounts WHERE user=?',existing.id)&&user.emailAuthority,
       'Conta já cadastrada. Fale com a INSPECAR para confirmar seu acesso pelo Google.',409)
     row={id:existing.id,role:existing.role,email:existing.email}
    }else{
     row={id:uid(),role:state.invite?.role==='seller'?'seller':'client',email:user.email,newAccount:true}
    }
   }
   // Retain existing IDs and historical records; only verified Google identity can create the binding.
   db.exec('BEGIN IMMEDIATE')
   try{
    if(row.newAccount)run("INSERT INTO users VALUES(?,?,?,NULL,?,?)",row.id,user.name,user.email,row.role,Date.now())
    run('INSERT INTO google_accounts VALUES(?,?)',user.sub,row.id)
    db.exec('COMMIT')
   }catch(err){db.exec('ROLLBACK');throw err}
  }
  check(isOwner?row.role==='admin':['client','seller'].includes(row.role)&&row.email===user.email,'Conta não autorizada.',403)
  if(invitation)contracts.claim(state.invite.token,state.invite.role,row,true)
  return login(row,user.sub,user.email)
 }
 if(Object.hasOwn(assets,path)){
 const f=assets[path];r.setHeader('Content-Type',mimes[f.split('.').pop()])
 let data=readFileSync('./public/'+f)
 if(f==='index.html'){
 const p=prices(),format=n=>(n/100).toLocaleString('pt-BR',{minimumFractionDigits:n%100?2:0})
 data=data.toString()
 if(!storeEnabled())data=data.replace(/<!-- STORE START -->[\s\S]*?<!-- STORE END -->/g,'')
 data=data.replace(/@@(\w+)@@/g,(_,k)=>format(({sum:p.completa*2,eBalance:p.express-8000,cBalance:p.cautelar-8000,mFull:p.completa-8000,mBalance:p.completa-p.placa-8000,...p})[k]))
 }
 return r.end(data)
 }
 const listCars=privateView=>all("SELECT *, (SELECT id FROM photos WHERE listing=listings.id ORDER BY rowid DESC LIMIT 1) cover FROM listings "+(privateView?'':"WHERE checked=1 AND status IN ('Disponível','Reservado','Vendido')")+" ORDER BY updated DESC").map(x=>({...x,photos:all('SELECT id FROM photos WHERE listing=? ORDER BY rowid DESC',x.id).map(p=>p.id)}))
 if(path.startsWith('/foto/')&&!post){
 check(owner||storeEnabled(),'Foto indisponível',404)
 const pic=one("SELECT mime,storage FROM photos JOIN listings ON photos.listing=listings.id WHERE photos.id=? AND (?=1 OR (checked=1 AND status IN ('Disponível','Reservado','Vendido')))",path.slice(6),Number(owner))
 check(pic,'Foto indisponível',404);r.setHeader('Content-Type',pic.mime);return r.end(vault.fileRead(pic.storage))
 }
 if(path==='/api/listings'&&!post)return send(storeEnabled()?listCars(false):[])
 if(path==='/api/start')return send({me,live,catalog,storeEnabled:storeEnabled(),google:!!googleId,items:all('SELECT *, (SELECT count(*) FROM files WHERE parent=items.id) ready FROM items WHERE published=1')})
 if(path==='/api/auth')return notFound()
 if(post&&path==='/api/out'){sessions.delete(sid);r.setHeader('Set-Cookie','inspec_session=; Path=/; Max-Age=0; HttpOnly; SameSite=Strict');return send({})}
 check(me,'Entre na sua conta',401)
 if(path==='/api/carhunter/whatsapp'&&!post)return send({url:'https://wa.me/5581920085098'})
 if(path==='/api/vistoria'&&!post)return send(visitPanel({one,all,check,contracts,laudos,eligible,ownerEmail},url.searchParams.get('id')||'',me,owner))
 if(path.startsWith('/api/contracts/'))return await contracts.handle({q,r,url,path,post,me,owner,google:!!session.googleSub,send})
 if(me.role==='seller'&&path!=='/api/me')return notFound()
 if(path.startsWith('/api/laudos/'))return await laudos.handle({q,r,url,path,post,me,owner,send,active:()=>sessions.get(sid)===session&&session.until>Date.now()})
 if(inspector)return notFound()
 if(path.startsWith('/file/'))return serveFile(q,r,me,path.slice(6))
 const admin=owner
 if(path.startsWith('/admin/'))check(admin,'Acesso restrito',403)
 if(path.startsWith('/admin/listing'))check(owner,'Somente o proprietário pode gerenciar a vitrine.',403)
 if(post&&path==='/admin/listing/photo'){
 const id=url.searchParams.get('id')
 check(one('SELECT id FROM listings WHERE id=?',id),'Selecione um anúncio')
 const {main,mime}=await processPhoto(q,check)
 check(sessions.get(sid)===session&&session.until>Date.now(),'Entre novamente.',403)
 check(one('SELECT id FROM listings WHERE id=?',id),'Anúncio removido.',404)
 check(one('SELECT count(*) n FROM photos WHERE listing=?',id).n<12,'Limite de 12 fotos')
 const photo=uid(),storage=media.write(main)
 try{run("INSERT INTO photos(id,listing,mime,bytes,storage) VALUES(?,?,?,X'',?)",photo,id,mime,storage)}
 catch(e){media.drop(storage);throw e}
 return send({id:photo})
 }
 if(path==='/admin/upload'&&post)return send(await upload(q,url.searchParams))
 if(path==='/admin/data'&&url.searchParams.get('view')==='main'){
  const now=new Date(Date.now()-10800000),ym=[now.getUTCFullYear(),now.getUTCMonth()]
  const start=Date.UTC(...ym,1,3),end=Date.UTC(ym[0],ym[1]+1,1,3)
  const stats=one(`SELECT
   (SELECT coalesce(sum(value),0) FROM orders WHERE paid>=? AND paid<?) income,
   (SELECT count(*) FROM users WHERE role='client')+(SELECT count(*) FROM manual_clients) clients,
   (SELECT count(*) FROM visits WHERE status<>'Agendada') completed,
   (SELECT count(*) FROM cases WHERE step NOT IN ('Entregue','Cancelada')) searches`,start,end)
  const visits=all("SELECT id,user,plate,day,service,caseId,status FROM visits WHERE status='Agendada' ORDER BY day DESC")
  const orders=all('SELECT o.id,o.user,o.kind,o.label,o.plate,o.value,o.paid,o.status,o.created,o.ref,r.method FROM orders o LEFT JOIN receipts r ON r.order_id=o.id ORDER BY o.created DESC LIMIT 8')
  const clients=all(`SELECT id,name FROM users WHERE role='client' AND id IN (
   SELECT user FROM visits WHERE status='Agendada' UNION SELECT user FROM (SELECT user FROM orders ORDER BY created DESC LIMIT 8))`)
  const internal=all(`SELECT visit,json_extract(customer,'$.name') name FROM internal_visits WHERE visit IN (
   SELECT id FROM visits WHERE status='Agendada' UNION SELECT ref FROM (SELECT ref FROM orders ORDER BY created DESC LIMIT 8))`)
  const digital=all("SELECT i.id FROM intake i JOIN visits v ON v.id=i.id WHERE v.status='Agendada' AND i.done=1").map(r=>r.id)
  return send({live,catalog,stats,orders,visits,internal,clients,digital,items:all('SELECT id,title FROM items')})
 }
 if(path==='/admin/data'&&url.searchParams.get('view')==='clients')return send({live,catalog,orders:[],visits:[],sellers:all("SELECT name,email,created FROM users WHERE role='seller' ORDER BY created DESC")})
 if(path==='/admin/data')return send({manualCount:one('SELECT count(*) n FROM manual_clients').n,internal:all("SELECT visit,json_extract(customer,'$.name') name FROM internal_visits"),pendingVisits:all("SELECT id,offer FROM intake WHERE done=0 AND expires>? ORDER BY rowid DESC",Date.now()).map(x=>{const o=JSON.parse(x.offer);return {id:x.id,day:o.day,kind:o.kind}}).filter(x=>x.kind!=='busca'),digital:contracts.targets(),live,catalog,storeEnabled:storeEnabled(),listings:owner?listCars(true):[],clients:all("SELECT id,name,email,created FROM users WHERE role='client' ORDER BY created DESC"),sellers:all("SELECT id,name,email,created FROM users WHERE role='seller' ORDER BY created DESC"),orders:all('SELECT o.id,o.user,o.kind,o.label,o.plate,o.value,o.paid,o.status,o.created,o.ref,r.method FROM orders o LEFT JOIN receipts r ON r.order_id=o.id ORDER BY o.created DESC'),items:all('SELECT * FROM items'),visits:all('SELECT * FROM visits ORDER BY day DESC'),cases:all('SELECT * FROM cases ORDER BY created DESC'),cars:all('SELECT * FROM cars'),files:all('SELECT * FROM files ORDER BY created')})
 if(path==='/api/me'){
 if(me.role==='seller')return send({orders:[],visits:[],files:[],available:[],cases:[],contracts:contracts.mine(me)})
 const orders=all('SELECT o.*,c.url AS cardUrl,c.total AS cardTotal,r.method FROM orders o LEFT JOIN card_orders c ON c.id=o.id LEFT JOIN receipts r ON r.order_id=o.id WHERE o.user=? ORDER BY o.created DESC',me.id).map(o=>outside(o.kind)?{...o,pix:null,cardUrl:null,cardTotal:null}:o)
 return send({orders,contracts:contracts.mine(me),visits:all("SELECT * FROM visits WHERE user=?",me.id).map(v=>({id:v.id,plate:v.plate,service:v.service,day:v.day,status:v.status,report:v.status==='Liberada'&&eligible(v)?v.report:null,...laudos.clientData(v.id),video:eligible(v)&&v.status==='Liberada'?laudos.clientData(v.id).video:'',digital:contracts.digitalTarget(v.id),newContract:contracts.visitState(v).buyer,paymentPending:!eligible(v)})),files:all("SELECT id,title,parent,mime,type FROM files WHERE type!='report' ORDER BY created").filter(x=>access(me.id,x.parent)),available:all("SELECT id FROM items WHERE published=1 AND kind IN ('ebook','course')").filter(x=>access(me.id,x.id)).map(x=>x.id),cases:all('SELECT id,wish,step FROM cases WHERE user=?',me.id)})
 }
 check(post,'Rota inexistente',404)
 const b=await read(q)
 if(path.startsWith('/admin/'))check(owner&&sessions.get(sid)===session&&session.until>Date.now(),'Entre novamente.',403)
 if(path==='/admin/clientes' || path==='/admin/cliente-avulso'){
  check(owner&&sessions.get(sid)===session&&session.until>Date.now(),'Entre novamente no painel.',403)
  check(b&&typeof b==='object'&&!Array.isArray(b),'Cadastro inválido.')
  return send(path==='/admin/clientes'?contacts.page(b):contacts.add(b))
 }
 const internal=['/admin/avulsa','/admin/avulsa/receive'].includes(path)
 const receiving=internal||path==='/admin/receipt'||path==='/admin/bill'||path==='/admin/receipt/cancel'
 const ctx=receiving?{actor:me,session,path}:null
 if(receiving){
  check(owner&&sessions.get(sid)===session&&session.until>Date.now(),'Entre novamente no painel.',403)
  check(b&&typeof b==='object'&&!Array.isArray(b),'Dados de pagamento inválidos.')
  if(internal)return send(internalVisit(ctx,b))
  if(path==='/admin/receipt/cancel'){
   if(typeof b.token==='string'&&session.receiptReview?.hash===digest(b.token))delete session.receiptReview
   return send({ok:true})
  }
  if(path==='/admin/receipt')return send(confirmService(ctx,b))
 }
 if(catalog&&['/api/buy','/api/check'].includes(path))check(false,'Pagamentos indisponíveis. Entre em contato pelo WhatsApp.',503)
 if(path==='/admin/included-query'){check(!privateVisit(txt(b.id)),'Consulta indisponível',404);return send(await includedQuery(txt(b.id)))}
 if(path==='/admin/store'){
 check(owner,'Acesso restrito',403)
 check(typeof b.enabled==='boolean','Estado da loja inválido')
 run('UPDATE store_settings SET enabled=? WHERE id=1',Number(b.enabled))
 return send({storeEnabled:storeEnabled()})
 }
 if(path==='/admin/listing/action'){
 const id=txt(b.id), listing=one('SELECT * FROM listings WHERE id=?',id)
 check(listing,'Anúncio inexistente',404)
 check(['pause','resume','sold','delete'].includes(b.action),'Ação inválida')
 if(b.action==='delete'){
 const oldPhotos=all('SELECT storage FROM photos WHERE listing=?',id)
 db.exec('BEGIN IMMEDIATE')
 try{run('DELETE FROM photos WHERE listing=?',id);run('DELETE FROM listings WHERE id=?',id);db.exec('COMMIT')}
 catch(e){db.exec('ROLLBACK');throw e}
 for(const p of oldPhotos)media.drop(p.storage)
 }else{
 const status={pause:'Pausado',resume:'Disponível',sold:'Vendido'}[b.action]
 check(status==='Pausado'||listing.checked===1,'Confirme a vistoria antes de publicar.')
 run('UPDATE listings SET status=?,updated=? WHERE id=?',status,Date.now(),id)
 }
 return send({id})
 }
 if(path==='/admin/listing/remove-photo'){
 const prev=one('SELECT storage FROM photos WHERE id=? AND listing=?',txt(b.photo),txt(b.id))
 run('DELETE FROM photos WHERE id=? AND listing=?',b.photo,b.id);media.drop(prev?.storage);return send({})
 }
 if(path==='/admin/listing'){
 const id=b.id||uid()
 check(!b.id||one('SELECT id FROM listings WHERE id=?',id),'Anúncio inexistente')
 check(['Rascunho','Disponível','Reservado','Vendido','Arquivado','Pausado'].includes(b.status))
 check(['Sedã','SUV','Hatch','Picape','Outro'].includes(b.category))
 check(Number.isInteger(b.year)&&b.year>=1900&&b.year<=new Date().getFullYear()+1&&Number.isInteger(b.km)&&b.km>=0&&b.km<10000000&&money(b.price)>0)
 check(!['Disponível','Reservado'].includes(b.status)||b.checked===true,'Confirme a vistoria antes de publicar.')
 run('INSERT INTO listings VALUES(?,?,?,?,?,?,?,?,?,?,?) ON CONFLICT(id) DO UPDATE SET name=excluded.name,year=excluded.year,km=excluded.km,price=excluded.price,category=excluded.category,city=excluded.city,description=excluded.description,status=excluded.status,checked=excluded.checked,updated=excluded.updated',id,txt(b.name,100),b.year,b.km,b.price,b.category,txt(b.city,80),txt(b.description,1800),b.status,Number(b.checked===true),Date.now())
 return send({id})
 }
 if(path==='/api/buy'){
 check(!admin,'Use uma conta de cliente para comprar')
 limit('buy'+me.id,10,60000)
 const i=item(txt(b.id));check(i&&i.published&&i.price>0&&i.price===b.expected,'Atualize a página e verifique o preço')
 if(i.id==='placa'){
 const p=plate(b.plate)
 const existing=one("SELECT * FROM orders WHERE user=? AND plate=? AND kind='placa' AND (status IN ('consultando','revisão') OR (paid IS NOT NULL AND paid>?)) ORDER BY created DESC",me.id,p,Date.now()-86400000)
 return send(existing||await charge(me.id,'placa',i.title,i.price,p))
 }
 check(one('SELECT id FROM files WHERE parent=?',i.id)&&['course','ebook'].includes(i.kind)&&!access(me.id,i.id),'Produto indisponível ou já comprado')
 return send(await charge(me.id,'produto',i.title,i.price,'',i.id))
 }
 if(path==='/api/check'){
 const o=getOrder(txt(b.id));check(o&&(admin||o.user===me.id),'Pedido não encontrado',404)
 limit('check'+me.id,40,60000)
 if(outside(o.kind))return send({id:o.id,paid:o.paid,status:o.status,value:o.value,kind:o.kind})
 const checked=await settle(o.id,!live&&b.simulate===true)
 const card=one('SELECT url AS cardUrl,total AS cardTotal FROM card_orders WHERE id=?',o.id)
 return send({...checked,...card})
 }
 if(path==='/admin/item'){
 const id=b.id?txt(b.id):uid(),i=item(id),kind=i?.kind||b.kind
 check(!b.id||i,'Produto não encontrado')
 check(id!=='sinal'||b.price===8000,'O contrato prevê sinal de R$ 80,00.')
 check(i||['course','ebook','service'].includes(kind))
 const value=b.price===null&&!['base','placa'].includes(kind)&&id!=='placa'?null:money(b.price)
 const p={...prices(),[id]:value}
 check(p.sinal>0&&p.placa>0&&p.busca>0&&p.express>8000&&Math.min(p.completa,p.cautelar)>p.sinal+p.placa,'Confira preços, sinal e consulta')
 run('INSERT OR REPLACE INTO items VALUES(?,?,?,?,?)',id,kind==='base'||id==='placa'?i.title:txt(b.title,90),value,kind,kind==='base'||id==='placa'||b.published?1:0)
 return send({id})
 }
 if(path==='/admin/case'){
 if(b.id)check(/^[a-f0-9-]{36}$/.test(b.id))
 const id=b.id||uid(),user=customer(b.user)
 check(!b.id||one('SELECT id FROM cases WHERE id=? AND user=?',id,user))
 run('INSERT INTO cases VALUES(?,?,?,?,?,?,?) ON CONFLICT(id) DO UPDATE SET wish=excluded.wish,budget=excluded.budget,step=excluded.step,next=excluded.next',id,user,txt(b.wish),money(b.budget),txt(b.step),String(b.next||'').slice(0,500),Date.now())
 return send({id})
 }
 if(path==='/admin/car'){
 if(b.id)check(/^[a-f0-9-]{36}$/.test(b.id))
 const id=b.id||uid()
 check(one('SELECT id FROM cases WHERE id=?',b.caseId))
 if(b.link)check(/^https?:\/\//i.test(txt(b.link,2000)),'URL inválida')
 run('INSERT INTO cars VALUES(?,?,?,?,?,?,?) ON CONFLICT(id) DO UPDATE SET name=excluded.name,price=excluded.price,link=excluded.link,status=excluded.status,notes=excluded.notes',id,b.caseId,txt(b.name),money(b.price),b.link||'',txt(b.status),String(b.notes||'').slice(0,1200))
 return send({id})
 }
 if(path==='/admin/visit'){
 if(b.id)check(/^[a-f0-9-]{36}$/.test(b.id))
 const id=b.id||uid(),user=customer(b.user),v=one('SELECT * FROM visits WHERE id=?',id)
 if(b.caseId&&!v)check(!contracts.digitalTarget(b.caseId),'Use o link de vistoria do CarHunter em Contratos.')
 if(b.caseId)check(one('SELECT id FROM cases WHERE id=? AND user=?',b.caseId,user),'A busca pertence a outro cliente')
 check(['Agendada','Realizada'].includes(b.status)&&/^\d{4}-\d\d-\d\d$/.test(b.day))
 check(b.status==='Agendada'||(v?.status==='Realizada'&&!laudos.job(id)),'Finalize a vistoria pelo módulo Laudos após conferir contrato e checklist.')
 check(!v||(v.status!=='Realizada'||b.status==='Realizada'),'A vistoria já foi realizada')
 check(!laudos.job(id)||(!laudos.job(id).contract&&!laudos.report(id))||v?.day===b.day,'Data bloqueada após geração do contrato')
 check(!v||!contracts.visitState(v).exists||v.day===b.day,'Data bloqueada após emissão de contrato')
 check(!v||(v.status!=='Liberada'&&v.user===user&&v.plate===plate(b.plate)&&v.service===b.service&&v.caseId===(b.caseId||'')),'Dados fixos da vistoria não podem mudar')
 check(['cautelar','completa'].includes(b.service)&&(!b.caseId||b.service==='completa'))
 run('INSERT INTO visits VALUES(?,?,?,?,?,?,?,?,NULL) ON CONFLICT(id) DO UPDATE SET status=excluded.status,day=excluded.day,notes=excluded.notes',id,user,plate(b.plate),b.service,b.day,String(b.notes||'').slice(0,1200),b.status,b.caseId||'')
 if(b.status==='Agendada')laudos.prepare(id)
 return send({id})
 }
 if(path==='/admin/bill'){
 check(!contracts.digitalTarget(b.ref),'Confirme o recebimento no painel do serviço.',409)
 check((b.preview===true||b.confirmed===true)&&['pix','maquineta'].includes(b.method),'Confirme o recebimento externo e a forma de pagamento.')
 const client=customer(b.user),ref=txt(b.ref)
 const target=one('SELECT * FROM visits WHERE id=? AND user=?',ref,client)||one('SELECT * FROM cases WHERE id=? AND user=?',ref,client)
 check(target&&!target.caseId,'Vistorias do CarHunter já estão incluídas')
 const service=target.service||'busca',p=prices()
 check(['sinal','saldo','busca'].includes(b.kind))
 const prior=all("SELECT * FROM orders WHERE ref=? AND status!='expirada'",ref)
 check(!prior.some(x=>x.kind===b.kind&&x.paid),'Pagamento já registrado',409)
 const agreementV3=service==='busca'?contracts.by(ref,'busca'):contracts.by(ref,service)
 const quote=agreementV3?JSON.parse(agreementV3.quote):null
 if(secure&&(b.kind==='sinal'||b.kind==='busca'))check(agreementV3?.verified||!!laudos.job(ref)?.verified,'Emita e confira o contrato padronizado antes da cobrança.')
 let value=quote?.price??p.busca,agreement=null
 if(service!=='busca'){
 check(b.kind!=='busca')
 const deposit=prior.find(x=>x.kind==='sinal')
 if(b.kind==='sinal'){
 check(target.status==='Agendada','Sinal apenas na reserva')
 check(b.accepted===true,'Confirme o aceite já coletado')
 if(agreementV3)check(agreementV3.verified,'O contrato do comprador precisa estar assinado e conferido')
 const priorAgreement=one('SELECT * FROM agreements WHERE visit=?',ref)
 if(priorAgreement)return send(recordReceipt(ctx,b,client,ref,'sinal',item(service).title+' • reserva',priorAgreement.deposit+priorAgreement.travel,target.plate))
 check(!b.credit||service==='completa'||quote?.creditId===b.credit,'A cautelar não permite abatimento')
 const credit=b.credit?one("SELECT * FROM orders WHERE id=? AND kind='placa' AND user=? AND plate=? AND status='concluída' AND paid IS NOT NULL",b.credit,client,target.plate):null
 check(quote?(!b.credit||credit):credit,'Selecione a consulta paga da mesma placa')
 if(credit)check(!one('SELECT visit FROM agreements WHERE credit=?',credit.id),'Crédito já usado')
 const travel=quote?.travel??VISIT_FEE,deposit=8000,price=quote?.price??p[service];money(travel+deposit)
 if(quote)check(quote.travel===travel&&quote.creditId===(credit?.id||null),'Valores devem coincidir com o contrato assinado')
 check(price>deposit+(credit?.value||0))
 agreement=[ref,credit?.id||null,price,deposit,travel,txt(b.proof,500)]
 value=money(deposit+travel)
 }else{
 check(target.status==='Realizada'&&deposit?.paid,'Confirme a realização e o sinal')
 const a=one('SELECT * FROM agreements WHERE visit=?',ref)
 check(a,'Reserva não encontrada');value=a.price-a.deposit-(a.credit?getOrder(a.credit)?.value||0:0)
 }
 }else {check(b.kind==='busca');if(agreementV3)check(agreementV3.verified,'Contrato CarHunter precisa estar assinado e conferido')}
 return send(recordReceipt(ctx,b,client,ref,b.kind,item(service).title+' • '+(b.kind==='sinal'?'Sinal e custos operacionais + deslocamento':b.kind),value,target.plate||'',agreement))
 }
 if(path==='/admin/release'){
 const v=one("SELECT * FROM visits WHERE id=? AND status='Realizada'",b.id)
 check(v?.report,'Anexe o laudo e confirme a realização')
 if(laudos.job(v.id))check(laudos.report(v.id)?.status==='finished'&&laudos.ready(v.id),'Contrato ou laudo pendente')
 check(eligible(v),'Pagamento integral, documentos ou finalização ainda pendentes')
 run("UPDATE visits SET status='Liberada' WHERE id=?",v.id);return send({})
 }
 check(false,'Rota inexistente',404)
 }catch(e){if(!e.codeHTTP&&!live&&!secure)console.error(e);if(!r.headersSent){r.writeHead(e.codeHTTP||500,{'Content-Type':'application/json'});r.end(JSON.stringify({error:e.codeHTTP?e.message:'Operação não concluída. Verifique os dados.'}))}else r.destroy()}
})
db.exec('CREATE TABLE IF NOT EXISTS agreements(visit TEXT PRIMARY KEY,credit TEXT UNIQUE,price INTEGER,deposit INTEGER,travel INTEGER,proof TEXT,at INTEGER)')
const contacts=directory({db,run,one,all,check,txt})
media.migrate()
vault.activate()
setInterval(()=>{const now=Date.now()
 for(const [key,s] of challenges)if(s.until<=now)challenges.delete(key)
 for(const [key,s] of sessions)if(s.until<=now)sessions.delete(key)
 for(const [key,arr] of limits)if(arr.at(-1)<now-60000)limits.delete(key)
},60000).unref()
server.requestTimeout=1800000
server.listen(port,'127.0.0.1',()=>console.log(base+' • '+(live?'REAL':catalog?'CATÁLOGO':'TESTE')+' • Painel '+base+'/admin'))

server.once('listening',()=>{
 if(process.platform==='win32'&&process.argv.includes('--open'))spawn('explorer.exe',[base+'/'],{stdio:'ignore'}).unref()
})
