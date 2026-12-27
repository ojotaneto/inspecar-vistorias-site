const $=id=>document.getElementById(id),esc=x=>String(x??'').replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('>','&gt;').replaceAll('"','&quot;').replaceAll("'",'&#39;')
let data,contracts,focusId=new URLSearchParams(location.search).get('target')||''
const desc={original:'Original',buyer:'Assinatura do comprador',company:'Assinaturas comprador + INSPECAR',seller:'Assinatura do vendedor',validation:'Relatório ITI'},roles={buyer:'comprador',seller:'vendedor',company:'INSPECAR'}
const br=n=>(n/100).toLocaleString('pt-BR',{style:'currency',currency:'BRL'}),say=t=>$('message').textContent=t
async function api(path,b){
 const controller=new AbortController()
 const timer=setTimeout(()=>controller.abort(),15000)
 try{
  const options=b===undefined?{}:{method:'POST',body:b instanceof File?b:JSON.stringify(b)}
  const r=await fetch(path,{...options,signal:controller.signal,cache:'no-store'})
  if(r.status===401||r.status===403||r.status===404)throw Error('Confira se a conta administrativa está conectada e atualize a página.')
  const d=await r.json()
  if(!r.ok)throw Error(d.error||'Operação não concluída')
  return d
 }catch(e){
  if(controller.signal.aborted)throw Error('O servidor não respondeu em 15 segundos.')
  if(e instanceof TypeError||e instanceof SyntaxError)throw Error('Não foi possível confirmar a resposta do servidor.')
  throw e
 }finally{clearTimeout(timer)}
}
const req=(path,b)=>api('/api/contracts/'+path,b)
const doc=(c,stage)=>'/api/contracts/document?id='+encodeURIComponent(c.id)+'&stage='+encodeURIComponent(stage)
const input=(name,label,type='text',value='')=>'<label>'+label+'<input required name="'+name+'" type="'+type+'" value="'+esc(value)+'"></label>'
const person=id=>data.clients.find(c=>c.id===id)?.name||'Cliente'
async function load(){[data,contracts]=await Promise.all([api('/admin/data'),req('admin')]);render();await newLink()}
function render(){const vs=data.visits.filter(v=>!data.digital.includes(v.id)&&!data.internal.some(x=>x.visit===v.id)&&v.status==='Agendada'&&(!contracts.some(c=>c.target===v.id&&c.kind==='vendedor')||(!v.caseId&&!contracts.some(c=>c.target===v.id&&c.kind===v.service)))),cs=data.cases.filter(v=>!contracts.some(c=>c.target===v.id&&c.kind==='busca'));const opts=[...vs.map(v=>['visit:'+v.id,v.plate+' • '+person(v.user)+(v.caseId?' • CarHunter':' • '+v.service)]),...cs.map(c=>['case:'+c.id,'CarHunter • '+person(c.user)+' • '+c.wish])];$('generate').innerHTML='<h2>Atendimentos cadastrados anteriormente</h2><label>Selecione o atendimento<select id="target"><option value="">Selecione</option>'+opts.map(([k,l])=>'<option value="'+esc(k)+'" '+(k.endsWith(':'+focusId)?'selected':'')+'>'+esc(l)+'</option>').join('')+'</select></label><div id="fields"></div>';$('target').onchange=fields;fields();renderList()}
function fields(){const value=$('target').value;if(!value){$('fields').innerHTML='';return}const [kind,target]=value.split(':'),v=kind==='visit'?data.visits.find(v=>v.id===target):null,c=kind==='case'?data.cases.find(c=>c.id===target):null,buyer=!v?.caseId
 const credit=v?.service==='completa'?data.orders.filter(o=>o.user===v.user&&o.plate===v.plate&&o.kind==='placa'&&o.status==='concluída'&&o.paid):[]
 $('fields').innerHTML='<form id="create"><div class="sig-grid">'+(buyer?input('cpf','CPF do comprador')+input('contact','Contato do comprador'):'')+input('representative','Representante da INSPECAR','text','Neto')+(v?input('vehicle','Marca, modelo, versão e ano')+input('km','Quilometragem informada pelo vendedor')+input('place','Local do atendimento')+input('sellerPhone','WhatsApp do vendedor com DDD','tel')+input('sellerPhoneConfirm','Confirme o WhatsApp do vendedor','tel')+(buyer&&v.service==='completa'?'<label>Consulta paga a abater<select name="credit"><option value="">Sem consulta anterior</option>'+credit.map(o=>'<option value="'+esc(o.id)+'">'+br(o.value)+'</option>').join('')+'</select></label>':''):'')+'</div><p class="sig-small">O contrato será congelado com os dados e preços atuais. Confira antes de emitir.</p><button class="sig-action">Gerar '+(v&&buyer?'contrato e autorização':v?'autorização':'contrato CarHunter')+'</button></form>'

 $('create').onsubmit=async e=>{e.preventDefault();const f=e.target,b=Object.fromEntries(new FormData(f));const btn=f.querySelector('button');btn.disabled=true;try{const r=await req('generate',{...b,kind,target});focusId=target;await load();say('Documentos gerados. Emita os convites abaixo.')}catch(err){say(err.message);btn.disabled=false}}
}
function renderList(){const list=contracts.filter(c=>!focusId||c.target===focusId);$('list').innerHTML='<div class="sig-row"><h2>Documentos emitidos</h2>'+(focusId?'<button id="show-all" class="sig-action secondary">Ver todos</button>':'')+'</div>'+ (list.length?list.map(c=>{const t=data.visits.find(v=>v.id===c.target)||data.cases.find(v=>v.id===c.target),sign=!c.digital&&c.next==='company',complete=c.next===null,validated=c.documents.some(d=>d.stage==='validation');return '<article class="sig-card" id="c-'+esc(c.id)+'"><div class="sig-row"><h2>'+esc(c.title)+'</h2><span class="sig-status">'+(c.verified?'Conferido · pronto':c.next?'Aguardando '+roles[c.next]:'Assinaturas recebidas · conferir')+'</span></div><p>'+esc(person(t?.user))+' · '+esc(t?.plate||t?.wish||'')+'</p><div class="sig-actions">'+c.documents.map(d=>'<a class="sig-action secondary" href="'+doc(c,d.stage)+'">'+esc(c.digital&&d.stage==='validation'?'Evidências':desc[d.stage])+'</a>').join('')+'</div>'+(c.kind==='vendedor'?'<div id="delivery-'+esc(c.id)+'"></div>':!c.verified?'<div class="sig-actions"><button class="sig-action secondary" data-invite="'+esc(c.id)+'">Gerar link do comprador</button></div><div id="link-'+esc(c.id)+'"></div>':'') +(c.digital&&c.kind==='busca'&&c.dues?.some(x=>x.kind==='busca')?'<a class="sig-action" href="/assinar?id='+esc(c.id)+'">Confirmar recebimento do CarHunter</a>':'')+(c.digital?'<p>'+esc(c.contact||'')+(c.km?' · '+esc(c.km)+' km':'')+'</p><a class="sig-action secondary" href="'+(c.kind!=='busca'?'/vistoria?id='+encodeURIComponent(c.target):'/assinar?id='+esc(c.id))+'">'+(c.next==='company'?'Assinar pela INSPECAR':'Conferir documento')+'</a>':'')+(sign?'<div class="sig-warn"><p>Baixe o PDF assinado pelo comprador e assine o mesmo arquivo pelo Gov.br, como representante da INSPECAR.</p><a class="sig-action" href="https://assinador.iti.br/" target="_blank" rel="noopener noreferrer">Assinar no Gov.br</a></div>'+uploadForm(c,'company','Enviar contrato com as duas assinaturas'):'')+(!c.verified&&complete?'<div class="sig-warn"><p>Valide o PDF final no ITI. Confira a autoria dos signatários, a integridade do conteúdo e os poderes do representante. Não basta a presença de uma assinatura no PDF.</p><a class="sig-action secondary" href="https://validar.iti.gov.br/" target="_blank" rel="noopener noreferrer">Validar no ITI</a></div>'+(!validated?uploadForm(c,'validation','Anexar relatório de validação'): '<form data-verify="'+esc(c.id)+'"><label class="sig-check"><input type="checkbox" name="signers" required>Conferi todas as assinaturas e identidades no ITI.</label><label class="sig-check"><input type="checkbox" name="integrity" required>Conferi a integridade e correspondência com o original.</label><label class="sig-check"><input type="checkbox" name="authority" required>Conferi os poderes e a autorização das partes.</label>'+input('proof','Referência da conferência')+'<button class="sig-action">Confirmar documento</button></form>'):'')+(!c.verified&&!c.digital?'<form data-revoke="'+esc(c.id)+'"><label>Motivo de invalidação<input name="reason" required maxlength="500"></label><button class="sig-action secondary">Invalidar este documento</button></form>':'')+'</article>'}).join(''):'<p>Nenhum documento emitido.</p>')
 for(const c of list)if(c.kind==='vendedor')sellerDispatch($('delivery-'+c.id),c.target,c.delivery,api)
 if($('show-all'))$('show-all').onclick=()=>{focusId='';renderList()}
 document.querySelectorAll('[data-invite]').forEach(b=>b.onclick=async()=>{const caption=b.textContent;b.disabled=true;b.textContent='Gerando link…';const output=$('link-'+b.dataset.invite);output.replaceChildren();try{const d=await req('invite',{id:b.dataset.invite}),link=location.origin+d.url,node=$('link-'+b.dataset.invite);node.innerHTML='<p class="sig-small">Convite pessoal válido por sete dias. Novo convite revoga o anterior.</p><input class="sig-link" readonly value="'+esc(link)+'"><div class="sig-actions"><button class="sig-action secondary" data-copy>Copiar link</button><a class="sig-action" href="https://wa.me/?text='+encodeURIComponent('Olá! Acesse seu documento da INSPECAR para assinatura: '+link)+'" target="_blank" rel="noopener noreferrer">Enviar pelo WhatsApp</a></div>';node.querySelector('[data-copy]').onclick=async()=>{try{await navigator.clipboard.writeText(link);say('Link copiado.')}catch{node.querySelector('input').select();say('Selecione e copie o link.')}}}catch(e){output.textContent=e.message;say(e.message)}finally{b.disabled=false;b.textContent=caption}})
 document.querySelectorAll('form[data-upload],form[data-verify],form[data-revoke]').forEach(f=>f.onsubmit=async e=>{e.preventDefault();const btn=f.querySelector('button');btn.disabled=true;try{if(f.dataset.upload)await api(doc({id:f.dataset.upload},f.dataset.stage),f.file.files[0]);else if(f.dataset.verify){const b=Object.fromEntries(new FormData(f));await req('verify',{id:f.dataset.verify,proof:b.proof,signers:b.signers==='on',integrity:b.integrity==='on',authority:b.authority==='on'})}else{if(!confirm('Invalidar este documento? O histórico será preservado.'))return;await req('revoke',{id:f.dataset.revoke,reason:f.reason.value})}await load();say('Registro atualizado.')}catch(err){say(err.message)}finally{btn.disabled=false}})
}
const uploadForm=(c,stage,label)=>'<form data-upload="'+esc(c.id)+'" data-stage="'+stage+'"><label>'+label+'<input type="file" name="file" required accept=".pdf,application/pdf"></label><button class="sig-action">Enviar PDF</button></form>'
load().catch(e=>say(e.message))

