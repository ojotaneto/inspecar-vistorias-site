import {digitalFlow,VISIT_FEE,whatsapp} from './digital.mjs'
import {randomUUID as uid,randomBytes,createHash} from 'node:crypto'
import {readFileSync} from 'node:fs'
const templates=JSON.parse(readFileSync(new URL('./contratos-padrao.json',import.meta.url),'utf8'))
const sha=b=>createHash('sha256').update(b).digest('hex'),token=()=>randomBytes(32).toString('base64url'),now=()=>Date.now()
const company='INSPECAR, CNPJ 56.388.600/0001-23, endereço Av. Ulisses Montarroyos, 6036'
const labels={express:'Vistoria Express',cautelar:'Vistoria cautelar',completa:'Vistoria mecânica completa',busca:'CarHunter',vendedor:'Autorização do vendedor'}
const br=n=>(n/100).toLocaleString('pt-BR',{style:'currency',currency:'BRL'})
const roleName={buyer:'Comprador',seller:'Vendedor',company:'INSPECAR'}
const keyRE=/^[A-Za-z0-9_-]{43}$/
const validId=x=>typeof x==='string'&&/^[a-f0-9-]{36}$/.test(x)
const LIMIT=24*60*60*1000*7
function signaturePdf(title,text,roles,code){
 const normalize=s=>String(s).replace(/[\u2010-\u2015]/g,'-').replace(/[\u2018\u2019]/g,"'").replace(/[\u201c\u201d]/g,'"').replace(/[^\x20-\xff\n]/g,'?')
 // Helvetica WinAnsi advance widths in thousandths of an em.
 const widths=[278, 278, 355, 556, 556, 889, 667, 191, 333, 333, 389, 584, 278, 333, 278, 278, 556, 556, 556, 556, 556, 556, 556, 556, 556, 556, 278, 278, 584, 584, 584, 556, 1015, 667, 667, 722, 722, 667, 611, 778, 722, 278, 500, 667, 556, 833, 722, 778, 667, 778, 722, 667, 611, 722, 667, 944, 667, 667, 611, 278, 278, 278, 469, 556, 333, 556, 556, 500, 556, 556, 278, 556, 556, 222, 222, 500, 222, 833, 556, 556, 556, 556, 333, 500, 278, 556, 500, 722, 500, 500, 500, 334, 260, 334, 584, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 278, 333, 556, 556, 556, 556, 260, 556, 333, 737, 370, 556, 584, 333, 737, 333, 400, 584, 333, 333, 333, 556, 537, 278, 333, 333, 365, 556, 834, 834, 834, 611, 667, 667, 667, 667, 667, 667, 1000, 722, 667, 667, 667, 667, 278, 278, 278, 278, 722, 722, 778, 778, 778, 778, 778, 584, 778, 722, 722, 722, 722, 667, 667, 611, 556, 556, 556, 556, 556, 556, 889, 500, 556, 556, 556, 556, 278, 278, 278, 278, 556, 556, 556, 556, 556, 556, 556, 584, 611, 556, 556, 556, 556, 500, 556, 500]
 const wrap=(line,size,max)=>{
  const result=[]
  let row='',used=0
  for(const word of normalize(line).split(/\s+/)){
   if(!word)continue
   const width=c=>(widths[c.charCodeAt(0)-32]||1000)*size/1000
   const length=[...word].reduce((n,c)=>n+width(c),0)
   if(row&&used+width(' ')+length>max){result.push(row);row='';used=0}
   if(row){row+=' ';used+=width(' ')}
   for(const c of word){
    if(used+width(c)>max){result.push(row);row='';used=0}
    row+=c;used+=width(c)
   }
  }
  if(row)result.push(row)
  return result
 }
 const ink='0.086 0.094 0.106',muted='0.33 0.36 0.39',orange='0.91 0.365 0.145',white='1 1 1'
 const rect=(x,y,w,h,color)=>color+' rg '+x+' '+y+' '+w+' '+h+' re f'
 const draw=(s,x,y,size,bold=false,color=ink)=>color+' rg BT /F'+(bold?2:1)+' '+size+' Tf '+x+' '+y+' Td <'+Buffer.from(normalize(s),'latin1').toString('hex')+'> Tj ET'
 const pages=[[]]
 let y=733
 function room(height){
  if(y-height<50){pages.push([]);y=733}
 }
 function add(...ops){pages.at(-1).push(...ops)}
 for(const line of text.split('\n')){
  if(!line.trim()){y-=5;continue}
  const heading=/^(?:(\d{1,2})  (.+)|(Assinaturas|Assinaturas eletrônicas))$/.exec(line)
  if(heading){
   room(78)
   if(y<733)y-=6
   add(rect(40,y-21,515,27,'0.95 0.955 0.96'),rect(40,y-21,3,27,orange))
   if(heading[1])add(draw(heading[1].padStart(2,'0'),52,y-12,11,true,'0.72 0.245 0.07'))
   add(draw(heading[2]||heading[3],heading[1]?80:52,y-12,12,true))
   y-=39
   continue
  }
  const rows=wrap(line,10.6,508)
  room(Math.min(rows.length,4)*14.7+6)
  for(let j=0;j<rows.length;j++){
   room(j===rows.length-2?30:15)
   add(draw(rows[j],42,y,10.6))
   y-=14.7
  }
  y-=5
 }
 if(roles.length){
  pages.push([draw('Assinaturas eletrônicas',40,725,17,true),
   draw('Assine pelo portal Gov.br com conta prata ou ouro.',40,697,11),
   draw('Preserve o PDF original e não imprima ou converta.',40,679,11),
   draw('Use os espaços abaixo para posicionar as assinaturas digitais.',40,661,11)])
 }
 const obj=['<< /Type /Catalog /Pages 2 0 R >>','','<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica /Encoding /WinAnsiEncoding >>','<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica-Bold /Encoding /WinAnsiEncoding >>']
 const h=s=>Buffer.from(normalize(s),'latin1').toString('hex'),refs=[]
 for(let i=0;i<pages.length;i++){
  const p=obj.length+1,stream=p+1;refs.push(p+' 0 R')
  const category=title.includes('vendedor')?'AUTORIZAÇÃO':title.includes('Evidências')?'ASSINATURAS':'CONTRATO DE PRESTAÇÃO DE SERVIÇOS'
  const mark='0 0 m 0 20 l 0 32.67 6.33 39 19 39 c 46 39 l 31 26.28 l 21 26.28 l 17 26.28 15 24.02 15 19.5 c 15 12.72 l h f'
  const content=[
   rect(0,760,595,82,ink),rect(0,757,595,3,orange),
   'q '+orange+' rg 0.79 0 0 0.79 41 784 cm '+mark+' -1 0 0 -1 47.3 40.534 cm '+mark+' Q',
   draw('Inspecar',86,792,22,true,white),
   draw(category,302,811,9,true,'1 0.57 0.34'),draw(title,302,785,15,true,white),
   ...pages[i],
   rect(40,45,515,0.8,'0.8 0.81 0.82'),rect(40,45,39,2,orange),
   draw('INSPECAR',40,26,9,true),draw(code,104,26,8.5,false,muted),
   draw('Página '+(i+1)+' de '+pages.length,486,26,9,true)]
  if(i===pages.length-1)roles.forEach((x,j)=>{const y=595-j*145;content.push('0.65 G 40 '+(y-65)+' 510 86 re S','BT /F2 11 Tf 45 '+(y+30)+' Td <'+h(roleName[x])+'> Tj ET','BT /F1 9 Tf 45 '+(y-83)+' Td <'+h('Campo para posicionamento da assinatura digital no Gov.br')+'> Tj ET')})
  const s=content.join('\n');obj.push('<< /Type /Page /Parent 2 0 R /MediaBox [0 0 595 842] /Resources << /Font << /F1 3 0 R /F2 4 0 R >> >> /Contents '+stream+' 0 R >>','<< /Length '+Buffer.byteLength(s)+' >>\nstream\n'+s+'\nendstream')
 }
 obj[1]='<< /Type /Pages /Kids ['+refs.join(' ')+'] /Count '+pages.length+' >>'
 let out='%PDF-1.4\n',offset=[0];obj.forEach((x,i)=>{offset.push(Buffer.byteLength(out));out+=(i+1)+' 0 obj\n'+x+'\nendobj\n'})
 const at=Buffer.byteLength(out);out+='xref\n0 '+offset.length+'\n0000000000 65535 f \n'+offset.slice(1).map(x=>String(x).padStart(10,'0')+' 00000 n \n').join('')+'trailer\n<< /Size '+offset.length+' /Root 1 0 R >>\nstartxref\n'+at+'\n%%EOF\n'
 return Buffer.from(out)
}
export function createContracts({charge,mp,catalog,live,plate,limit,prepare,db,one,all,run,check,txt,read,vault,prices,ownerEmail}){
 db.exec(`
 CREATE TABLE IF NOT EXISTS contracts_v3(id TEXT PRIMARY KEY,target TEXT NOT NULL,kind TEXT NOT NULL,buyer TEXT NOT NULL REFERENCES users(id),seller_email TEXT,seller_user TEXT REFERENCES users(id),version INTEGER NOT NULL,created INTEGER NOT NULL,quote TEXT NOT NULL,active INTEGER NOT NULL DEFAULT 1,verified INTEGER,verified_by TEXT,proof TEXT);
 CREATE UNIQUE INDEX IF NOT EXISTS active_contract_v3 ON contracts_v3(target,kind) WHERE active=1;
 CREATE TABLE IF NOT EXISTS contract_files_v3(id TEXT PRIMARY KEY,contract TEXT NOT NULL REFERENCES contracts_v3(id),stage TEXT NOT NULL,storage TEXT NOT NULL UNIQUE,sha TEXT NOT NULL,actor TEXT NOT NULL,created INTEGER NOT NULL,UNIQUE(contract,stage));
 CREATE TABLE IF NOT EXISTS contract_invites_v3(hash TEXT PRIMARY KEY,contract TEXT NOT NULL REFERENCES contracts_v3(id),role TEXT NOT NULL,email TEXT NOT NULL,until INTEGER NOT NULL,revoked INTEGER NOT NULL DEFAULT 0);
 CREATE TABLE IF NOT EXISTS seller_dispatch(contract TEXT PRIMARY KEY REFERENCES contracts_v3(id),raw TEXT NOT NULL);
 CREATE TABLE IF NOT EXISTS contract_events_v3(id TEXT PRIMARY KEY,contract TEXT NOT NULL REFERENCES contracts_v3(id),actor TEXT NOT NULL,event TEXT NOT NULL,detail TEXT NOT NULL,at INTEGER NOT NULL);
 `)
 const atomic=fn=>{db.exec('BEGIN IMMEDIATE');try{const result=fn();db.exec('COMMIT');return result}catch(e){try{db.exec('ROLLBACK')}catch{}throw e}}
 const record=id=>one('SELECT * FROM contracts_v3 WHERE id=? AND active=1',id)
 const by=(target,kind)=>one('SELECT * FROM contracts_v3 WHERE target=? AND kind=? AND active=1',target,kind)
 const event=(id,actor,what,detail='')=>run('INSERT INTO contract_events_v3 VALUES(?,?,?,?,?,?)',uid(),id,actor,what,detail,now())
 const files=id=>all('SELECT stage,sha,created FROM contract_files_v3 WHERE contract=? ORDER BY created',id)
 const doc=(id,stage)=>one('SELECT * FROM contract_files_v3 WHERE contract=? AND stage=?',id,stage)
 const role=(c,me,owner)=>owner?'company':me?.role==='inspector'?null:c.kind==='vendedor'&&c.seller_user===me?.id?'seller':c.kind!=='vendedor'&&c.buyer===me?.id?'buyer':null
 const next=c=>c.verified?null:c.kind==='vendedor'?doc(c.id,'seller')?null:'seller':!doc(c.id,'buyer')?'buyer':!doc(c.id,'company')?'company':null
 const summary=(c,me,owner)=>({...digital.details(c,me,owner),id:c.id,target:c.target,kind:c.kind,title:labels[c.kind],role:role(c,me,owner),verified:!!c.verified,next:next(c),created:c.created,documents:files(c.id),...(owner?{delivery:c.kind==='vendedor'?delivery(c):undefined,quote:JSON.parse(c.quote),version:c.version}:{} )})
 const contractForVisit=v=>v.caseId?by(v.caseId,'busca'):by(v.id,v.service)
 const visitState=v=>{const a=contractForVisit(v),s=by(v.id,'vendedor');return {exists:!!(a||s),ready:!!a?.verified&&(!!s?.verified||digital.own(a))&&digital.ready(v,a,s),buyer:a?.id||null,seller:s?.id||null}}
 // Only returned in owner and assigned inspector views. Pending URLs live in the encrypted vault.
 function delivery(s){
  if(!s)return null
  if(doc(s.id,'seller')||s.verified)return {signed:true}
  const v=one('SELECT * FROM visits WHERE id=?',s.target)
  if(!v||v.status!=='Agendada'||v.user!==s.buyer)return null
  const a=contractForVisit(v)
  if(!a||a.buyer!==s.buyer||!doc(a.id,'buyer'))return {waiting:true}
  const m=JSON.parse(one('SELECT meta FROM digital_docs WHERE id=?',s.id)?.meta||s.quote)
  const phone=whatsapp(m.contact)
  const raw=one('SELECT raw FROM seller_dispatch WHERE contract=?',s.id)?.raw
  const valid=raw&&one("SELECT until FROM contract_invites_v3 WHERE hash=? AND contract=? AND role='seller' AND revoked=0 AND until>?",sha(raw),s.id,now())
  const name=JSON.parse(one("SELECT info FROM digital_evidence WHERE contract=? AND stage='buyer'",a.id)?.info||'{}').name||one('SELECT name FROM users WHERE id=?',s.buyer).name
  const vehicle=m.vehicle||(m.fuel?v.notes?.split(' · ')[0]:'')
  const car=[vehicle,v.plate,m.fuel].filter(Boolean).join(' · ')
  const text='Olá! Somos da INSPECAR. '+name+' contratou uma vistoria do veículo '+car+'. Para autorizar nossa equipe a realizar a vistoria, abra o link, entre com sua conta Google e assine a autorização eletronicamente. Obrigado!\n'
  return {phone:/^\d{10,11}$/.test(phone)?'55'+phone:'',text,url:valid?'/assinar#vendedor='+raw:null}
 }
 function closeDispatch(id){
  run("UPDATE contract_invites_v3 SET revoked=1 WHERE contract=? AND role='seller'",id)
  run("DELETE FROM seller_dispatch WHERE contract=?",id)
 }
 function queueSeller(visit,actor,renew=false){
  const s=by(visit,'vendedor'),d=delivery(s)
  check(d&&!d.waiting&&!d.signed,'Aguarde a assinatura do cliente ou confira se o vendedor já assinou.',409)
  if(!renew&&d.url)return d
  const raw=token()
  run("UPDATE contract_invites_v3 SET revoked=1 WHERE contract=? AND role='seller'",s.id)
  run("INSERT INTO contract_invites_v3(hash,contract,role,email,until) VALUES(?,?,'seller','',?)",sha(raw),s.id,now()+LIMIT)
  run('INSERT OR REPLACE INTO seller_dispatch VALUES(?,?)',s.id,raw)
  event(s.id,actor,'Autorização preparada para envio pela INSPECAR')
  return {...d,url:'/assinar#vendedor='+raw}
 }
 function resend(visit,actor){
  limit('seller-invite:'+visit,5,60000)
  return atomic(()=>queueSeller(visit,actor))
 }
 function invitation(raw,claimed){
  check(typeof raw==='string'&&keyRE.test(raw)&&['buyer','seller'].includes(claimed),'Convite inválido ou expirado',404)
  const i=one('SELECT * FROM contract_invites_v3 WHERE hash=? AND revoked=0 AND until>?',sha(raw),now()),c=i&&record(i.contract)
  check(c&&i.role===claimed,'Convite inválido ou expirado',404)
  return {i,c}
 }
 function googleInvitation(raw,claimed,email){
  const {i,c}=invitation(raw,claimed)
  check(email!==ownerEmail,'Use a conta da parte autorizada.',403)
  if(claimed==='seller'){
   check(c.kind==='vendedor'&&!c.verified&&!doc(c.id,'seller'),'Esta autorização já foi assinada.',409)
   check(email!==one('SELECT email FROM users WHERE id=?',c.buyer).email,'O comprador não pode assinar pelo vendedor.',403)
   if(c.seller_user)check(email===one('SELECT email FROM users WHERE id=?',c.seller_user).email,'Este convite já está vinculado a outro vendedor.',403)
   if(!i.email){
    const d=delivery(c)
    check(d?.url==='/assinar#vendedor='+raw,'Convite expirado ou indisponível.',404)
    return {i,c}
   }
  }
  check(i.email===email,'Confira a conta Google ou solicite um novo link à INSPECAR.',403)
  return {i,c}
 }
 function claim(raw,claimed,me,google){
  check(me&&me.role!=='admin'&&me.role!=='inspector','Conta não autorizada para este convite',403)
  const {c}=googleInvitation(raw,claimed,me.email)
  if(claimed==='buyer')check(c.buyer===me.id,'Convite reservado a outro comprador',403)
  else {check(me.id!==c.buyer&&google,'Entre com Google para vincular o vendedor.',403);check(!c.seller_user||c.seller_user===me.id,'Convite já vinculado a outro vendedor',403);if(!c.seller_user)atomic(()=>{run('UPDATE contracts_v3 SET seller_user=? WHERE id=? AND seller_user IS NULL',me.id,c.id);event(c.id,me.id,'vendedor vinculado')})}
  return summary(record(c.id),me,false)
 }
 const ownerRows=()=>all('SELECT * FROM contracts_v3 WHERE active=1 ORDER BY created DESC').map(c=>summary(c,null,true))
 const mine=me=>all('SELECT * FROM contracts_v3 WHERE active=1 AND ((kind<>\'vendedor\' AND buyer=?) OR (kind=\'vendedor\' AND seller_user=?)) ORDER BY created DESC',me.id,me.id).map(c=>summary(c,me,false))
 const field=(b,k,label,max=180)=>{check(typeof b[k]==='string'&&b[k].trim()&&b[k].length<=max,'Preencha: '+label);return b[k].trim()}
 const amount=(x,label)=>{check(Number.isSafeInteger(x)&&x>=0&&x<=100000000,'Valor inválido: '+label);return x}
 function storeFile(c,stage,b,actor){const id=uid(),storage=uid();vault.fileWrite(storage,b);run('INSERT INTO contract_files_v3 VALUES(?,?,?,?,?,?,?)',id,c,stage,storage,sha(b),actor,now());return sha(b)}
 const approvedTemplate=(kind,vars,quote)=>{
  let text=templates[kind].body
  if(kind==='express')text=text.replace('[preço atual]',br(quote.price))
  if(quote.purpose&&kind!=='vendedor'){
   const ownerTerms='O contratante declara ser o proprietário do veículo e autoriza a INSPECAR a executar os procedimentos da modalidade contratada, incluindo o acesso ao veículo, fotografias e gravação da avaliação. Disponibilizará as chaves e a documentação e informará os defeitos e reparos conhecidos.'+
    (kind==='completa'?' Autoriza o uso do scanner e o teste de rodagem em condições seguras e legais. A retirada das velas depende de autorização específica e viabilidade técnica.':kind==='express'?' Autoriza a verificação básica de funcionamento e deslocamento em condições seguras e legais.':'')
   text=text.replace(', quilometragem informada pelo vendedor [km]. Vendedor/loja: [nome e contato].','. Veículo próprio. Finalidade — '+quote.purpose+'.')
    .replace(/O cliente fornecerá[^\n]+/,'O contratante fornecerá dados corretos, pagará nos prazos acordados e avisará alterações e cancelamentos com antecedência.')
    .replace(/O vendedor deverá[^\n]+/,ownerTerms)
    .replace(/Quando o vendedor não comparecer[^.]+\. /,'')
    .replace(', a autorização assinada da loja ou vendedor','')
    .replace('independente do vendedor','independente').replaceAll('do vendedor','do proprietário').replaceAll('o vendedor','o proprietário')
    .replace('Garantia e decisão de compra','Garantia e alcance da avaliação').replace('A decisão final de compra cabe ao contratante. ','')
   if(quote.purpose==='Pós-compra')text+='\nA avaliação registra o estado observado na data da inspeção. A existência anterior de defeitos depende de evidências técnicas.'
  }
  if(kind==='vendedor'&&quote.service==='express'){
   text=text.replace(/Pequenas desmontagens[^\n]+/,'Na Express, a autorização se limita à inspeção visual e funcional básica, incluindo deslocamento em condições seguras e legais, sem desmontagem.')
  }
  const fee=quote.fee?'Custos operacionais + deslocamento':'Deslocamento'
  const condition=quote.fee
   ?fee+' de '+br(quote.fee)+' por vistoria, '+(kind==='busca'?'cobrados a cada atendimento, sem acréscimo na contratação inicial do pacote.':'pagos na reserva junto com o sinal. Essa taxa não será cobrada novamente no saldo.')
   :'A taxa de deslocamento de ida e volta será cobrada separadamente do valor do serviço e informada previamente ao contratante.'
  text=text.replaceAll('[taxa de atendimento]',fee).replaceAll('[condição da taxa]',condition)
  text=text.replaceAll('R$ 349,90',br(quote.price??34990)).replaceAll('R$ 1.489,90',br(quote.price??148990)).replaceAll('R$ 889,00',br(kind==='busca'?quote.mechanical:quote.price??88900))
  if(['cautelar','completa','express'].includes(kind)){
   const values=[quote.price,quote.credit,8000,quote.travel,quote.price-8000-quote.credit]
   let i=0;text=text.replace(/\[valor\]/g,()=>br(values[i++]??0))
  }
  for(const [k,v] of Object.entries(vars))text=text.replaceAll('['+k+']',()=>String(v))
  check(!/\[[^\]\n]+\]/.test(text),'Campos obrigatórios do contrato não preenchidos')
  return text
 }
 function generate(b,me){
  const target=field(b,'target','vistoria ou busca',80),kind=field(b,'kind','modalidade',15)
  check(['visit','case'].includes(kind),'Escolha a modalidade')
  check(!one('SELECT 1 FROM internal_visits WHERE visit=?',target),'A vistoria Avulsa é de uso interno.',409)
  check(!digital.target(target),'Use o fluxo digital para este atendimento.',409)
  const v=kind==='visit'?one('SELECT * FROM visits WHERE id=?',target):null
  const c=kind==='case'?one('SELECT * FROM cases WHERE id=?',target):v?.caseId?one('SELECT * FROM cases WHERE id=?',v.caseId):null
  check(kind==='visit'?v&&v.status==='Agendada':c,'Registro não encontrado ou já concluído',404)
  const person=one("SELECT * FROM users WHERE id=? AND role='client'",(v||c).user);check(person,'Cliente não encontrado')
  if(v)check(!one('SELECT 1 FROM structured_reports WHERE visit=?',target)&&!one('SELECT contract FROM inspection_jobs WHERE visit=? AND contract IS NOT NULL',target),'Existe laudo ou contrato legado. Preserve esse registro.')
  const p=prices(),cpf=kind==='case'||!v.caseId?field(b,'cpf','CPF do cliente',25):'',contact=kind==='case'||!v.caseId?field(b,'contact','Contato do cliente',100):''
  const d=new Date().toLocaleDateString('pt-BR',{timeZone:'America/Recife'})
  const buyerVars={'nome completo':person.name,'CPF':cpf,'telefone/e-mail':contact,'fundador ou representante autorizado':field(b,'representative','Representante da INSPECAR',150),'data da contratação':d,'data e local':'[assinatura eletrônica: data do certificado]','nome':person.name}
  // O campo data e local é preenchido pela data do contrato e a cidade-base, não por um certificado futuro.
  buyerVars['data e local']=d+', Jaboatão dos Guararapes - PE'
  const previousQuote=v&&!v.caseId?by(target,v.service):null
  const quote=previousQuote?JSON.parse(previousQuote.quote):{fee:VISIT_FEE,price:kind==='case'?amount(p.busca,'CarHunter'):v.caseId?0:amount(p[v.service],'vistoria'),mechanical:amount(p.completa,'vistoria mecânica'),travel:kind==='visit'?VISIT_FEE:0,credit:0,creditId:null}
  if(v&&!v.caseId&&!previousQuote&&b.credit){check(v.service==='completa','Consulta separada na cautelar');const cr=one("SELECT * FROM orders WHERE id=? AND user=? AND plate=? AND kind='placa' AND status='concluída' AND paid IS NOT NULL",b.credit,person.id,v.plate);check(cr&&!one('SELECT 1 FROM agreements WHERE credit=? AND visit<>?',cr.id,target),'Consulta não disponível');quote.credit=cr.value;quote.creditId=cr.id}
  if(v&&!v.caseId){check(quote.price>8000+quote.credit,'Valor incompatível com sinal e consulta');const previous=one('SELECT * FROM agreements WHERE visit=?',target);if(previous)check(previous.price===quote.price&&previous.deposit===8000&&previous.travel===quote.travel&&previous.credit===quote.creditId,'Valores diferentes da reserva anterior. Confira a cobrança existente.')}
  const create=(k,vars,q)=>{
   check(!by(target,k),'Contrato já gerado para este registro')
   const id=uid(),version=1,body=approvedTemplate(k,{...vars,'número do contrato':id,'código':id},q)
   run('INSERT INTO contracts_v3(id,target,kind,buyer,seller_email,version,created,quote) VALUES(?,?,?,?,?,?,?,?)',id,target,k,person.id,null,version,now(),JSON.stringify(q))
   storeFile(id,'original',signaturePdf(labels[k],body,k==='vendedor'?['seller']:['buyer','company'],id),me.id)
   event(id,me.id,'gerado','Modelo aprovado · 23/12/2026')
   return id
  }
  return atomic(()=>{
   if(kind==='case')return {buyer:create('busca',{...buyerVars,'modelos, versões, anos, faixa de preço, quilometragem e demais preferências acordadas':c.wish+' | Orçamento: '+br(c.budget)},quote)}
   const contact=whatsapp(b.sellerPhone)
   check(/^\d{10,11}$/.test(contact)&&contact===whatsapp(b.sellerPhoneConfirm),'Confira o WhatsApp do vendedor nos dois campos.')
   const declaration='conforme identificação na assinatura do vendedor'
   const vehicle=field(b,'vehicle','Marca, modelo, versão e ano',150),km=field(b,'km','Quilometragem informada pelo vendedor',80),place=field(b,'place','Local do atendimento',220)
   const sellerVars={'marca, modelo, versão, ano':vehicle,'placa':v.plate,'km':km,'nome ou razão social':declaration,'identificação':declaration,'nome e CPF':declaration,'nome':person.name,'local, data e hora':place+' · '+v.day,'cautelar, mecânica completa ou CarHunter':v.caseId?'CarHunter':labels[v.service],'data e local':d+', Jaboatão dos Guararapes - PE','nome e identificação':declaration}
   const existingBuyer=!v.caseId?by(target,v.service):null
   if(existingBuyer)check(JSON.stringify(quote)===existingBuyer.quote,'Valores diferentes do contrato do comprador existente.')
   const existingSeller=by(target,'vendedor')
   const buyer=v.caseId?null:existingBuyer?.id||create(v.service,{...buyerVars,'marca, modelo, versão e ano':vehicle,'placa':v.plate,'km':km,'nome e contato':'WhatsApp '+contact,'endereço e data':place+' · '+v.day},quote)
   const seller=existingSeller?.id||create('vendedor',sellerVars,{...quote,vehicle,contact})
   if(v.caseId&&doc(by(v.caseId,'busca')?.id||'','buyer'))queueSeller(target,me.id)
   return {buyer,seller}
  })
 }
 async function upload(q){
  const arr=[];let size=0;for await(const c of q){size+=c.length;check(size<=10*1024*1024,'PDF de até 10 MB');arr.push(c)}
  const b=Buffer.concat(arr);check(b.subarray(0,5).toString()==='%PDF-'&&b.subarray(-2048).includes(Buffer.from('%%EOF')),'Envie o PDF original');return b
 }
 function download(r,b,name){r.writeHead(200,{'Content-Type':'application/pdf','Content-Disposition':'attachment; filename="'+name+'.pdf"','Content-Length':b.length,'Cache-Control':'no-store','Content-Security-Policy':"default-src 'none'; sandbox"});r.end(b)}
 const digital=digitalFlow({db,run,one,all,check,txt,read,prices,ownerEmail,vault,charge,mp,catalog,live,plate,limit,prepare,sha,token,now,uid,atomic,record,by,event,doc,role,next,summary,amount,storeFile,approvedTemplate,signaturePdf,labels,br,LIMIT,queueSeller,closeDispatch,templates})
 async function handle({q,r,url,path,post,me,owner,google,send}){
  const auth=()=>check(me&&me.role!=='inspector','Entre na sua conta',401),admin=()=>check(owner,'Página não encontrada',404)
  if(path.startsWith('/api/contracts/digital/')){auth();return digital.handle({path,q,me,owner,post,send})}
  if(path==='/api/contracts/mine'&&!post){auth();return send(owner?ownerRows():mine(me))}
  if(path==='/api/contracts/admin'&&!post){admin();return send(ownerRows())}
  if(path==='/api/contracts/document'){
   const id=url.searchParams.get('id'),stage=url.searchParams.get('stage'),c=record(id)
   // Acesso de leitura limitado ao contrato da vistoria atribuída.
   const visit=url.searchParams.get('visit')
   if(!post&&me?.role==='inspector'&&visit&&['original','buyer','company'].includes(stage)){
    const v=one('SELECT v.* FROM visits v JOIN inspection_jobs j ON v.id=j.visit WHERE v.id=? AND j.assignee=?',visit,me.email)
    check(v&&digital.target(visit)&&c&&contractForVisit(v)?.id===id&&!one("SELECT 1 FROM structured_reports WHERE visit=? AND status='deleted'",visit),'Documento indisponível',404)
    const f=doc(id,stage);check(f,'Documento indisponível',404)
    return download(r,vault.fileRead(f.storage),'inspecar-'+c.kind+'-'+stage)
   }
   auth();const who=c&&role(c,me,owner)
   check(who,'Documento indisponível',404)
   if(!post){check(stage!=='validation'||owner,'Documento indisponível',404);const f=doc(id,stage);check(f,'Documento indisponível',404);return download(r,vault.fileRead(f.storage),'inspecar-'+c.kind+'-'+stage)}
   check(!digital.has(id),'Assine diretamente na plataforma.',409)
   check(!c.verified&&((stage==='validation'&&owner&&next(c)===null)||next(c)===who&&stage===who),'Etapa indisponível',409)
   if(who==='seller')check(google,'Entre com Google para assinar',403)
   const bytes=await upload(q)
   if(stage!=='validation')check(bytes.includes(Buffer.from('/ByteRange'))&&bytes.includes(Buffer.from('/Contents')),'Envie o PDF com assinatura digital, sem imprimir ou converter')
   return atomic(()=>{const fresh=record(id);check(fresh&&!fresh.verified&&!doc(id,stage)&&((stage==='validation'&&owner&&next(fresh)===null)||next(fresh)===who),'Etapa alterada',409)
    if(stage!=='validation'){const prev=doc(id,stage==='company'?'buyer':'original');check(prev&&sha(bytes)!==prev.sha,'O PDF enviado é igual ao anterior')}
    const hash=storeFile(id,stage,bytes,me.id);event(id,me.id,'arquivo recebido',stage+' '+hash)
    if(stage==='seller')closeDispatch(id)
    if(stage==='buyer'&&c.kind!=='busca'&&by(c.target,'vendedor'))queueSeller(c.target,me.id)
    return send({ok:true})})
  }
  check(post,'Página não encontrada',404)
  const b=await read(q);auth()
  if(path==='/api/contracts/claim')return send(claim(b.token,b.role,me,google))
  admin()
  if(path==='/api/contracts/generate')return send(generate(b,me))
  const id=field(b,'id','contrato',80),c=record(id);check(c,'Contrato indisponível',404)
  if(path==='/api/contracts/invite'){
   if(c.kind==='vendedor'){
    limit('seller-invite:'+c.target,5,60000)
    return send({...atomic(()=>queueSeller(c.target,me.id,true)),role:'seller',expires:now()+LIMIT})
   }
   const r='buyer',email=one('SELECT email FROM users WHERE id=?',c.buyer).email,raw=token()
   atomic(()=>{run('UPDATE contract_invites_v3 SET revoked=1 WHERE contract=? AND role=?',id,r);run('INSERT INTO contract_invites_v3(hash,contract,role,email,until) VALUES(?,?,?,?,?)',sha(raw),id,r,email,now()+LIMIT);event(id,me.id,'convite emitido',r)})
   return send({url:'/assinar#'+raw,role:r,expires:now()+LIMIT})
  }
  check(!digital.has(id),'Documento digital protegido contra substituição.',409)
  if(path==='/api/contracts/verify'){
   check(!c.verified&&next(c)===null&&doc(id,'validation'),'Documentos pendentes ou já conferidos')
   check(b.signers===true&&b.integrity===true&&b.authority===true,'Confirme a validação das identidades, integridade e poderes de representação')
   const proof=field(b,'proof','Referência do relatório de validação e signatários',500)
   atomic(()=>{run('UPDATE contracts_v3 SET verified=?,verified_by=?,proof=? WHERE id=?',now(),me.id,proof,id);event(id,me.id,'verificação manual no ITI',files(id).map(f=>f.stage+':'+f.sha).join(' | '))})
   return send({ok:true})
  }
  if(path==='/api/contracts/revoke'){
   check(!c.verified&&!one('SELECT 1 FROM structured_reports WHERE visit=?',c.target)&&!(c.kind==='busca'&&one('SELECT 1 FROM visits v JOIN structured_reports r ON r.visit=v.id WHERE v.caseId=?',c.target)),'Não é possível revogar após validação ou início')
   atomic(()=>{run('UPDATE contracts_v3 SET active=0 WHERE id=?',id);run('UPDATE contract_invites_v3 SET revoked=1 WHERE contract=?',id);closeDispatch(id);event(id,me.id,'revogado',field(b,'reason','motivo',500))});return send({ok:true})
  }
  check(false,'Página não encontrada',404)
 }
 return {summary,files,resend,staffDelivery:id=>delivery(by(id,'vendedor')),digitalTarget:digital.target,targets:digital.targets,extras:digital.extras,handle,claim,googleInvitation,ownerRows,mine,visitState,contractForVisit,by}
}
