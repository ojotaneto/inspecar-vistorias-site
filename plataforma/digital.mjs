export const VISIT_FEE=10000
const feeLabel='Custos operacionais + deslocamento'
export function whatsapp(value){
 const n=String(value??'').replace(/[ ().+-]/g,'')
 return /^55\d{10,11}$/.test(n)?n.slice(2):n
}
const fuels=['Flex','Gasolina','Diesel','Híbrido flex','Híbrido gasolina','Híbrido diesel','Elétrico']
const consent='Li o documento e concordo com os termos. Assino eletronicamente pela minha conta Google e aceito o registro dos dados de identificação, data, hora, IP, navegador e resumo digital do documento como evidências.'
const digits=x=>String(x??'').replace(/[. /()-]/g,'')
export function cpf(x){
 const s=digits(x)
 if(!/^\d{11}$/.test(s)||/^(\d)\1+$/.test(s))return false
 for(let n=9;n<=10;n++){
  const sum=[...s.slice(0,n)].reduce((a,c,i)=>a+Number(c)*(n+1-i),0)
  if((sum*10%11)%10!==Number(s[n]))return false
 }
 return true
}
function scope(fuel){
 if(fuel==='Elétrico')return 'Veículo elétrico. Endoscopia do motor a combustão não se aplica.'
 if(/diesel/i.test(fuel))return 'Diesel. Endoscopia apenas pela abertura da tampa de óleo do motor, sem acesso à câmara de combustão.'
 return 'Endoscopia da câmara de combustão incluída quando autorizada e tecnicamente segura. Se houver risco na retirada das velas, registraremos o impedimento.'
}
export function digitalFlow({db,run,one,all,check,txt,read,prices,ownerEmail,vault,charge,mp,catalog,plate,limit,prepare,sha,token,now,uid,atomic,record,by,event,doc,role,next,summary,amount,storeFile,approvedTemplate,signaturePdf,labels,br,LIMIT,queueSeller,closeDispatch}){
 db.exec(`
 CREATE TABLE IF NOT EXISTS intake(id TEXT PRIMARY KEY,hash TEXT UNIQUE,email TEXT,expires INTEGER,offer TEXT,done INTEGER DEFAULT 0);
 CREATE TABLE IF NOT EXISTS pending_visit_links(id TEXT PRIMARY KEY REFERENCES intake(id),token TEXT NOT NULL);
 CREATE TABLE IF NOT EXISTS digital_docs(id TEXT PRIMARY KEY REFERENCES contracts_v3(id),body TEXT,meta TEXT);
 CREATE TABLE IF NOT EXISTS digital_evidence(contract TEXT REFERENCES digital_docs(id),stage TEXT,info TEXT,PRIMARY KEY(contract,stage));`)
 const get=id=>one('SELECT * FROM digital_docs WHERE id=?',id)
 const has=id=>!!id&&!!get(id)
 const target=id=>typeof id==='string'&&!!one('SELECT 1 FROM intake WHERE id=?',id)
 const targets=()=>all('SELECT id FROM intake WHERE done=1').map(x=>x.id)
 const paid=(ref,kind,user,value)=>!!one('SELECT 1 FROM orders WHERE ref=? AND kind=? AND user=? AND value=? AND paid IS NOT NULL',ref,kind,user,value)
 const mainOK=c=>c?.verified&&paid(c.target,'busca',c.buyer,JSON.parse(c.quote).price)
 const own=c=>!!(has(c?.id)&&JSON.parse(c.quote).purpose)
 function ready(v,a,s){
  if(!has(a?.id))return true
  if(!own(a)&&!has(s?.id))return false
  const travel=JSON.parse((own(a)?a:s).quote).travel
  return v.caseId?mainOK(a)&&(!travel||paid(v.id,'deslocamento',v.user,travel)):paid(v.id,'sinal',v.user,8000+travel)
 }
 function extras(v){
  if(v.service!=='completa')return []
  const s=by(v.id,'vendedor')||by(v.id,v.service),d=s&&get(s.id)
  if(!d)return []
  const {fuel}=JSON.parse(d.meta)
  if(fuel==='Elétrico')return []
  const auth=JSON.parse(one("SELECT info FROM digital_evidence WHERE contract=? AND stage=?",s.id,own(s)?'buyer':'seller')?.info||'{}')
  if(auth.plugs==='Não autorizada')return ['Endoscopia | Câmara de combustão sem autorização para remover velas. Registrar impedimento']
  return [/diesel/i.test(fuel)?'Endoscopia | Apenas pela tampa de óleo do motor. Não acessar a câmara de combustão':'Endoscopia | Câmara de combustão se autorizada e segura. Registrar impedimento se houver risco']
 }
 function dues(c){
  if(c.kind==='vendedor'||!c.verified)return []
  const q=JSON.parse(c.quote),id=c.target,u=c.buyer
  const bill=(ref,kind,label,value)=>({ref,kind,label,value,previous:!!one("SELECT 1 FROM orders WHERE ref=? AND user=? AND kind=? AND paid IS NULL AND status!='expirada'",ref,u,kind)})
  if(c.kind==='busca'){
   if(!mainOK(c))return [bill(id,'busca','CarHunter integral',q.price)]
   return all('SELECT id,plate FROM visits WHERE caseId=? AND user=?',id,u).flatMap(v=>{
    const s=by(v.id,'vendedor'),value=s&&JSON.parse(s.quote).travel
    return value&&!paid(v.id,'deslocamento',u,value)?[bill(v.id,'deslocamento',(JSON.parse(s.quote).fee?feeLabel:'Deslocamento')+' · '+v.plate,value)]:[]
   })
  }
  if(!paid(id,'sinal',u,8000+q.travel))return [bill(id,'sinal','Sinal de R$ 80,00 · '+(q.fee?feeLabel:'Deslocamento')+' '+br(q.travel),8000+q.travel)]
  const value=q.price-8000-q.credit
  return one("SELECT 1 FROM visits v JOIN structured_reports r ON r.visit=v.id WHERE v.id=? AND v.status='Realizada' AND r.status='finished' AND r.finished IS NOT NULL",id)&&!paid(id,'saldo',u,value)?[bill(id,'saldo','Saldo da vistoria',value)]:[]
 }
 function sellerStatus(c){
  if(c.kind==='vendedor'||!doc(c.id,'buyer'))return []
  const visits=c.kind==='busca'
   ?all('SELECT id,plate FROM visits WHERE caseId=? AND user=? ORDER BY day DESC',c.target,c.buyer)
   :all('SELECT id,plate FROM visits WHERE id=? AND user=?',c.target,c.buyer)
  return visits.flatMap(v=>{
   const s=by(v.id,'vendedor')
   if(!s||s.buyer!==c.buyer||!has(s.id))return []
   return [{visit:v.id,plate:v.plate,signed:!!s.verified&&!!doc(s.id,'seller')}]
  })
 }
 function details(c,me,owner){
  const d=get(c.id)
  if(!d)return {}
  const who=role(c,me,owner)
  if(!who)return {}
  const m=JSON.parse(d.meta)
  const plugs=(who==='seller'||who==='buyer'&&own(c))&&/flex|gasolina/i.test(m.fuel)&&one("SELECT id FROM visits WHERE id=? AND service='completa'",c.target)
  const {price,credit,travel,fee}=JSON.parse(c.quote)
  const breakdown=who==='buyer'&&fee?{price,credit,travel,fee}:undefined
  return {digital:true,purpose:JSON.parse(c.quote).purpose,sellers:who==='buyer'?sellerStatus(c):undefined,breakdown,plugs:!!plugs,body:d.body,hash:doc(c.id,'original').sha,consent,customer:who==='buyer'?m.name:undefined,
   dues:who==='buyer'||owner?dues(c):[],...(owner?{contact:m.contact,km:JSON.parse(one("SELECT info FROM digital_evidence WHERE contract=? AND stage='seller'",c.id)?.info||'{}').km}:{})}
 }
 function activeCase(id){
  const c=by(txt(id),'busca')
  check(c&&has(c.id)&&mainOK(c)&&one("SELECT 1 FROM cases WHERE id=? AND step NOT IN ('Entregue','Cancelada')",id),'Selecione um CarHunter digital ativo, assinado e pago.')
  return c
 }
 const clean=(str,n=150)=>{const s=txt(str,n);check(!/[\x00-\x1f\[\]]/.test(s),'Remova quebras de linha ou colchetes.');return s}
 function create(b){
  const kind=b.kind,p=prices()
  check(['busca','visita','cautelar','completa','express'].includes(kind),'Serviço inválido')
  const parent=kind==='visita'?activeCase(b.caseId):null
  const email=parent?one('SELECT email FROM users WHERE id=?',parent.buyer).email:null
  const day=kind==='busca'?'':clean(b.day,10)
  if(day)check(/^\d{4}-\d\d-\d\d$/.test(day)&&Number.isFinite(Date.parse(day))&&new Date(day).toISOString().startsWith(day),'Data inválida')
  const price=parent?0:amount(p[kind],'serviço')
  check(parent||price>(kind==='busca'?0:8000),'Confira o preço no painel')
  const purpose=b.purpose||''
  check(b.mode===undefined||(b.mode==='own'&&purpose)||(b.mode==='third'&&!purpose),'Confira a modalidade e a finalidade.')
  check(!purpose||(['express','cautelar','completa'].includes(kind)&&['Pós-compra','Preparação para venda','Avaliação do estado de conservação','Verificação após reparos','Outros'].includes(purpose)),'Finalidade inválida')
  const offer={purpose,created:now(),kind,price,mechanical:p.completa,caseId:parent?.target||'',day,fee:VISIT_FEE,travel:kind==='busca'?0:VISIT_FEE}
  // A retry after a lost response must recover the same pending invitation.
  const raw=b.inviteToken??token()
  check(typeof raw==='string'&&/^[A-Za-z0-9_-]{43}$/.test(raw),'Identificador de convite inválido')
  const existing=one('SELECT * FROM intake WHERE hash=?',sha(raw))
  if(existing){
   const saved=JSON.parse(existing.offer)
   check(!existing.done&&existing.expires>now()&&!saved.account&&(saved.purpose||'')===purpose&&saved.kind===kind&&saved.day===day&&saved.caseId===offer.caseId,'Este link já foi utilizado, expirou ou foi cancelado. Confira os atendimentos.',409)
   return {id:existing.id,url:'/assinar#novo='+raw,...saved}
  }
  const id=uid()
  atomic(()=>{
   run('INSERT INTO intake(id,hash,email,expires,offer) VALUES(?,?,?,?,?)',id,sha(raw),email,now()+LIMIT,JSON.stringify(offer))
   run('DELETE FROM pending_visit_links WHERE id IN (SELECT id FROM intake WHERE expires<=?)',now())
   if(kind!=='busca')run('INSERT INTO pending_visit_links VALUES(?,?)',id,raw)
  })
  return {id,url:'/assinar#novo='+raw,...offer}
 }
 const credit=(u,p)=>one("SELECT id,value FROM orders WHERE user=? AND plate=? AND kind='placa' AND status='concluída' AND paid IS NOT NULL AND NOT EXISTS(SELECT 1 FROM agreements WHERE credit=orders.id) ORDER BY paid DESC LIMIT 1",u,p)
 function generate(l,o,b,me){
  const t=l.id,k=o.kind,child=k==='visita',day=o.day.split('-').reverse().join('/')
  const date=new Date().toLocaleDateString('pt-BR',{timeZone:'America/Recife'}),local=date+', Jaboatão dos Guararapes - PE'
  const name=clean(b.name),phone=digits(b.phone),idn=digits(b.cpf)
  check(cpf(idn)&&/^\d{10,11}$/.test(phone)&&(!b.email||b.email===me.email),'Confira o CPF, o telefone com DDD e o e-mail Google.')
  const vars={'nome completo':name,'nome':name,CPF:idn,'telefone/e-mail':phone+' / '+me.email,'fundador ou representante autorizado':'Representante identificado no registro de assinatura','data da contratação':date,'data e local':local}
  const quote={service:k,purpose:o.purpose||'',fee:o.fee,price:o.price,mechanical:o.mechanical,travel:o.travel,credit:0,creditId:null}
  function issue(kind,fields,meta,extra=''){
   const id=uid(),body=approvedTemplate(kind,{...fields,'número do contrato':id,'código':id},quote)+extra+'\n\nAssinatura eletrônica na plataforma INSPECAR. '+consent
   run('INSERT INTO contracts_v3(id,target,kind,buyer,seller_email,version,created,quote) VALUES(?,?,?,?,?,2,?,?)',id,t,kind,me.id,null,now(),JSON.stringify(quote))
   run('INSERT INTO digital_docs VALUES(?,?,?)',id,body,JSON.stringify(meta))
   storeFile(id,'original',signaturePdf(labels[kind],body,[],id),me.id)
   event(id,me.id,'Gerado pelo link de contratação')
   return id
  }
  return atomic(()=>{
   check(run('UPDATE intake SET done=1 WHERE id=? AND done=0',t).changes,'Link já utilizado',409)
   run('DELETE FROM pending_visit_links WHERE id=?',t)
   const customer={name,cpf:idn,contact:phone}
   if(k==='busca'){
    const wish=clean(b.wish,800),budget=amount(b.budget,'orçamento')
    check(budget>0,'Informe o orçamento')
    run('INSERT INTO cases VALUES(?,?,?,?,?,?,?)',t,me.id,wish,budget,'Em busca','Aguardando assinatura e pagamento',now())
    return {id:issue(k,{...vars,'modelos, versões, anos, faixa de preço, quilometragem e demais preferências acordadas':wish+' | Orçamento '+br(budget)},customer)}
   }
   const parent=child?activeCase(o.caseId):null
   if(parent)check(parent.buyer===me.id,'Conta diferente da busca',403)
   const p=plate(b.plate),vehicle=clean(b.vehicle),place=clean(b.place,220),fuel=b.fuel
   check(fuels.includes(fuel),'Informe o combustível')
   const contact=o.purpose?'':whatsapp(b.sellerPhone)
   if(!o.purpose){
   check(contact&&contact===whatsapp(b.sellerPhoneConfirm),'Os números de WhatsApp do vendedor não coincidem. Digite o mesmo número com DDD nos dois campos.')
   check(/^\d{10,11}$/.test(contact),'Confira o WhatsApp do vendedor com DDD.')
   }
   const link=!o.purpose&&!child&&b.link?clean(b.link,1500):''
   if(link)check(/^https?:\/\/[^\s]+$/i.test(link)&&!link.slice(8).includes('://')&&URL.canParse(link),'Informe um único link de anúncio.')
   const service=child?'completa':k,km='conforme autorização do vendedor',info='\n\nMotorização — '+fuel+'. '+(service==='completa'?scope(fuel):'')
   if(k==='completa'){
    const cr=credit(me.id,p)
    if(cr){quote.credit=cr.value;quote.creditId=cr.id}
    check(o.price>8000+quote.credit,'Crédito incompatível com o preço do serviço.')
    check(cr||!one("SELECT 1 FROM orders WHERE user=? AND plate=? AND kind='placa' AND status IN ('gerando','pendente','verificar','consultando','revisão')",me.id,p),'Há uma consulta pendente. Confira o pagamento ou aguarde a expiração para evitar cobrança em duplicidade.',409)
   }
   run("INSERT INTO visits VALUES(?,?,?,?,?,?,'Agendada',?,NULL)",t,me.id,p,service,o.day,[vehicle,fuel,place,contact,link].filter(Boolean).join(' · '),o.caseId)
   prepare(t)
   const id=parent?.id||issue(k,{...vars,'marca, modelo, versão e ano':vehicle,placa:p,km,'nome e contato':'WhatsApp '+contact,'endereço e data':place+' · '+day},o.purpose?{...customer,vehicle,fuel,place}:customer,info)
   if(!child)run('INSERT INTO agreements VALUES(?,?,?,?,?,?,?)',t,quote.creditId,o.price,8000,o.travel,id,now())
   const declaration='conforme declaração eletrônica do vendedor'
   if(!o.purpose)issue('vendedor',{'marca, modelo, versão, ano':vehicle,placa:p,km,'nome ou razão social':declaration,'identificação':declaration,'nome e CPF':declaration,nome:name,'local, data e hora':place+' · '+day,'cautelar, mecânica completa ou CarHunter':child?'CarHunter':labels[k],'data e local':local,'nome e identificação':declaration},{fuel,contact,vehicle,place},info)
   if(child)queueSeller(t,me.id)
   return {id,visit:t}
  })
 }
 function sign(c,b,me,owner,q){
  const who=role(c,me,owner),d=get(c.id),m=JSON.parse(d.meta)
  check(who&&next(c)===who,'Assinatura indisponível',409)
  const name=clean(b.name),idn=digits(b.cpf),original=doc(c.id,'original')
  check(cpf(idn)&&(who!=='buyer'||m.cpf===idn&&m.name===name),'Confira nome e CPF do signatário.')
  check(b.accept===true&&b.hash===original.sha&&sha(vault.fileRead(original.storage))===b.hash,'Confira o documento e aceite os termos.',409)
  const seller={}
  if(who==='buyer'&&own(c)&&c.kind==='completa'&&/flex|gasolina/i.test(m.fuel))seller.plugs=b.plugs==='on'?'Autorizada se tecnicamente segura':'Não autorizada'
  if(who==='seller'){
   seller.whatsapp=m.contact
   seller.km=clean(b.km,8);seller.document=digits(b.document)
   if(/flex|gasolina/i.test(m.fuel)&&one("SELECT id FROM visits WHERE id=? AND service='completa'",c.target))seller.plugs=b.plugs==='on'?'Autorizada se tecnicamente segura':'Não autorizada'
   check(/^\d+$/.test(seller.km)&&(cpf(seller.document)||/^\d{14}$/.test(seller.document)),'Confira a quilometragem e o CPF/CNPJ do vendedor.')
  }
  const prev=doc(c.id,who==='company'?'buyer':'original')
  check(sha(vault.fileRead(prev.storage))===prev.sha,'Divergência na assinatura anterior',409)
  const info={contract:c.id,stage:who,name,cpf:idn,...seller,email:me.email,user:me.id,google:one('SELECT sub FROM google_accounts WHERE user=?',me.id).sub,at:new Date().toISOString(),ip:String(process.env.PUBLIC_ORIGIN?q.headers['x-real-ip']||q.socket.remoteAddress:q.socket.remoteAddress).slice(0,64),agent:String(q.headers['user-agent']||'').slice(0,500),original:b.hash,previous:prev.sha,consent}
  atomic(()=>{
   run('INSERT INTO digital_evidence VALUES(?,?,?)',c.id,who,JSON.stringify(info))
   const list=all('SELECT info FROM digital_evidence WHERE contract=? ORDER BY rowid',c.id).map(x=>JSON.parse(x.info))
   const proof=list.map(x=>[({company:'INSPECAR',seller:'Vendedor',buyer:'Cliente'})[x.stage]+' · '+x.name+' · CPF '+x.cpf,x.email+' · '+x.at,x.km?'Vendedor '+x.document+' · '+x.km+' km':'',x.plugs?'Remoção de velas para endoscopia · '+x.plugs:'','SHA-256 do registro '+sha(JSON.stringify(x))].filter(Boolean).join('\n')).join('\n\n')
   const hash=storeFile(c.id,who,signaturePdf(labels[c.kind],d.body+'\n\nAssinaturas eletrônicas\nOriginal SHA-256 '+b.hash+'\n'+proof,[],c.id),me.id)
   event(c.id,me.id,'Assinatura eletrônica '+who,hash)
   if(who==='seller')closeDispatch(c.id)
   if(who==='buyer'&&c.kind!=='busca'&&!own(c))queueSeller(c.target,me.id)
   if(who!=='buyer'){
    const report=storeFile(c.id,'validation',signaturePdf('Evidências de assinatura','PDF final SHA-256 '+hash+'\n'+list.map(x=>JSON.stringify(x,null,2)).join('\n'),[],c.id),me.id)
    run('UPDATE contracts_v3 SET verified=?,verified_by=?,proof=? WHERE id=?',now(),me.id,report,c.id)
   }
  })
 }
 async function handle({path,q,me,owner,post,send}){
  check(post,'Operação inválida',405)
  limit('digital'+me.id,90,60000)
  const b=await read(q),action=path.split('/').pop()
  if(['create','links','cancel'].includes(action)){
   check(owner,'Página não encontrada',404)
   if(action==='create')return send(create(b))
   if(action==='cancel')atomic(()=>{run('UPDATE intake SET expires=0 WHERE id=? AND done=0',txt(b.id));run('DELETE FROM pending_visit_links WHERE id=?',txt(b.id))})
   return send(all('SELECT id,email,offer,expires FROM intake WHERE expires>? AND done=0',now()).map(x=>({...x,...JSON.parse(x.offer)})))
  }
  if(['open','bind','generate','estimate'].includes(action)){
   const l=one('SELECT * FROM intake WHERE hash=? AND expires>?',sha(txt(b.token,60)),now())
   const unavailable='Link indisponível. Confira o prazo e a conta Google.'
   check(me.role==='client'&&l,unavailable,403)
   const o=JSON.parse(l.offer)
   // Older invites keep their required email. Only a new, unused offer can be claimed.
   if(l.email===null&&!l.done&&!o.caseId&&o.fee!==undefined){
    if(action==='open')return send({unbound:true,email:me.email,kind:o.kind})
    check(action==='bind'&&b.confirm===true&&b.account===me.id,unavailable,403)
    o.account=me.id
    const changed=run('UPDATE intake SET email=?,offer=? WHERE id=? AND email IS NULL AND done=0 AND expires>?',me.email,JSON.stringify(o),l.id,now())
    check(changed.changes===1,unavailable,409)
    return send({ok:true})
   }
   check(l.email===me.email&&(!o.account||o.account===me.id),unavailable,403)
   if(action==='bind')return send({ok:true})
   if(l.done){check(action==='open','Link já usado',409);return send({id:by(o.caseId||l.id,o.caseId?'busca':o.kind).id,visit:o.kind==='busca'?null:l.id})}
   if(action==='open')return send({...o,fuels,lookup:prices().placa})
   if(action==='estimate')return send({credit:o.kind==='completa'?credit(me.id,plate(b.plate))?.value||0:0})
   return send(generate(l,o,b,me))
  }
  const c=record(txt(b.id))
  check(c&&has(c.id)&&role(c,me,owner),'Contrato indisponível',404)
  if(action==='seller-invite')check(false,'A INSPECAR envia a autorização diretamente ao vendedor.',403)
  if(action==='seller-status'){
   check(role(c,me,owner)==='buyer','Acesso restrito',403)
   return send(sellerStatus(c))
  }
  if(action==='sign'){sign(c,b,me,owner,q);return send({ok:true})}
  check(false,'O pagamento é feito diretamente à INSPECAR. A confirmação é exclusiva do proprietário.',403)
 }
 return {details,handle,has,target,targets,ready,extras,own}
}
