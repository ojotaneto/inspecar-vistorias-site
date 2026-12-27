// A projeção é somente leitura. As permissões de início, pagamento e entrega
// continuam sendo verificadas pelas rotas que executam cada operação.
export function visitPanel({one,all,check,contracts,laudos,eligible,ownerEmail},id,me,owner){
 const internal=one('SELECT * FROM internal_visits WHERE visit=?',id)
 if(internal){
  check(owner,'Vistoria indisponível nesta conta.',404)
  const v=one('SELECT * FROM visits WHERE id=?',id),r=laudos.report(id)
  const order=one("SELECT o.value,o.paid,r.method FROM orders o LEFT JOIN receipts r ON r.order_id=o.id WHERE o.ref=? AND o.kind='avulsa'",id)
  return {id,owner,internal:true,plate:v.plate,service:v.service,day:v.day,vehicle:internal.vehicle,notes:v.notes,
   customer:JSON.parse(internal.customer),order,assignee:'Neto',progress:{ready:true,started:r?.created,finished:r?.finished,deleted:r?.status==='deleted'},
   report:r?{...r,checklist:JSON.parse(r.checklist),answers:JSON.parse(r.answers),editable:r.status==='open',canSee:true}:null}
 }
 const intake=one('SELECT id,offer,expires,done,email FROM intake WHERE id=?',id)
 const unavailable='Vistoria indisponível nesta conta.'
 check(intake,unavailable,404)
 const offer=JSON.parse(intake.offer)
 check(offer.kind!=='busca',unavailable,404)
 if(!intake.done){
  check(owner&&intake.expires>Date.now(),unavailable,404)
  const raw=one('SELECT token FROM pending_visit_links WHERE id=?',id)?.token
  return {id,owner,pending:true,purpose:offer.purpose,day:offer.day,service:offer.kind,caseVisit:!!offer.caseId,
   email:intake.email,url:raw?'/assinar#novo='+raw:null,expires:intake.expires,price:offer.price,travel:offer.travel}
 }
 const v=one('SELECT * FROM visits WHERE id=?',id),j=laudos.job(id),r=laudos.report(id)
 const inspector=me.role==='inspector'&&j?.assignee===me.email&&r?.status!=='deleted'
 const buyer=me.role==='client'&&v?.user===me.id
 check(v&&(owner||inspector||buyer),unavailable,404)
 const a=contracts.contractForVisit(v),s=contracts.by(id,'vendedor')
 check(a&&a.buyer===v.user&&(offer.purpose?JSON.parse(a.quote).purpose===offer.purpose:s&&s.buyer===v.user),unavailable,404)
 const meta=c=>JSON.parse(one('SELECT meta FROM digital_docs WHERE id=?',c.id)?.meta||'{}')
 const customer=meta(a),car=meta(s||a),client=one('SELECT name,email FROM users WHERE id=?',v.user)
 const signed=(c,stage)=>one('SELECT created FROM contract_files_v3 WHERE contract=? AND stage=?',c.id,stage)?.created||null
 const seller=offer.purpose?{}:JSON.parse(one("SELECT info FROM digital_evidence WHERE contract=? AND stage='seller'",s.id)?.info||'{}')
 const q=JSON.parse(a.quote),caseVisit=!!v.caseId,travel=JSON.parse((s||a).quote).travel||0
 const price=caseVisit?0:q.price,deposit=caseVisit?0:8000,credit=caseVisit?0:q.credit||0
 const initial=deposit+travel,balance=price-deposit-credit
 const payment=(kind,value,ref=id)=>one('SELECT paid FROM orders WHERE ref=? AND user=? AND kind=? AND value=? AND paid IS NOT NULL ORDER BY paid LIMIT 1',ref,v.user,kind,value)?.paid||null
 const first=caseVisit?payment('deslocamento',travel):payment('sinal',initial)
 const final=caseVisit?payment('busca',q.price,v.caseId):payment('saldo',balance)
 const released=v.status==='Liberada'&&eligible(v),ready=laudos.ready(id)
 const actor=j?.assignee||ownerEmail
 const assignee=actor===ownerEmail?'Neto':one('SELECT name FROM inspector_roles WHERE email=?',actor)?.name||'Equipe INSPECAR'
 const result={id,purpose:offer.purpose,owner,inspector,buyer,caseVisit,plate:v.plate,service:v.service,day:v.day,assignee,
  vehicle:car.vehicle||v.notes?.split(' · ')[0]||v.plate,fuel:car.fuel,place:car.place||v.notes?.split(' · ')[2]||'',
  customer:{name:customer.name||client.name,phone:customer.contact,...(!inspector?{cpf:customer.cpf,email:client.email}:{})},
  seller:offer.purpose?null:{phone:car.contact,...(!buyer?{name:seller.name,km:seller.km}:{}),...(owner?{document:seller.document}:{})},
  progress:{created:offer.created||a.created,client:signed(a,'buyer'),company:signed(a,'company'),seller:s?.verified&&signed(s,'seller'),
   first:first||(!initial&&!!final),final,ready,started:r?.created,finished:r?.status==='finished'?r.finished:null,
   deleted:r?.status==='deleted',released,canRelease:owner&&v.status==='Realizada'&&eligible(v)},
  contractId:a.id,contractFiles:contracts.files(a.id).filter(x=>owner||x.stage!=='validation').map(x=>x.stage),
  video:released?r?.video:'',file:released?v.report:null}
 if(!inspector){
  const receipts=all('SELECT r.kind,r.method,r.confirmed,o.value FROM receipts r JOIN orders o ON o.id=r.order_id WHERE r.ref=? AND o.user=? ORDER BY r.confirmed',id,v.user)
  result.money={price,deposit,credit,travel,initial,balance,receipts}
  const c=contracts.summary(a,me,owner)
  result.agreement={plugs:c.plugs,body:c.body,hash:c.hash,consent:c.consent,next:c.next,sign:c.next===c.role,dues:c.dues.filter(x=>x.ref===id)}
 }
 if(!buyer){
  if(s)result.delivery=contracts.staffDelivery(id)
  if(owner){
   result.staff=all('SELECT name,email FROM inspector_roles WHERE active=1 ORDER BY name')
   result.assignment=j?.assignee||''
   if(s)result.sellerId=s.id
   if(s)result.sellerFiles=contracts.files(s.id).map(x=>x.stage)
  }
  if(r)result.report={...r,checklist:JSON.parse(r.checklist),answers:JSON.parse(r.answers),
   editable:r.status==='open'&&(owner||r.author===me.email),canSee:owner||r.author===me.email}
 }
 return result
}
