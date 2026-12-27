const $=id=>document.getElementById(id),esc=x=>String(x??'').replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('>','&gt;').replaceAll('"','&quot;').replaceAll("'",'&#39;')
const fragment=new URLSearchParams(location.hash.slice(1)),direct=fragment.get('vendedor')
const initial=fragment.get('novo'),invite=initial?'':direct||location.hash.slice(1),selected=new URLSearchParams(location.search).get('id');let cfg,role,activeId
const gov='https://assinador.iti.br/',names={original:'Documento original',buyer:'PDF assinado pelo comprador',company:'Contrato assinado pelas partes',seller:'Autorização assinada',validation:'Relatório de validação'}
async function api(path,data){const r=await fetch(path,data===undefined?{cache:'no-store'}:{method:'POST',body:data instanceof File?data:JSON.stringify(data),cache:'no-store'});const j=await r.json();if(!r.ok)throw Error(j.error||'Não foi possível concluir.');return j}
const message=t=>$('message').textContent=t
async function load(){cfg=await api('/api/start');$('sign-out').hidden=!cfg.me;if(direct){
 if(!cfg.me)return selectRole('seller')
 $('content').innerHTML='<section class="sig-card"><h2>Autorização do vendedor</h2><p>Continuar com '+esc(cfg.me.email)+' para ler e assinar a autorização? Para usar outra conta Google, clique em Sair.</p><button id="open-seller" class="sig-action">Abrir como vendedor</button></section>'
 $('open-seller').onclick=()=>selectRole('seller')
 return
}if(invite){choose();return}if(!cfg.me){$('content').innerHTML='<div class="sig-card"><h2>Identifique-se</h2><p>Entre com o Google para continuar.</p><div class="sig-login" id="google-slot"></div><a class="sig-action secondary" href="/">Entrar pelo site</a></div>';await googleLogin();return}await list()}
function choose(){$('content').innerHTML='<div class="sig-card"><h2>Eu sou:</h2><div class="sig-grid"><button class="sig-role" data-role="seller">Vendedor<small>Loja ou pessoa que está vendendo o veículo.</small></button><button class="sig-role" data-role="buyer">Quem está comprando o veículo<small>Contratante dos serviços da INSPECAR.</small></button></div><p class="sig-small">O link é pessoal. Não o encaminhe a terceiros.</p></div>';document.querySelectorAll('[data-role]').forEach(b=>b.onclick=()=>selectRole(b.dataset.role))}
async function selectRole(value){role=value;message('');if(cfg.me){try{const c=await api('/api/contracts/claim',{token:invite,role});history.replaceState(null,'','/assinar?id='+encodeURIComponent(c.id));activeId=c.id;show([c]);return}catch(e){message(e.message+' Se necessário, saia e entre com a conta autorizada.')}}$('content').innerHTML='<div class="sig-card"><h2>'+ (role==='seller'?'Identificação do vendedor':'Identificação do comprador')+'</h2><p>'+(role==='seller'?'Entre com sua conta Google para ler e assinar a autorização. O link ficará vinculado a essa conta.':'Entre com a conta Google do comprador.')+'</p><div class="sig-login" id="google-slot"></div><button id="back" class="sig-action secondary">Voltar</button></div>';$('back').onclick=direct?()=>location.href='/':choose;await googleLogin()}
async function googleLogin(){const box=$('google-slot');let observer
 const retry=error=>{
  if(!box.isConnected)return
  observer?.disconnect()
  message(error)
  const button=document.createElement('button')
  button.className='sig-action secondary'
  button.textContent='Tentar novamente com o Google'
  button.onclick=()=>{message('');box.replaceChildren();googleLogin()}
  box.replaceChildren(button)
 }
 if(!cfg.google){box.textContent='Login Google indisponível. Fale com a INSPECAR.';return}try{
 const result=await api('/api/google/start',invite?{invite,role,isolated:true}:{isolated:true})
 if(!window.google?.accounts){await new Promise((ok,no)=>{const s=document.createElement('script');s.src='https://accounts.google.com/gsi/client';s.async=true;s.onload=ok;s.onerror=no;document.head.append(s)})}
 if(!box.isConnected)return
 google.accounts.id.initialize({client_id:result.clientId,nonce:result.nonce,ux_mode:'popup',auto_select:false,callback:async({credential})=>{if(!box.isConnected)return
  try{await api('/api/google',{credential,attempt:result.attempt})}catch(e){retry(e.message);return}
  try{cfg=await api('/api/start');$('sign-out').hidden=false;if(invite){const c=await api('/api/contracts/claim',{token:invite,role});history.replaceState(null,'','/assinar?id='+encodeURIComponent(c.id));activeId=c.id;show([c])}else await list()}catch(e){message(e.message)}}})
 let previousWidth=0
 const render=()=>{
  if(!box.isConnected){observer?.disconnect();return}
  const width=Math.min(400,Math.floor(box.clientWidth)-16)
  if(width<1||width===previousWidth)return
  previousWidth=width
  box.replaceChildren()
  google.accounts.id.renderButton(box,{theme:'outline',size:'large',type:'standard',shape:'pill',text:'signin_with',locale:'pt-BR',width})
 }
 render()
 observer=new ResizeObserver(render)
 observer.observe(box)
 }catch(e){retry('Não foi possível iniciar o login: '+e.message)}}