async function newLink(){
 const blank=$('intake-links'),options=data.cases.filter(x=>data.digital.includes(x.id)&&!['Entregue','Cancelada'].includes(x.step)&&data.orders.some(o=>o.ref===x.id&&o.kind==='busca'&&o.paid))
 const names={cautelar:'Cautelar',express:'Express',completa:'Mecânica completa',busca:'CarHunter',visita:'Vistoria incluída no CarHunter'}
 blank.innerHTML='<h2>Nova contratação por WhatsApp</h2><p>O cliente entra com Google e preenche os dados. Envie o link somente ao contratante. A primeira conta que confirmar o vínculo ficará associada ao pedido.</p><form id="offer"><div class="sig-grid"><label>Serviço<select name="kind">'+Object.entries(names).map(([k,l])=>'<option value="'+k+'">'+l+(k==='visita'?'':' · '+br(data.items.find(x=>x.id===k).price))+'</option>').join('')+'</select></label><label>Modalidade<select name="mode"><option value="third">Veículo de terceiros · Pré-compra</option><option value="own">Veículo próprio</option></select></label><label>Finalidade<select name="purpose"><option>Pós-compra</option><option>Preparação para venda</option><option>Avaliação do estado de conservação</option><option>Verificação após reparos</option><option>Outros</option></select></label><label>Busca paga<select name="caseId" required><option value="">Selecione</option>'+options.map(x=>'<option value="'+esc(x.id)+'">'+esc(person(x.user)+' · '+x.wish)+'</option>').join('')+'</select></label>'+input('day','Data da vistoria','date')+'</div><div id="fee-preview" class="sig-warn" aria-live="polite"></div><button type="submit" class="sig-action">Gerar link do cliente</button></form><div id="result-link" role="status" aria-live="polite"></div><details><summary>Links ainda não preenchidos</summary><div id="pending"></div></details>'
 const f=$('offer'),el=f.elements

 const change=()=>{
  const k=el.kind.value
  for(const [key,on] of Object.entries({mode:!['visita','busca'].includes(k),purpose:!['visita','busca'].includes(k)&&el.mode.value==='own',caseId:k==='visita',day:k!=='busca'})){
   el[key].disabled=!on;el[key].parentElement.hidden=!on
  }
  const main=k==='busca',visit=k==='visita'
  const total=main?data.items.find(i=>i.id==='busca').price:visit?10000:18000
  $('fee-preview').innerHTML='<div class="sig-row"><span>Custos operacionais + deslocamento</span><strong>R$ 100,00'+(main?' por vistoria':'')+'</strong></div><div class="sig-row"><span>'+(main?'Pacote antecipado':visit?'Total desta visita':'Reserva com sinal de R$ 80,00')+'</span><strong>'+br(total)+'</strong></div>'
  $('result-link').replaceChildren()
 }
 el.mode.onchange=el.purpose.onchange=el.kind.onchange=change;change()
 function pending(rows){
  $('pending').innerHTML=rows.map(x=>'<p>'+esc(x.email||'Aguardando login Google')+' · '+names[x.kind]+(x.purpose?' · '+esc(x.purpose):'')+(x.day?' · '+x.day.split('-').reverse().join('/'):'')+' · #'+esc(x.id.slice(0,6))+' · '+br(x.price+x.travel)+(x.kind==='busca'?'':' <a class="sig-action" href="/vistoria?id='+esc(x.id)+'">Acompanhar vistoria</a>')+' <button class="sig-action secondary" data-cancel="'+x.id+'">Cancelar link</button></p>').join('')||'Nenhum link pendente.'
  $('pending').querySelectorAll('[data-cancel]').forEach(btn=>btn.onclick=async()=>{
   try{const rows=await req('digital/cancel',{id:btn.dataset.cancel});listVersion++;pending(rows);attempts.clear();$('result-link').replaceChildren()}catch(e){say(e.message)}
  })
 }
 let busy=false,listVersion=0
 const attempts=new Map()
 async function refreshPending(){
  const version=++listVersion
  try{const rows=await req('digital/links',{});if(version===listVersion)pending(rows)}
  catch{if(version===listVersion)$('pending').textContent='Não foi possível atualizar a lista. Atualize a página.'}
 }
 f.onsubmit=async e=>{
  e.preventDefault()
  if(busy)return
  const b=Object.fromEntries(new FormData(f)),key=JSON.stringify(b),btn=f.querySelector('button')
  const fields=[...f.elements].filter(x=>!x.disabled)
  busy=true
  fields.forEach(x=>x.disabled=true)
  btn.textContent='Gerando link…'
  $('result-link').textContent='Aguarde a confirmação do servidor.'
  try{
   if(!attempts.has(key)){
    const bytes=crypto.getRandomValues(new Uint8Array(32))
    attempts.set(key,btoa(String.fromCharCode(...bytes)).replaceAll('+','-').replaceAll('/','_').slice(0,43))
   }
   const x=await req('digital/create',{...b,inviteToken:attempts.get(key)})
   const link=location.origin+x.url
   $('result-link').innerHTML='<div class="sig-warn"><b>#'+esc(x.id.slice(0,6))+' · '+names[x.kind]+(x.purpose?' · '+esc(x.purpose):'')+' · Total '+br(x.price+x.travel)+'</b><p>Link pessoal válido por sete dias. Copie antes de sair.</p><input readonly value="'+esc(link)+'"><div class="sig-actions"><button class="sig-action secondary" id="copy-offer">Copiar link</button><a target="_blank" rel="noopener noreferrer" class="sig-action" href="https://wa.me/?text='+encodeURIComponent('Olá! Preencha seus dados para continuar com a INSPECAR. Entre com o Google pelo link pessoal '+link)+'">Enviar pelo WhatsApp</a></div></div>'
   if(x.kind!=='busca')$('result-link').insertAdjacentHTML('beforeend','<a class="sig-action" href="/vistoria?id='+esc(x.id)+'">Gerenciar vistoria</a>')
   $('copy-offer').onclick=async()=>{try{await navigator.clipboard.writeText(link);$('copy-offer').textContent='Copiado'}catch{$('result-link').querySelector('input').select()}}
   attempts.delete(key)
   void refreshPending()
  }catch(e){
   $('result-link').textContent=e.message+' Tente novamente sem alterar os dados.'
  }finally{
   busy=false
   fields.forEach(x=>x.disabled=false)
   btn.textContent='Gerar link do cliente'
  }
 }
 void refreshPending()
}
