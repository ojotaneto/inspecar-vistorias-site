;(()=>{
 const id=selected,root=$('content')
 let v,dirty=false,busy=false,previous='',polling=false
 const safe=esc
 const fmt=day=>day?.split('-').reverse().join('/')||'A definir'
 const when=time=>typeof time==='number'?new Date(time).toLocaleString('pt-BR',{timeZone:'America/Recife',dateStyle:'short',timeStyle:'short'}):''
 const row=(k,x,cl='')=>`<div class="row ${cl}"><span>${k}</span><b>${safe(x||'—')}</b></div>`
 const link=(href,title,cl='secondary')=>`<a class="btn ${cl}" href="${safe(href)}" target="_blank" rel="noopener noreferrer">${title}</a>`
 const act=(code,title,cl='')=>`<button class="${cl}" type="button" data-act="${code}">${title}</button>`
 const paths={
  client:'M16 8a4 4 0 1 1-8 0 4 4 0 0 1 8 0M4 21v-2a6 6 0 0 1 6-6h4a6 6 0 0 1 6 6v2',
  car:'M3 11l3-6h12l3 6v8H3zM3 11h18M6 15h2m8 0h2M5 19v2m14-2v2',
  seller:'M3 4h18v14H9l-6 4zM7 9h10M7 13h6',
  docs:'M5 3h10l4 4v14H5zM14 3v5h5M9 12h6M9 16h4',
  money:'M4 5h15v3M4 5a2 2 0 0 0 0 4h17v11H4a2 2 0 0 1-2-2V7a2 2 0 0 1 2-2M21 12h-6v5h6M17 14.5h.2',
  report:'M9 4H5v17h14V4h-4M9 2h6v5H9zM8 14l3 3 5-6'}
 const section=(key,title,body)=>`<details class="group" id="${key}"><summary><svg width="21" height="21" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="${paths[key]}"/></svg>${title}</summary><div class="inside">${body}</div></details>`
 function steps(){
  const p=v.progress||{},staff=!v.buyer&&!v.pending,docs=!!p.client&&!!p.company
  const seller=!!p.seller,paid=!!p.first,done=!!p.finished
  const pending=v.pending
  const items=[
   [true,'Link criado','',when(p.created),pending?share():''],
   [p.client,'Contrato assinado pelo cliente','Aguardando assinatura do cliente',when(p.client),!p.client&&v.buyer?act('docs','Ler e assinar contrato'):''],
   [p.seller,'Autorização assinada pelo vendedor','Aguardando assinatura do vendedor',seller?when(p.seller):p.client&&v.buyer?'A INSPECAR enviará o link ao vendedor. Não é preciso encaminhar nada.':'',p.client&&!seller&&staff?'<div id="seller-dispatch"></div>':''],
   [paid,'Pagamento inicial confirmado','Aguardando pagamento inicial',paid?when(p.first):v.money?money(v.money.initial)+(v.caseVisit?' · Custos operacionais e deslocamento':' · Confirmação do agendamento e taxa à parte'):'',!paid&&docs&&!v.inspector?act('money',v.owner?'Registrar recebimento':'Ver valores'):''],
   [p.ready,'Vistoria liberada','Liberação da vistoria',p.ready?'Requisitos atendidos':p.client&&!p.company?'Pendente a assinatura da INSPECAR.':'',p.ready&&!p.started&&staff?act('start','Iniciar vistoria'):''],
   [p.started,'Vistoria iniciada','Início da vistoria',when(p.started),p.started&&!done&&staff&&!p.deleted?act('report','Continuar checklist'):''],
   [done,'Vistoria finalizada','Finalização da vistoria',p.deleted?'Laudo excluído':p.started&&!done?'Vistoria em andamento':when(p.finished),done&&staff?act('report','Ver laudo','secondary'):''],
   ...(!v.caseVisit?[[p.final,'Saldo pago','Pagamento do saldo restante',p.final?when(p.final):v.money?money(v.money.balance):'',done&&!v.inspector&&!p.final?act('money',v.owner?'Registrar saldo':'Ver saldo'):'']]:[]),
   [p.released,'Laudo entregue','Entrega do laudo',p.released?'Disponível na conta do cliente.':done&&p.final?'Aguardando liberação pela INSPECAR.':'',p.canRelease?act('release','Liberar laudo ao cliente'):p.released&&v.buyer?act('report','Acessar laudo'):'']
  ]
  const count=items.filter((x,i)=>x[0]&&(!v.purpose||i!==2)).length,total=items.length-(v.purpose?1:0)
  const targets=['car','docs','seller','money','car','report','report',...(!v.caseVisit?['money']:[]),'report']
  const line=items.map(([ok,yes,no,info,action],i)=>{
   if(v.purpose&&i===2)return ''
   const active=!ok&&!p.deleted&&(i===1&&!pending||(i===2&&p.client)||(i===3&&docs)||i===5&&p.ready||i===6&&p.started||i===7&&done||i===items.length-1&&done&&p.final)
   return `<li class="step ${ok?'done':active?'active':''} ${ok&&items[i+(v.purpose&&i===1?2:1)]?'connected':''}"><i aria-hidden="true">${ok?'✓':i+1-(v.purpose&&i>2?1:0)}</i>${v.buyer?`<button type="button" class="jump" data-act="${targets[i]}" aria-controls="${targets[i]}">${ok?yes:no}<span aria-hidden="true"> ›</span></button>`:`<b>${ok?yes:no}</b>`}${info?`<small>${safe(info)}</small>`:''}${i===1&&p.client&&!p.company&&v.owner?act('docs','Assinar pela INSPECAR'):''}${action}</li>`
  }).join('')
  return `<section class="timeline"><div class="bar"><h2>${v.buyer?'Sua vistoria':'Andamento da vistoria'}</h2><b>${count} de ${total}</b></div><progress value="${count}" max="${total}" aria-label="Etapas concluídas"></progress><small>${p.released?'Serviço concluído':p.deleted?'Laudo excluído':pending?'Aguardando preenchimento pelo cliente':p.started&&!done?'Vistoria em andamento':p.ready&&!p.started?'Pronta para iniciar':!p.client?'Aguardando assinatura do cliente':!v.purpose&&!seller?'Aguardando assinatura do vendedor':!docs?'Aguardando assinatura da INSPECAR':!paid?'Aguardando pagamento inicial':!p.final?'Aguardando pagamento do saldo':'Aguardando entrega do laudo'}</small>${v.buyer?'<p class="tip">Toque em uma etapa para ver os detalhes. Atualização automática a cada 15 segundos.</p>':''}<ol>${line}</ol></section>`
 }
 function share(){
  if(!v.url)return '<p>Link anterior à atualização. Use o endereço enviado na conversa original.</p>'
  const url=location.origin+v.url
  return `<div class="actions">${link('https://wa.me/?text='+encodeURIComponent('Olá! Preencha seus dados para contratar a vistoria da INSPECAR. '+url),'Enviar ao cliente','')}${act('copy','Copiar link','secondary')}</div>`
 }
 const pdf=(contract,stage,title)=>link('/api/contracts/document?id='+contract+'&stage='+stage+'&visit='+id,title)
 function documents(){
  const p=v.progress,c=v.agreement
  const buttons=(key,xs)=>xs.map(x=>pdf(key,x,names[x]==='Relatório de validação'?'Evidências':names[x])).join('')
  return row('Cliente',when(p.client)||'Pendente')+row('INSPECAR',when(p.company)||'Pendente')+(v.purpose?'':row('Vendedor',when(p.seller)||'Pendente'))+
   `<div class="actions">${buttons(v.contractId,v.contractFiles)}</div>`+
   (v.owner&&!v.purpose?`<h3>Autorização do vendedor</h3><div class="actions">${buttons(v.sellerId,v.sellerFiles)}</div>`:'')+
   (c?`<h3>Contrato de prestação de serviços</h3><div class="document" tabindex="0">${safe(c.body)}</div>`:'')+
   (c?.sign?`<form id="sign-form">${field('name','Nome completo de quem assina','text',v.buyer?v.customer.name:'',v.buyer?'readonly':'')}${field('cpf','CPF de quem assina','text','','inputmode="numeric"')}${c.plugs?'<label class="sig-check"><input type="checkbox" name="plugs"><span>Autorizo a retirada das velas para endoscopia apenas se houver condições técnicas seguras.</span></label>':''}<label class="sig-check"><input name="accept"  type="checkbox" required><span>${safe(c.consent)}</span></label><a href="/politica-de-privacidade.html" target="_blank" rel="noopener">Política de Privacidade</a><button>Assinar eletronicamente</button></form>`:'')
 }
 const whatsapp=(title,text,style)=>link('https://wa.me/5581920085098?text='+encodeURIComponent(text),title,style)
 const help=()=>whatsapp('Está com dúvidas? Fale no WhatsApp','Olá, INSPECAR! Tenho uma dúvida sobre a vistoria '+id.slice(0,8)+'.','secondary visit-help')
 function buyerFinance(m,p){
  const booking=p.first?0:m.initial
  const remaining=p.final||v.caseVisit?0:m.balance
  const later=p.finished?0:remaining
  const now=booking+remaining-later
  const total=now+later
  const lines=[]
  const item=(label,amount,hint)=>'<div class="payment-item">'+row(label,money(amount))+'<p>'+hint+'</p></div>'
  if(now){
   lines.push('<div class="due-now"><h3>Valor total a pagar agora</h3><strong>'+money(now)+'</strong></div>')
   if(booking){
    if(!v.caseVisit)lines.push(item('Confirmação do agendamento',m.deposit,'Esse valor será descontado do valor final da vistoria.'))
    if(m.travel)lines.push(item('Custos operacionais + deslocamento',m.travel,'Taxa à parte, cobrada uma única vez por vistoria.'+(v.caseVisit?' A vistoria está incluída no CarHunter.':'')))
   }
   lines.push(paymentSelector(id,booking?(v.caseVisit?'deslocamento':'sinal'):'saldo',now))
  }else{
   lines.push('<div class="settled"><strong>'+(later?'Nada a pagar agora':'Pagamento concluído')+'</strong><p>'+(later?'O saldo só vence quando o avaliador finalizar a vistoria.':'Todos os pagamentos desta vistoria foram confirmados.')+'</p></div>')
  }
  if(later)lines.push(item('Pagar depois',later,'Saldo após a conclusão da vistoria, já com o desconto da confirmação do agendamento.'))
  if(m.credit)lines.push('<p class="muted">A consulta de '+money(m.credit)+' já foi descontada do saldo.</p>')
  for(const r of m.receipts){
   const label=r.kind==='sinal'?'Agendamento confirmado':r.kind==='saldo'?'Saldo recebido':'Taxa recebida'
   lines.push('<small class="payment-record">'+label+' · '+safe(r.method)+' · '+when(r.confirmed)+'</small>')
  }
  lines.push(row('Total em aberto',money(total),'strong'))
  return '<div class="buyer-finance">'+lines.join('')+'</div>'
 }
 function finance(){
  const m=v.money,p=v.progress
  if(!m)return row('Pagamento inicial',p.first?'Confirmado':'Pendente')+row(v.caseVisit?'Pacote CarHunter':'Saldo',p.final?'Confirmado':'Pendente')
  if(v.buyer)return buyerFinance(m,p)
  const paid=(p.first?m.initial:0)+(p.final?m.balance:0)
  const totals=(v.caseVisit?row('Vistoria','Incluída no CarHunter'):row('Valor da vistoria',money(m.price)))+
   row('Custos operacionais + deslocamento',money(m.travel))+
   (m.credit?row('Consulta já paga e abatida','− '+money(m.credit)):'')+
   (v.caseVisit?'':row('Sinal descontado do serviço',money(m.deposit)))+
   row('Pagamento inicial',money(m.initial))+(!v.caseVisit?row('Saldo após o sinal',money(m.balance)):'')+
   row('Total pago nesta contratação',money(paid),'paid')+row('Total em aberto',money(m.initial+m.balance-paid),'strong')
  const receipts=m.receipts.map(x=>row(x.method+' · '+when(x.confirmed),money(x.value),'paid')).join('')
  const bills=v.agreement.dues.map(d=>receiptUI(d,v.owner)).join('')
  return totals+'<p class="muted">'+(v.caseVisit?'A taxa é paga à parte por vistoria.':'O sinal já faz parte da vistoria. A taxa é cobrada à parte, uma única vez na reserva.')+'</p>'+receipts+bills
 }
 function options(items,current){
  return ['Selecione',...items].map((x,i)=>`<option value="${i?safe(x):''}" ${x===current?'selected':''}>${safe(x)}</option>`).join('')
 }
 function report(){
  const p=v.progress,r=v.report
  if(v.buyer)return v.file?`<div class="actions">${link('/file/'+v.file,'Baixar laudo em PDF','')}${v.video?link(v.video,'Assistir à vistoria'):''}</div>`:'<p>O laudo será liberado após o avaliador finalizar a vistoria, a confirmação do pagamento integral e a liberação pela INSPECAR.</p>'
  if(!r)return p.ready?act('start','Iniciar vistoria'):'<p>Para iniciar, são necessárias as assinaturas do cliente, da INSPECAR'+(v.purpose?', ':' e do vendedor, ')+'além do pagamento inicial.</p>'
  if(p.deleted)return '<p>Laudo excluído.</p>'
  const remove=v.owner?`<details><summary>Excluir laudo</summary><form id="remove">${field('reason','Motivo da exclusão')}<button class="secondary">Excluir laudo</button></form></details>`:''
  if(p.finished)return row('Parecer',r.conclusion)+`<p>${safe(r.notes)}</p>`+(r.canSee?link('/api/laudos/pdf?id='+id,'Baixar laudo em PDF')+'<div data-photos></div>'+(v.internal?'':`<form id="video">${field('video','Vídeo no YouTube','url',r.video)}<button class="secondary">Vincular vídeo</button></form>`):'')+(p.canRelease?act('release','Liberar laudo ao cliente'):'')+remove
  if(!r.editable)return '<p>Em elaboração por outro avaliador.</p>'
  return `<form id="checklistForm"><b>Checklist v${r.template_version} · ${Object.keys(r.answers).length} de ${r.checklist.length} salvos</b>
    ${field('vehicle','Veículo completo','text',r.vehicle||v.vehicle)}${field('km','Quilometragem informada','text',r.km||v.seller?.km||'')}
    ${r.checklist.map((item,i)=>{
     const a=r.answers[i]||{}
     return `<div class="check"><label>${i+1}. ${safe(item)}<select name="status_${i}" required>${options(['OK','Atenção','Reprovado','Não aplicável','Não verificado'],a.status)}</select></label><label>Observação<input name="note_${i}" maxlength="500" value="${safe(a.note)}" placeholder="Obrigatória em exceções"></label></div>`
    }).join('')}
    <label>Conclusão<select name="conclusion" required>${options(['Aprovado','Aprovado com ressalvas','Reprovado','Inconclusivo'],r.conclusion)}</select></label>
    <label>Conclusão detalhada e observações<textarea required name="notes" maxlength="2500">${safe(r.notes)}</textarea></label>
    <div class="actions save"><button class="secondary" value="save" formnovalidate>Salvar rascunho</button><button value="finish">Finalizar e gerar PDF</button></div></form>`+remove
 }
 function render(keep){
  const opened=keep?[...root.querySelectorAll('details.group[open]')].map(x=>x.id):[]
  const p=v.progress,service=v.caseVisit?'Vistoria do CarHunter':titles[v.service]
  const back=$('back-list')
  back.href=v.owner?'/admin?aba=visitas':v.inspector?'/laudos':'/?minhas=vistorias'
  back.textContent=v.buyer?'Minhas vistorias':'Vistorias'
  const heading=`<div class="eyebrow">${v.buyer?'Minha vistoria':'Gestão da vistoria'} · #${safe(id.slice(0,8))}</div><h1>${safe(v.vehicle||service)}</h1>${v.plate?`<span class="plate">${safe(v.plate)}</span> ${service}`:''}`
  if(v.internal){
   const o=v.order,c=v.customer
   const finance=!o?'<p>Sem cobrança</p>':row(o.paid?'Recebido':'A receber',money(o.value))+(o.paid?row('Pagamento',o.method):`<form id="internal-payment"><label>Forma de pagamento<select required name="method"><option value="">Selecione</option><option value="pix">Pix</option><option value="maquineta">Cartão</option><option value="cash">Dinheiro</option><option value="mixed">Pagamento combinado</option></select></label><button>Confirmar recebimento</button></form>`)
   root.innerHTML=heading+'<p>Vistoria Avulsa · Uso interno · '+fmt(v.day)+'</p>'+
    (c.name?section('client','Dados do cliente',row('Nome',c.name)+row('WhatsApp',c.phone)+(c.cpf?row('CPF',c.cpf):'')+(c.email?row('E-mail',c.email):'')):'')+
    (v.notes?section('car','Observações internas','<p>'+safe(v.notes)+'</p>'):'')+section('money','Financeiro',finance)+section('report','Checklist e laudo',report())
   if($('checklistForm'))installBodyMap($('checklistForm'),id,v.report.revision,api)
   if(root.querySelector('[data-photos]'))showReportPhotos(root.querySelector('[data-photos]'),id,api)
   for(const k of (keep?opened:['report']))if($(k))$(k).open=true
   return
  }
  const person=v.customer
  const info=(label,value)=>`<div><small>${label}</small><b>${safe(value||'A confirmar')}</b></div>`
  const overview=`<div class="overview">${info('Cliente',person?.name||v.email)}${info('Vistoriador',v.assignee)}${info('Agendamento',fmt(v.day))}${info('Local',v.place)}</div>`
  let blocks=''
  if(v.pending){
   blocks=section('docs','Link de contratação',row('Validade',when(v.expires))+(v.url?`<input aria-label="Link de contratação" readonly value="${safe(location.origin+v.url)}">`:'')+act('cancel','Cancelar link','secondary'))+
    section('money','Valores',row('Serviço',v.caseVisit?'Incluído no pacote':money(v.price))+row('Custos operacionais + deslocamento',money(v.travel)))
  }else{
   const assign=v.owner&&!v.report?`<form id="assignment"><label>Responsável pela vistoria<select name="email"><option value="">Neto</option>${v.staff.map(x=>`<option value="${safe(x.email)}" ${x.email===v.assignment?'selected':''}>${safe(x.name)}</option>`).join('')}</select></label><button class="secondary">Salvar atribuição</button></form>`:''
   blocks=section('client','Dados do cliente',row('Nome',person.name)+row('WhatsApp',person.phone)+(v.inspector?'':row('CPF',person.cpf)+row('E-mail',person.email)))+
    section('car','Veículo e atendimento',row('Veículo',v.vehicle)+row('Placa',v.plate)+row('Combustível',v.fuel)+row('Local',v.place)+row('Data',fmt(v.day))+assign+
      (v.owner&&v.service==='completa'&&p.ready?act('lookup','Consultar ou ver histórico pela placa','secondary')+'<div id="lookup"></div>':''))+
    (v.purpose?'':section('seller','Dados do vendedor',row('WhatsApp',v.seller.phone)+(v.seller.name?row('Nome',v.seller.name):'')+(v.seller.document?row('CPF/CNPJ',v.seller.document):'')+(v.seller.km?row('Quilometragem',v.seller.km+' km'):'')+row('Autorização',p.seller?'Assinada':'Pendente')))+
    section('docs','Contratos e assinaturas',documents())+section('money','Financeiro',finance())+(v.buyer?help():'')+section('report',v.buyer?'Laudo da vistoria':'Checklist e laudo',report())
  }
  root.innerHTML=heading+(v.purpose?'<p>Veículo próprio · '+safe(v.purpose)+'</p>':'')+(v.buyer&&p.client&&!v.caseVisit?signedNotice():'')+overview+`<div class="layout">${steps()}<div class="blocks">${blocks}</div></div>`
  if(root.querySelector('[data-photos]'))showReportPhotos(root.querySelector('[data-photos]'),id,api)
  if($('checklistForm'))installBodyMap($('checklistForm'),id,v.report.revision,api)
  for(const key of (keep?opened:[v.pending||v.agreement?.sign?'docs':v.report?.editable?'report':'money']))if($(key))$(key).open=true
  if(v.delivery&&$('seller-dispatch')){
   sellerDispatch($('seller-dispatch'),id,v.delivery,api)
   if(v.delivery.phone)$('seller-dispatch').querySelector('p').textContent='WhatsApp · +'+v.delivery.phone
  }

 }
 function expand(key,scroll=true){
  const panel=$(key)
  if(!panel)return
  panel.open=true
  if(scroll)panel.scrollIntoView({behavior:'smooth',block:'start'})
 }
 async function refresh(silent=false){
  if(silent&&(busy||dirty||document.hidden||polling))return
  const epoch=++serial
  const response=await fetch('/api/vistoria?id='+encodeURIComponent(id),{cache:'no-store'})
  if(!response.ok){
   if([401,403,404].includes(response.status)){
    root.replaceChildren()
    v=null;previous=''
   }
   throw Error(response.status===401?'Sessão expirada. Recarregue a página para entrar.':(await response.json()).error)
  }
  const result=await response.json()
  if(epoch!==serial||silent&&(dirty||busy))return
  const next=JSON.stringify(result)
  if(silent&&previous===next)return
  const keep=!!v&&!v.pending
  v=result;previous=next;dirty=false;changed.clear()
  if(!v.internal&&!v.purpose&&!v.buyer&&!v.pending&&typeof sellerDispatch!=='function')await new Promise((resolve,reject)=>{
   const s=document.createElement('script');s.src='/envio-vendedor.js?v=vendedor1';s.onload=resolve;s.onerror=()=>reject(Error('Atualize a página para carregar o envio ao vendedor.'));document.head.append(s)
  })
  render(keep)
 }
 let serial=0
 function error(e){message(e.message||'Não foi possível concluir.');$('message').scrollIntoView({block:'nearest'})}
 async function run(fn){
  if(busy)return
  busy=true;serial++
  const buttons=[...root.querySelectorAll('button:not(:disabled)')]
  buttons.forEach(b=>b.disabled=true);message('')
  try{await fn()}catch(e){error(e)}finally{busy=false;buttons.forEach(b=>b.disabled=false)}
 }
 const changed=new Set()
 root.addEventListener('input',e=>{
  const form=e.target.closest('form')
  if(form){changed.add(form);dirty=true;message('')}
 })
 window.addEventListener('beforeunload',e=>{if(dirty){e.preventDefault();e.returnValue=''}})
 const discard=()=>!dirty||confirm('Descartar alterações não salvas?')
 root.addEventListener('click',e=>{
  const button=e.target.closest('[data-act]')
  if(!button)return
  const code=button.dataset.act
  if(['docs','money','report','car','seller'].includes(code))return expand(code)
  run(async()=>{
   if(code==='copy'){
    try{await navigator.clipboard.writeText(location.origin+v.url);message('Link copiado.')}
    catch{expand('docs');$('docs').querySelector('input').select();message('Selecione e copie o link.')}
    return
   }
   if(code==='lookup'){
    $('lookup').textContent='Consultando…'
    const x=await api('/admin/included-query',{id})
    $('lookup').innerHTML=safe(x.status)+(x.result?Object.entries(JSON.parse(x.result)).map(([k,x])=>row(safe(k),x)).join(''):'')
    return
   }
   if(!discard())return
   if(code==='cancel'){
    if(!confirm('Cancelar este link de contratação?'))return
    await digital('cancel',{id});location.replace('/admin?aba=visitas');return
   }
   if(code==='start')await api('/api/laudos/start',{id})
   if(code==='release'){
    if(!confirm('Liberar o laudo para o cliente?'))return
    await api('/admin/release',{id})
   }
   await refresh()
   if(code==='start')expand('report')
   if(code==='release')message('Laudo liberado para o cliente.')
  })
 })
 root.addEventListener('submit',e=>{
  const f=e.target;e.preventDefault()
  const b=Object.fromEntries(new FormData(f)),key=f.id
  if(f.dataset.receipt&&[...changed].some(other=>other!==f))return message('Salve as alterações da outra seção antes de confirmar o recebimento.')
  if([...changed].some(other=>other!==f)&&!confirm('Há alterações em outra seção. Deseja descartá-las e salvar esta seção?'))return
  run(async()=>{
   if(key==='internal-payment'){
    if(!await reviewReceipt(api,'/admin/avulsa/receive',{id,method:b.method}))return
    try{localStorage.setItem('inspecar-receipt',String(Date.now()))}catch{}
   }else if(f.dataset.receipt){
    const due=v.agreement.dues.find(d=>d.ref===f.dataset.receipt)
    if(!v.owner||!due||!await confirmReceipt(v.contractId,due,b.method))return
   }else if(key==='sign-form'){
    await digital('sign',{id:v.contractId,name:b.name,cpf:b.cpf,plugs:b.plugs,accept:b.accept==='on',hash:v.agreement.hash})
   }else if(key==='checklistForm'){
    const action=e.submitter?.value==='finish'?'finish':'save'
    const maps=f.getMaps(action==='finish'),photos=f.getPhotos(maps,action==='finish')
    if(action==='finish'&&!confirm('Finalizar a vistoria e gerar o laudo?'))return
    const answers=Object.fromEntries(v.report.checklist.map((_,i)=>[i,{status:b['status_'+i],note:b['note_'+i]}]))
    await api('/api/laudos/'+action,{id,revision:v.report.revision,maps,photos,removedPhotos:f.removedPhotos(),scanner:f.getScanner?.(),answers,km:b.km,vehicle:b.vehicle,notes:b.notes,conclusion:b.conclusion})
   }else if(key==='remove'){
    if(!confirm('Excluir o acesso ao laudo?'))return
    await api('/api/laudos/delete',{id,reason:b.reason})
   }else if(key==='video')await api('/api/laudos/video',{id,video:b.video})
   else if(key==='assignment')await api('/api/laudos/assign',{id,email:b.email})
   else return
   dirty=false;await refresh()
   if(key==='sign-form'){$('docs').open=false;expand('money',false);window.scrollTo(0,0)}
   message(f.dataset.receipt||key==='internal-payment'?'Recebimento confirmado e contabilizado no faturamento.':key==='sign-form'?'Assinatura registrada.':'Alterações salvas.')
  })
 })
 $('refresh').onclick=()=>{if(discard())run(()=>refresh())}
 async function init(){
  cfg=await api('/api/start')
  if(!cfg.me){
   root.innerHTML='<section class="timeline"><h2>Acompanhar vistoria</h2><p>Entre com o Google para acessar sua vistoria.</p><div id="google-slot" class="sig-login"></div></section>'
   $('refresh').onclick=()=>location.reload()
   await googleLogin();return
  }
  $('sign-out').hidden=false
  $('sign-out').onclick=async()=>{if(discard()){dirty=false;await api('/api/out',{});location.replace('/')}}
  await refresh()
  async function poll(){
   if(!v||v.progress?.released||polling||busy||dirty||document.hidden)return
   const task=refresh(true)
   polling=true
   try{await task}catch(e){message(e.message)}finally{polling=false}
  }
  setInterval(poll,15000)
  document.addEventListener('visibilitychange',poll)
 }
 init().catch(e=>{root.textContent='';error(e)})
})()