async function list(){if($('visit-panel'))return location.reload();if(initial)return intake();const rows=await api('/api/contracts/mine');show(selected?rows.filter(c=>c.id===selected):rows)}
function url(c,stage){return '/api/contracts/document?id='+encodeURIComponent(c.id)+'&stage='+encodeURIComponent(stage)}
function show(rows){message('');$('content').innerHTML=(rows.length?rows.map(c=>{if(c.digital)return card(c);const last=c.documents.some(d=>d.stage==='company')?'company':c.documents.some(d=>d.stage==='seller')?'seller':c.documents.some(d=>d.stage==='buyer')?'buyer':'original';const signing=c.next===c.role;return '<section class="sig-card"><div class="sig-row"><h2>'+esc(c.title)+'</h2><span class="sig-status">'+(c.verified?'Assinaturas conferidas':signing?'Aguardando sua assinatura':'Aguardando demais assinaturas ou conferência')+'</span></div><p>'+(c.role==='seller'?'Você tem acesso apenas à autorização do vendedor, não ao laudo nem aos pagamentos do comprador.':'O contrato fica disponível na sua conta. O laudo só será liberado após a quitação integral e a confirmação da finalização da vistoria pelo avaliador.')+'</p><div class="sig-actions"><a class="sig-action secondary" href="'+url(c,'original')+'">Baixar original</a>'+(last!=='original'?'<a class="sig-action secondary" href="'+url(c,last)+'">Baixar '+esc(names[last])+'</a>':'')+'</div>'+(signing?'<div class="sig-warn"><strong>Como assinar</strong><p>Baixe o PDF original, entre no portal Gov.br com conta prata ou ouro, posicione sua assinatura no espaço indicado e salve o PDF assinado sem imprimir ou converter. Envie o arquivo abaixo.</p><a class="sig-action" href="'+gov+'" target="_blank" rel="noopener noreferrer">Assinar no Gov.br</a></div><form data-id="'+esc(c.id)+'" data-stage="'+esc(c.role)+'"><label>PDF assinado<input name="file" type="file" accept=".pdf,application/pdf" required></label><button class="sig-action">Enviar assinatura para conferência</button></form>':'')+'</section>'}).join(''):'<div class="sig-card"><p>Nenhum documento disponível nesta conta.</p></div>')+'<div class="sig-actions"><a class="sig-action secondary" href="/assinar">Ver todos os meus contratos</a></div>';wire(rows);document.querySelectorAll('form[data-id]').forEach(f=>f.onsubmit=async e=>{e.preventDefault();const btn=f.querySelector('button');btn.disabled=true;try{await api(url({id:f.dataset.id},f.dataset.stage),f.file.files[0]);const all=await api('/api/contracts/mine');show(all.filter(c=>c.id===f.dataset.id));message('PDF recebido. A INSPECAR conferirá a assinatura no ITI.')}catch(err){message(err.message);btn.disabled=false}})}
$('sign-out').onclick=async()=>{await api('/api/out',{});location.href=initial?'/assinar#novo='+initial:invite?'/assinar#'+(direct?'vendedor=':'')+invite:'/assinar'}


const money=n=>(n/100).toLocaleString('pt-BR',{style:'currency',currency:'BRL'})
async function digital(action,data){
 const path='/api/contracts/digital/'+action
 if(!['seller-status','generate'].includes(action))return api(path,data)
 const controller=new AbortController(),timer=setTimeout(()=>controller.abort(),15000)
 try{
  const r=await fetch(path,{method:'POST',cache:'no-store',body:JSON.stringify(data),signal:controller.signal})
  const result=await r.json()
  if(!r.ok)throw Error(result.error||'Não foi possível concluir. HTTP '+r.status)
  return result
 }catch(e){
  if(controller.signal.aborted)throw Error('O servidor não respondeu em 15 segundos. Tente novamente.')
  if(e instanceof TypeError||e instanceof SyntaxError)throw Error('Não foi possível confirmar a resposta do servidor. Confira a conexão.')
  throw e
 }finally{clearTimeout(timer)}
}
const field=(key,title,type='text',value='',attrs='')=>'<label>'+title+'<input name="'+key+'" type="'+type+'" required value="'+esc(value)+'" '+attrs+'></label>'
const titles={express:'Vistoria Express',busca:'CarHunter',visita:'Vistoria do CarHunter',completa:'Vistoria mecânica completa',cautelar:'Vistoria cautelar'}
const action=(id,title)=>'<button type="button" class="sig-action" id="'+id+'">'+title+'</button>'
function bind(node,fn){
 node.onclick=async e=>{
  e.preventDefault()
  node.disabled=true
  try{message('');await fn()}catch(error){message(error.message);$('message').scrollIntoView({block:'center'})}finally{node.disabled=false}
 }
}
function submitForm(f,fn){
 f.onsubmit=async e=>{
  e.preventDefault()
  const btn=f.querySelector('button[type=submit]')
  btn.disabled=true
  try{message('');await fn(Object.fromEntries(new FormData(f)))}catch(error){message(error.message);$('message').scrollIntoView({block:'center'})}finally{btn.disabled=false}
 }
}
const orderView=o=>'<div class="sig-warn">'+(o.cardUrl?'<a class="sig-action" href="'+esc(o.cardUrl)+'">Abrir Mercado Pago · '+money(o.cardTotal)+'</a>':o.pix&&cfg.live?'<label>Pix Copia e Cola<textarea readonly>'+esc(o.pix)+'</textarea></label><button class="sig-action secondary" type="button" data-copy>Copiar Pix</button>':'<p>'+esc(o.status)+'</p>')+' <button class="sig-action" type="button" data-check="'+esc(o.id)+'">'+(cfg.live?'Verificar pagamento':'Simular pagamento em teste')+'</button></div>'
function bindOrders(box,after){
 box.querySelectorAll('[data-copy]').forEach(button=>bind(button,async()=>{
  const area=button.parentNode.querySelector('textarea');area.select()
  await navigator.clipboard.writeText(area.value);button.textContent='Pix copiado'
 }))
 box.querySelectorAll('[data-check]').forEach(button=>bind(button,async()=>{
  const o=await api('/api/check',{id:button.dataset.check,simulate:!cfg.live})
  await after(o);message(o.paid?'Pagamento recebido.':'Status do pedido · '+o.status)
 }))
}
function breakdown(kind,q){
 if(!q?.fee)return ''
 if(kind==='busca'||kind==='visita')return '<p><strong>Pago à parte</strong> · '+money(q.fee)+' de custos operacionais + deslocamento por vistoria. Essa taxa não é descontada do pacote CarHunter.</p>'
 const credit=q.credit||0
 const lookup=kind==='express'?'A Express não inclui consulta de placa.':kind==='cautelar'?'Na cautelar, a consulta de placa é opcional, paga à parte e sem desconto no saldo.':credit?'Também descontamos '+money(credit)+' da consulta já paga para este veículo.':q.credit===undefined?'Se você pagar a consulta desta placa antes de gerar o contrato, também descontaremos esse valor no saldo.':'A consulta está incluída na mecânica, sem cobrança adicional.'
 return '<div class="sig-warn"><h3>Como fica o pagamento</h3><p><strong>Reserva de '+money(8000+q.travel)+'</strong></p><p><strong>R$ 80,00 de sinal</strong> · Fazem parte do preço da vistoria. Descontamos esse valor do saldo final.</p><p><strong>'+money(q.travel)+' de custos operacionais + deslocamento</strong> · Taxa paga à parte, uma única vez na reserva. Ela não reduz o preço da vistoria e não será cobrada novamente.</p><p>'+lookup+'</p>'+(q.credit===undefined?'':'<p><strong>Saldo após a vistoria · '+money(q.price-8000-credit)+'</strong><br>'+money(q.price)+' − R$ 80,00 de sinal'+(credit?' − '+money(credit)+' da consulta':'')+'</p>')+'</div>'
}
async function intake(){
 const o=await digital('open',{token:initial})
 if(o.visit)return location.replace('/vistoria?id='+encodeURIComponent(o.visit))
 if(o.id){location.replace('/assinar?id='+o.id);return}
 if(o.unbound){
  $('content').innerHTML='<section class="sig-card"><h2>'+esc(titles[o.kind])+'</h2><p>Vamos usar <strong>'+esc(o.email)+'</strong> para esta contratação. Só essa conta poderá continuar pelo link.</p><div class="sig-actions">'+action('use-account','Continuar com esta conta')+'<button class="sig-action secondary" id="change-account">Trocar conta</button></div></section>'
  $('change-account').onclick=()=>$('sign-out').click()
  bind($('use-account'),async()=>{await digital('bind',{token:initial,account:cfg.me.id,confirm:true});await intake()})
  return
 }
 const main=o.kind==='busca',child=o.kind==='visita',mech=o.kind==='completa'
 const fee=o.fee?'Custos operacionais + deslocamento':'Deslocamento'
 const summary=main?'Pagamento integral antecipado. '+(o.fee?fee+' de '+money(o.fee)+' por vistoria, cobrados em cada visita.':'O deslocamento será informado a cada vistoria.'):o.day.split('-').reverse().join('/')+' · '+fee+' de '+money(o.travel)+(child?'':'. Reserva de '+money(8000+o.travel)+' com o sinal de R$ 80,00. Total com a taxa incluída de '+money(o.price+o.travel)+'.')
 const car=field('plate','Placa','text','','maxlength="9"')+field('vehicle','Marca, modelo, versão e ano')+'<label>Combustível<select required name="fuel"><option value="">Selecione</option>'+o.fuels.map(f=>'<option>'+esc(f)+'</option>').join('')+'</select></label>'+field('place','Endereço da vistoria')+(child||o.purpose?'':'<label>Anúncio opcional<input type="url" name="link" placeholder="https://"></label>')
 const seller=field('sellerPhone','WhatsApp do vendedor com DDD','tel','','autocomplete="off"')+field('sellerPhoneConfirm','Digite novamente o WhatsApp do vendedor','tel','','autocomplete="off"')
 $('content').innerHTML='<section class="sig-card"><div class="sig-row"><h2>'+titles[o.kind]+'</h2><strong>'+(child?'Incluída no pacote':money(o.price))+'</strong></div><p>'+(o.fee?(main?'Pagamento integral antecipado.':o.day.split('-').reverse().join('/')+(child?'':' · Total com a taxa incluída de '+money(o.price+o.travel))):summary)+'</p>'+breakdown(o.kind,o)+'<form id="intake"><h3>Seus dados</h3><div class="sig-grid">'+field('name','Nome completo','text',cfg.me.name)+field('cpf','CPF','text','','inputmode="numeric"')+field('phone','Telefone com DDD','tel')+field('email','E-mail da conta Google','email',cfg.me.email,'readonly')+'</div>'+(main?'<h3>O que você procura?</h3><div class="sig-grid">'+field('wish','Modelos, anos e preferências')+field('budget','Orçamento em reais','number','','min="1" step="0.01"')+'</div>':'<h3>Veículo</h3><div class="sig-grid">'+car+'</div><p id="scope" aria-live="polite"></p>'+(o.purpose?'<p>Veículo próprio · '+esc(o.purpose)+'. A autorização faz parte do seu contrato.</p>':'<h3>Vendedor</h3><p>Nossa equipe enviará a autorização a este WhatsApp. Só poderemos vistoriar o carro após a assinatura do vendedor.</p><div class="sig-grid">' +seller+'</div>'))+
 (main||child||o.kind==='express'?'':'<section class="sig-warn"><h2>Consulta de placa · '+money(o.lookup)+'</h2><p>'+(mech?'Se consultar agora, descontamos o valor no saldo desta vistoria. Se preferir seguir sem consultar, faremos a consulta sem custo adicional.':'Na cautelar, a consulta é opcional e paga à parte. O valor não será descontado.')+'</p><div id="lookup"></div></section>')+
 '<p>O laudo só será liberado após o pagamento integral e a confirmação de conclusão pelo avaliador.</p><button type="submit" class="sig-action">'+(child?'Confirmar veículo e taxa':'Revisar contrato')+'</button></form></section>'
 const f=$('intake'),el=f.elements
 if(!main&&!o.purpose){
  const phone=v=>v.replace(/[ ().+-]/g,'').replace(/^55(?=\d{10,11}$)/,'')
  const validate=()=>el.sellerPhoneConfirm.setCustomValidity(phone(el.sellerPhone.value)===phone(el.sellerPhoneConfirm.value)?'':'Os números do vendedor não coincidem. Confira o DDD e o número.')
  el.sellerPhone.oninput=el.sellerPhoneConfirm.oninput=validate
 }
 if(child||mech)el.fuel.onchange=()=>{
  const v=el.fuel.value
  $('scope').textContent=!v?'':/diesel/i.test(v)?'No diesel, a endoscopia é feita somente pela abertura da tampa de óleo do motor. Não examinamos a câmara de combustão.':v==='Elétrico'?'Endoscopia não se aplica ao elétrico.':'Endoscopia da câmara de combustão incluída quando autorizada e tecnicamente segura.'
 }
 if($('lookup')){
  const box=$('lookup')
  function queryResult(order){
   if(order.result){
    box.innerHTML='<h3>Resultado · '+esc(order.plate)+'</h3>'+Object.entries(JSON.parse(order.result)).map(([key,val])=>'<p><b>'+esc(key)+'</b> '+esc(val)+'</p>').join('')+'<p>O resultado também fica na sua conta.</p>'
    return
   }
   box.innerHTML='<p>Consulta de '+esc(order.plate)+' · '+esc(order.status)+'</p>'+(order.status==='revisão'?'Pagamento recebido. Fale com o suporte.':orderView(order))
   bindOrders(box,queryResult)
  }
  function reset(){
   box.innerHTML=cfg.catalog?'Pagamentos indisponíveis no momento.':action('query','Consultar placa agora')
   if($('query'))bind($('query'),async()=>{
    if(!el.plate.value.trim()){el.plate.focus();throw Error('Informe a placa do veículo.')}
    const p=el.plate.value
    const order=await api('/api/buy',{id:'placa',plate:p,expected:o.lookup})
    if(p===el.plate.value)queryResult(order)
   })
  }
  reset();el.plate.oninput=reset
  el.plate.onchange=async()=>{
   const p=el.plate.value
   if(!mech||!p)return
   try{const x=await digital('estimate',{token:initial,plate:p});if(x.credit&&p===el.plate.value)box.textContent='Consulta já paga. Crédito de '+money(x.credit)+' no saldo.'}catch{}
  }
 }
 submitForm(f,async data=>{
  if(main)data.budget=Math.round(Number(data.budget)*100)
  const result=await digital('generate',{...data,token:initial})
  location.replace(result.visit?'/vistoria?id='+encodeURIComponent(result.visit):'/assinar?id='+encodeURIComponent(result.id))
 })
}
function sellerPanel(rows){
 return rows.map(x=>'<section class="sig-warn"><strong>'+esc(x.plate)+' · '+(x.signed?'Autorização assinada pelo vendedor':'Aguardando assinatura do vendedor')+'</strong>'+(x.signed?'':'<p>A INSPECAR enviará a autorização diretamente ao vendedor. A vistoria depende da assinatura dele.</p>')+'</section>').join('')
}
let stopTracking=()=>{}
function trackSellers(box,c){
 const area=box.querySelector('[data-sellers]')
 if(!area||!c.sellers?.some(x=>!x.signed))return
 let running=false,previous=JSON.stringify(c.sellers)
 const refresh=async()=>{
  if(!box.isConnected)return cleanup()
  if(document.hidden||running)return
  running=true
  try{
   const rows=await digital('seller-status',{id:c.id})
   if(JSON.stringify(rows)!==previous){
    previous=JSON.stringify(rows);area.innerHTML=sellerPanel(rows)
   }
   if(rows.every(x=>x.signed))cleanup()
  }catch{cleanup();area.insertAdjacentHTML('beforeend','<p>Atualize a página para conferir a assinatura.</p>')}
  finally{running=false}
 }
 const timer=setInterval(refresh,20000)
 const cleanup=()=>{clearInterval(timer);document.removeEventListener('visibilitychange',refresh)}
 document.addEventListener('visibilitychange',refresh)
 const old=stopTracking
 stopTracking=()=>{old();cleanup()}
}
// Preferência para a conversa. Somente o administrador registra o recebimento.
const paymentChoices=[
 ['pix','Pix','por Pix','M3 10l5-5q1-1 2 0l2 2 2-2q1-1 2 0l5 5M3 14l5 5q1 1 2 0l2-2 2 2q1 1 2 0l5-5M2 12h5l3 3q2 2 4 0l3-3h5M7 12l3-3q2-2 4 0l3 3'],
 ['card','Cartão','no cartão','M4 5h16q2 0 2 2v10q0 2-2 2H4q-2 0-2-2V7q0-2 2-2ZM2 10h20M6 15h4'],
 ['mixed','Combinar pagamentos (Pix + cartão)','combinando Pix e cartão','M19 9V6H5a2 2 0 0 1 0-4h12v4M3 4v14q0 2 2 2h14v-5M21 9h-5a3 3 0 0 0 0 6h5ZM16 12h.1']
]
const chatPreferences=new Map()
function paymentSelector(ref,kind,value){
 const key=kind+'-'+ref
 const selected=chatPreferences.get(key)||'pix'
 const purpose={sinal:'o agendamento da vistoria',saldo:'o saldo da vistoria',busca:'o CarHunter',deslocamento:'a taxa da vistoria do CarHunter'}[kind]
 const url=phrase=>'https://wa.me/5581920085098?text='+encodeURIComponent(
  'Olá, INSPECAR! Gostaria de pagar '+purpose+' '+phrase+'. Valor de '+money(value)+' (ref. '+ref.slice(0,8)+').')
 const rows=paymentChoices.map(([method,label,phrase,path])=>
  '<label><svg aria-hidden="true" viewBox="0 0 24 24" width="22" height="22" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linejoin="round" stroke-linecap="round"><path d="'+path+'"/></svg>'+
  '<span>'+label+'</span><input type="radio" name="'+esc(key)+'" value="'+method+'" data-chat-url="'+esc(url(phrase))+'"'+(method===selected?' checked':'')+'></label>')
 return '<fieldset class="pay-choice"><legend>Selecione a forma de pagamento</legend>'+rows.join('')+
  '<a class="sig-action payment-chat" target="_blank" rel="noopener noreferrer" href="'+esc(url(paymentChoices.find(x=>x[0]===selected)[2]))+'">Pagar agora</a>'+
  '<small>Você vai combinar o pagamento pelo WhatsApp da INSPECAR.</small></fieldset>'
}
document.addEventListener('change',e=>{
 const radio=e.target
 if(!radio.matches('.pay-choice input[data-chat-url]:checked'))return
 chatPreferences.set(radio.name,radio.value)
 radio.closest('fieldset').querySelector('.payment-chat').href=radio.dataset.chatUrl
})

function receiptUI(d,owner){
 const heading='<strong>'+esc(d.label)+' · '+money(d.value)+'</strong>'
 const notice=d.previous?'<p>Já existe uma cobrança anterior. Confira o extrato antes de confirmar e evite cobrar duas vezes.</p>':''
 if(!owner)return '<div class="sig-warn warn">'+heading+paymentSelector(d.ref,d.kind,d.value)+'</div>'
 return '<form class="sig-warn receipt" data-receipt="'+esc(d.ref)+'">'+heading+notice+'<label>Como você recebeu?<select required name="method"><option value="">Selecione</option><option value="pix">Pix</option><option value="maquineta">Maquineta</option></select></label><button type="submit" class="sig-action">Confirmar recebimento · '+money(d.value)+'</button></form>'
}
async function confirmReceipt(id,d,method){
 if(!await reviewReceipt(api,'/admin/receipt',{id,kind:d.kind,ref:d.ref,value:d.value,method}))return false
 try{localStorage.setItem('inspecar-receipt',String(Date.now()))}catch{}
 return true
}
function signedNotice(){
 return '<section class="sig-warn" role="status"><h2>Contrato assinado com sucesso!</h2><p>Sua assinatura foi registrada. Avise a INSPECAR para continuar o atendimento.</p><a class="sig-action" target="_blank" rel="noopener noreferrer" href="https://wa.me/5581920085098?text='+encodeURIComponent('Olá, INSPECAR! Assinei o contrato.')+'">Voltar ao WhatsApp</a></section>'
}
function card(c){
 const last=c.documents.filter(x=>!['validation','original'].includes(x.stage)).at(-1)
 const signing=c.next===c.role
 const seller=c.role==='seller'
 const form=signing?'<form data-sign="'+c.id+'"><div class="sig-grid">'+field('name','Nome completo de quem assina','text',c.customer||'',c.customer?'readonly':'')+field('cpf','CPF de quem assina')+(seller?field('document','CPF ou CNPJ do vendedor')+field('km','Quilometragem exibida','number','','min="0" step="1"'):'')+'</div>'+(c.plugs?'<label class="sig-check"><input type="checkbox" name="plugs">Autorizo a retirada das velas para endoscopia, somente se houver condições técnicas seguras.</label>':'')+'<label class="sig-check"><input type="checkbox" name="accept" required><span>'+esc(c.consent)+'</span></label><p><a href="/politica-de-privacidade.html" target="_blank" rel="noopener noreferrer">Política de Privacidade</a></p><button type="submit" class="sig-action">Assinar eletronicamente</button></form>':''
 const bills=c.dues.map(x=>receiptUI(x,c.role==='company')).join('')+(c.kind==='busca'&&c.verified&&!c.dues.some(x=>x.kind==='busca')?'<p>Pagamento do pacote CarHunter confirmado.</p>':'')
 return (c.role==='buyer'&&c.documents.some(x=>x.stage==='buyer')?signedNotice():'')+'<section class="sig-card" data-contract="'+c.id+'"><div class="sig-row"><h2>'+esc(c.title)+'</h2><span class="sig-status">'+(c.verified?'Assinado':signing?'Sua assinatura':'Aguardando '+(c.next==='company'?'a INSPECAR':'o cliente'))+'</span></div>'+(c.role==='buyer'?'<p>O laudo só será liberado após a quitação integral e a confirmação de conclusão pelo avaliador.</p>':'')+'<div data-sellers aria-live="polite">'+sellerPanel(c.sellers||[])+'</div>'+breakdown(c.kind,c.breakdown)+bills+'<details '+(signing?'open':'')+'><summary>Ler documento</summary><div class="sig-body">'+esc(c.body)+'</div></details><p class="sig-small">SHA-256 · '+esc(c.hash)+'</p><div class="sig-actions"><a class="sig-action secondary" href="'+url(c,'original')+'">Original em PDF</a>'+(last?'<a class="sig-action secondary" href="'+url(c,last.stage)+'">Cópia assinada</a>':'')+'</div>'+form+(c.verified?'':'<a class="sig-action secondary" href="/assinar?id='+c.id+'">Atualizar situação</a>')+'</section>'
}
function wire(rows){
 stopTracking();stopTracking=()=>{}
 document.querySelectorAll('[data-contract]').forEach(box=>{
  const c=rows.find(x=>x.id===box.dataset.contract)
  trackSellers(box,c)
  const reload=()=>location.replace(c.role!=='seller'&&c.kind!=='busca'?'/vistoria?id='+c.target:'/assinar?id='+c.id)
  const f=box.querySelector('[data-sign]')
  if(f)submitForm(f,async b=>{await digital('sign',{...b,accept:b.accept==='on',hash:c.hash,id:c.id});reload()})
  box.querySelectorAll('form[data-receipt]').forEach(f=>submitForm(f,async b=>{
   const d=c.dues.find(d=>d.ref===f.dataset.receipt)
   if(await confirmReceipt(c.id,d,b.method))location.reload()
  }))
 })
}
if(!$('visit-panel'))load().catch(e=>message(e.message))
