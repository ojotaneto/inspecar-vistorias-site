const input=document.getElementById('placa'),msg=document.getElementById('status'),assist=document.getElementById('assist'),original=assist.href;
function normalizePlate(text){
 const plate=text.trim().toUpperCase();
 return /^[A-Z]{3}[- ]?[0-9][A-Z0-9][0-9]{2}$/.test(plate)?plate.replace(/[- ]/,''):'';
}
input.addEventListener('input',()=>{
 input.removeAttribute('aria-invalid');
 msg.textContent='';
 const plate=normalizePlate(input.value);
 msg.classList.toggle('valid',!!plate);
 if(plate)msg.textContent='Placa no formato correto.';
 else if(input.value.trim().replace(/[- ]/g,'').length>=7){input.setAttribute('aria-invalid','true');msg.textContent='Use o formato ABC1234 ou ABC1D23.'}
 assist.href=plate?'https://wa.me/5581920085098?text='+encodeURIComponent('Olá! Quero consultar a placa '+plate+'.'):original;
});
document.getElementById('check').addEventListener('submit',e=>{
 e.preventDefault();
 const plate=normalizePlate(input.value);
 if(!plate){
  input.setAttribute('aria-invalid','true');
  msg.textContent='Confira a placa. Use ABC1234 ou ABC1D23.';
  input.focus();return;
 }
 input.value=plate;
 startPlate(plate)
});

const hunter=document.getElementById('huntLink');
const defaultHunter= hunter.href;
function composeHunter(){
 const model=document.getElementById('model').value.trim();
 const budget=document.getElementById('budget').value.trim();
 const lines=['Olá! Tenho interesse no CarHunter.',model && 'Procuro: '+model,budget && 'Orçamento: '+budget,'Podemos conversar sobre a busca?'];
 hunter.href=model||budget?'https://wa.me/5581920085098?text='+encodeURIComponent(lines.filter(Boolean).join('\n')):defaultHunter;
}
document.querySelectorAll('.brief input').forEach(el=>el.addEventListener('input',composeHunter));
hunter.addEventListener('click',composeHunter);

const el=id=>document.getElementById(id);
const panel=el('panel'), content=el('content');
const cash=n=>n.toLocaleString('pt-BR',{style:'currency',currency:'BRL'});
const clean=s=>String(s??'').replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('>','&gt;').replaceAll('"','&quot;');
const wa=(msg,label='Atendimento pelo WhatsApp')=>'<a class="cta" target="_blank" rel="noopener noreferrer" href="https://wa.me/5581920085098?text='+encodeURIComponent(msg)+'">'+label+'</a>';
function setMenu(open){
 el('links').classList.toggle('expanded',open)
 el('hamb').setAttribute('aria-expanded',String(open))
 el('hamb').textContent=open?'×':'☰'
}
el('hamb').onclick=()=>{
 const open=!el('links').classList.contains('expanded')
 setMenu(open)
 if(open)el('links').querySelector('a').focus({preventScroll:true})
}
document.addEventListener('focusin',e=>{if(!e.target.closest('#links,#hamb'))setMenu(false)})
const dock=document.querySelector('.dock')
const targets=[...document.querySelectorAll('section[id]')]
function track(){
 dock.classList.toggle('visible',scrollY>120)
 const active=targets.find(section=>{
  const rect=section.getBoundingClientRect()
  return rect.top<=innerHeight*.42&&rect.bottom>innerHeight*.42
 })
 for(const link of document.querySelectorAll('.dock a,#links a')){
  if(active&&link.hash==='#'+active.id)link.setAttribute('aria-current','location')
  else link.removeAttribute('aria-current')
 }
}
let scheduled=false
addEventListener('scroll',()=>{if(!scheduled){scheduled=true;requestAnimationFrame(()=>{scheduled=false;track()})}},{passive:true})
addEventListener('resize',track)
track()
document.addEventListener('click',e=>{if(!e.target.closest('#hamb'))setMenu(false)})
document.addEventListener('keydown',e=>{
 if(e.key==='Escape'&&el('links').classList.contains('expanded')){setMenu(false);el('hamb').focus()}
})
matchMedia('(max-width:960px)').addEventListener('change',()=>setMenu(false))
el('close').onclick=()=>panel.close();
panel.addEventListener('click',e=>{
 if(e.target!==panel)return
 const rect=panel.getBoundingClientRect()
 if(e.clientX<rect.left||e.clientX>rect.right||e.clientY<rect.top||e.clientY>rect.bottom)panel.close()
})
function showPanel(title,body,back=null){
 el('social').hidden=true;
 el('back').hidden=!back;el('back').onclick=back;
 el('dialogTitle').textContent=title;
 content.innerHTML='<div class="pad">'+body+'</div>';
 if(!panel.open)panel.showModal();
 panel.scrollTop=0;el('dialogTitle').focus({preventScroll:true})
}
let cars=[]
function market(filter='Todos'){
 el('filters').hidden=!cars.length
 const empty=cars.length?'<div class="empty">Nenhum carro nesta categoria.<br><button type="button" onclick="market();el(\'filters\').firstElementChild.focus()">Ver todos os veículos</button></div>':'<div class="empty"><b>Sem veículos em estoque no momento.</b><br>Conte para nós o que procura e buscamos para você.<br><a href="#carhunter">Iniciar minha busca</a></div>'
 el('inventory').innerHTML=cars.map((c,i)=>filter==='Todos'||c.category===filter?'<button class="listing" onclick="car('+i+')">'+(c.cover?'<img alt="" loading="lazy" src="/foto/'+c.cover+'">':'')+'<div class="desc"><small>Vistoriado • '+clean(c.status)+'</small><b>'+clean(c.name)+'</b><small>'+c.year+' • '+c.km.toLocaleString('pt-BR')+' km • '+clean(c.city)+'</small><span>'+realPrice(c.price)+'</span>Ver detalhes</div></button>':'').join('')||empty
 for(let b of el('filters').children)b.setAttribute('aria-pressed',b.textContent===filter)
}
if(el('filters'))el('filters').onclick=e=>{if(e.target.tagName==='BUTTON')market(e.target.textContent)}
function car(i){
 const c=cars[i]
 showPanel(c.name,'<b>'+realPrice(c.price)+' • '+clean(c.status)+'</b><p>'+clean(c.category)+' • '+c.year+' • '+c.km.toLocaleString('pt-BR')+' km • '+clean(c.city)+'</p>'+(c.photos.length?'<div class="gallery" tabindex="0" role="region" aria-label="Fotos de '+clean(c.name)+'">'+c.photos.map((id,n)=>'<img loading="lazy" src="/foto/'+id+'" alt="'+clean(c.name)+' • foto '+(n+1)+' de '+c.photos.length+'">').join('')+'</div>':'')+'<p style="white-space:pre-wrap">'+clean(c.description)+'</p>'+(c.status==='Vendido'?'<p>Veículo vendido. Não está mais disponível para compra.</p>':wa('Olá! Tenho interesse no '+c.name+' '+c.year+' da vitrine INSPECAR. Referência '+c.id.slice(0,8))))
 const gallery=content.querySelector('.gallery')
 if(gallery&&c.photos.length>1){
  gallery.insertAdjacentHTML('afterend','<div class="line galleryNav"><button class="minor">Anterior</button><small aria-live="polite">1 / '+c.photos.length+'</small><button class="minor">Próxima</button></div>')
  const nav=gallery.nextElementSibling
  const update=()=>{
   const index=Math.round(gallery.scrollLeft/gallery.clientWidth)
   nav.querySelector('small').textContent=(index+1)+' / '+c.photos.length
   nav.firstElementChild.disabled=index===0
   nav.lastElementChild.disabled=index>=c.photos.length-1
  }
  nav.firstElementChild.onclick=()=>gallery.scrollBy(-gallery.clientWidth,0)
  nav.lastElementChild.onclick=()=>gallery.scrollBy(gallery.clientWidth,0)
  gallery.onscroll=update
  update()
 }
}
const tabs={orders:['Pagamentos','Recebimentos e pedidos'],docs:['Minhas vistorias','Laudos e agendamentos'],contracts:['Meus contratos','Documentos e assinaturas'],history:['Consultas de placa','Resultados e pedidos'],learn:['Cursos','Minhas aulas'],book:['E-books','Biblioteca'],cases:['CarHunter','Minhas buscas'],help:['Dúvidas','Atendimento pelo WhatsApp'],app:['INSPEC','Em desenvolvimento']};
const realPrice=v=>v===null?'Sob consulta':cash(v/100);
let cfg,profile
async function api(path,b){
 const r=await fetch('/api/'+path,b?{method:'POST',body:JSON.stringify(b)}:{})
 const data=await r.json();if(!r.ok)throw Error(data.error)
 return data
}
window.onunhandledrejection=e=>showPanel('Não foi possível concluir','<p>'+clean(e.reason instanceof TypeError?'Confira sua conexão e tente novamente.':e.reason.message)+'</p><button class="contact" onclick="location.reload()">Atualizar</button>')
let googleLibrary,googleGeneration=0,googleChallengeQueue=Promise.resolve(),googleSizeObserver
panel.addEventListener('close',()=>googleSizeObserver?.disconnect())
function loadGoogle(){
 if(window.google?.accounts?.id)return Promise.resolve()
 if(!googleLibrary)googleLibrary=new Promise((resolve,reject)=>{
  const script=document.createElement('script')
  script.src='https://accounts.google.com/gsi/client'
  script.async=true
  script.onload=resolve
  script.onerror=()=>{script.remove();reject(Error('Google indisponível.'))}
  document.head.appendChild(script)
 }).catch(e=>{googleLibrary=null;throw e})
 return googleLibrary
}
async function googleButton(after){
 googleSizeObserver?.disconnect()
 const box=el('googleButton'),generation=++googleGeneration
 const current=()=>panel.open&&box.isConnected&&generation===googleGeneration
 try{
  await loadGoogle()
  // Serializing the nonce requests avoids an earlier modal overwriting a newer challenge cookie.
  const challenge=googleChallengeQueue.then(()=>current()?api('google/start',{isolated:true}):null)
  googleChallengeQueue=challenge.catch(()=>{})
  const result=await challenge
  if(!current()||!result)return
  const attempt=result.attempt
  window.google.accounts.id.initialize({client_id:result.clientId,nonce:result.nonce,auto_select:false,ux_mode:'popup',callback:async({credential})=>{
   if(!current())return
   try{
    const result=await api('google',{credential,attempt})
    if(['admin','inspector'].includes(result.role))return location.replace('/admin')
    await setup()
    if(current())await after()
   }catch(e){
    if(current()){
     showPanel('Acesso pelo Google','<p>'+clean(e.message)+'</p><button class="cta" id="retryGoogle">Tentar novamente</button>'+wa('Olá! Preciso de ajuda para entrar na minha conta Google.','Falar com a INSPECAR'))
     el('retryGoogle').onclick=()=>auth(after)
    }
   }
  }})
  if(!current())return
  let previousWidth=0,observer
  const render=()=>{
   if(!current()){observer?.disconnect();return}
   // Google accepts at most 400px; reserve room for its wrapper and iframe border.
   const width=Math.min(400,Math.floor(box.clientWidth)-16)
   if(width<1||width===previousWidth)return
   previousWidth=width
   box.replaceChildren()
   window.google.accounts.id.renderButton(box,{theme:'outline',type:'standard',size:'large',shape:'pill',text:'signin_with',logo_alignment:'left',locale:'pt-BR',width})
  }
  render()
  observer=new ResizeObserver(render)
  googleSizeObserver=observer
  observer.observe(box)
 }catch{
  if(!current())return
  box.textContent='Google indisponível. Tente novamente em instantes.'
  const retry=document.createElement('button')
  retry.type='button';retry.className='contact';retry.textContent='Tentar novamente'
  retry.onclick=()=>auth(after)
  box.after(retry)
 }
}
function auth(after){
 showPanel('Entrar na Inspecar','<p>Acesse ou crie sua conta com o Google.</p>'+(cfg?.google?'<div id="googleButton" role="status">Carregando Google…</div>':'<p>Login com Google indisponível. Tente novamente em instantes.</p>'+wa('Olá! Preciso de ajuda para acessar minha conta.','Preciso de ajuda')))
 if(cfg?.google)googleButton(after)
}
function products(){
 const titles={service:'Serviço',course:'Curso',ebook:'E-book',app:'Monitoramento'}
 el('extras').innerHTML=cfg.items.filter(i=>i.kind!=='base').map(i=>'<div class="sheet"><small>'+titles[i.kind]+'</small><h3>'+clean(i.title)+'</h3><b>'+realPrice(i.price)+(i.kind==='app'?' / mês':'')+'</b>'+(i.id==='placa'?'<a href="#consulta" class="contact">Consultar placa</a>':i.kind==='app'?'<button class="contact" disabled>Em desenvolvimento</button>':i.kind==='service'||i.price===null||cfg.catalog?wa('Olá! Quero informações sobre '+i.title,'Saber mais'):i.ready?'<button class="cta" data-product="'+clean(i.id)+'">Ver conteúdo</button>':'<button disabled class="contact">Em breve</button>')+'</div>').join('')
 el('extras').querySelectorAll('[data-product]').forEach(b=>b.onclick=()=>product(b.dataset.product))
}
async function setup(){
 cfg=await api('start')
 document.querySelector('.alternatives').hidden=cfg.catalog
 el('who').textContent=cfg.me?cfg.me.name.split(' ')[0]:'Minha conta'
 el('mode').hidden=cfg.live||cfg.catalog
 if(cfg.catalog){
 el('check').querySelector('button').textContent='Pedir no WhatsApp'
 el('guide').textContent='Confira a placa antes de enviar a mensagem.'
 }else el('guide').textContent='Pague por Pix e veja o resultado em Minha conta.'
 products()
}
function row(o){return '<button class="item" onclick="openOrder(\''+o.id+'\')">'+clean(o.label)+' '+clean(o.plate)+' • '+realPrice(o.value)+'<small>'+new Date(o.created).toLocaleDateString('pt-BR')+' • '+clean(o.status)+'</small></button>'}
const empty='<p class="empty">Nenhum registro até o momento.</p>'
function progressCard(v){
 const c=profile.contracts.find(c=>c.id===v.newContract)
 const signed=c?.documents.some(d=>d.stage==='buyer')
 const seller=c?.purpose||c?.sellers?.find(s=>s.visit===v.id)?.signed
 const pack=c?.kind==='busca'
 const paid=kind=>profile.orders.some(o=>o.ref===v.id&&o.kind===kind&&o.paid)
 const deposit=paid(pack?'deslocamento':'sinal'),balance=paid('saldo')
 const finished=['Realizada','Liberada'].includes(v.status)
 const flags=[true,signed,...(c?.purpose?[]:[seller]),deposit,v.verified,!!v.reportStatus,finished,...(pack?[]:[balance]),!!v.report]
 const done=flags.filter(Boolean).length
 const state=v.report?'Laudo disponível':!signed?'Aguardando sua assinatura':!seller?'Aguardando assinatura do vendedor':!c?.verified?'Aguardando assinatura da INSPECAR':!deposit?'Aguardando confirmação do pagamento inicial':finished?(balance||pack?'Aguardando entrega do laudo':'Aguardando confirmação do saldo'):v.reportStatus||'Vistoria liberada'
 return '<div class="sheet"><b>'+clean(v.plate)+' · '+clean(v.day.split('-').reverse().join('/'))+'</b><p>'+clean(state)+'</p><progress aria-label="Progresso da vistoria" max="'+flags.length+'" value="'+done+'" style="width:100%;accent-color:#e85d25"></progress><small>'+done+' de '+flags.length+' etapas concluídas</small><a class="contact" href="/vistoria?id='+encodeURIComponent(v.id)+'">Acompanhar vistoria</a></div>'
}
async function account(page='home'){
 if(!cfg)await setup()
 if(!cfg.me)return auth(()=>account(page))
 if(['admin','inspector'].includes(cfg.me.role)){location.href='/admin';return}
 profile=await api('me')
 if(cfg.me.role==='seller')return location.href='/assinar'
 if(page==='home'){
 const active=profile.visits.find(v=>v.digital&&!v.report&&v.status!=='Liberada')
 showPanel('Olá, '+cfg.me.name+'!',(active?progressCard(active):'')+'<div class="portal">'+Object.entries(tabs).map(([id,[name,sub]])=>'<button data-page="'+id+'">'+name+'<small>'+sub+'</small></button>').join('')+'</div><button class="contact" id="out">Sair da conta</button>')
 content.querySelectorAll('[data-page]').forEach(b=>b.onclick=()=>account(b.dataset.page))
 el('out').onclick=async()=>{await api('out',{});location.reload()};return
 }
 const show=html=>showPanel(tabs[page][0],html,()=>account())
 const placeholder=(text,target,label)=>'<p class="empty">'+text+'</p>'+(target?'<a class="contact" href="#'+target+'" onclick="panel.close()">'+label+'</a>':'')
 if(page==='orders')show(profile.orders.map(row).join('')||placeholder('Seus pedidos e pagamentos aparecerão aqui.'))
 if(page==='history')show((profile.orders.filter(x=>x.kind==='placa').map(row).join('')||placeholder('Nenhuma consulta de placa nesta conta.'))+'<button class="cta" onclick="panel.close();location.hash=\'consulta\'">Consultar placa</button>')
 if(page==='cases')show(profile.cases.map(c=>'<div class="sheet">'+clean(c.wish)+'<small>'+clean(c.step)+'</small></div>').join('')||placeholder('Você ainda não iniciou uma busca.','carhunter','Conhecer o CarHunter'))
 if(page==='contracts')show((profile.contracts||[]).map(c=>'<div class="sheet"><b>'+clean(c.title)+'</b>'+(c.sellers||[]).map(x=>'<p>'+clean(x.plate)+' · '+(x.signed?'Autorização assinada pelo vendedor':'Aguardando assinatura do vendedor')+'</p>').join('')+'<p>'+(c.verified?'Assinaturas conferidas':'Aguardando assinatura ou conferência')+'</p><a class="contact" href="'+(c.digital&&c.role==='buyer'&&c.kind!=='busca'?'/vistoria?id='+encodeURIComponent(c.target):'/assinar?id='+encodeURIComponent(c.id))+'">'+(c.digital&&c.kind!=='busca'?'Acompanhar vistoria':'Abrir contrato')+'</a></div>').join('')||placeholder('Seus contratos emitidos aparecerão aqui.'))
 if(page==='docs')show('<p class="sheet">O laudo só será liberado após pagamento integral e confirmação de finalização da vistoria pelo avaliador.</p>'+ (profile.visits.map(v=>v.digital?progressCard(v):'<div class="sheet"><b>'+clean(v.plate)+' • '+v.day.split('-').reverse().join('/')+'</b><p>'+v.status+'</p>'+(v.newContract?'<a class="contact" href="/assinar?id='+encodeURIComponent(v.newContract)+'">'+(v.status==='Realizada'&&v.paymentPending?'Consultar contrato · Aguardando confirmação do saldo':'Contrato e documentos')+'</a>':v.contract?'<button class="contact" onclick="contractView(\''+v.id+'\')">Contrato e documentos</button>':'')+(v.report?'<a class="contact" target="_blank" href="/file/'+v.report+'">Ver laudo PDF</a>':'')+(v.video?'<a class="contact" target="_blank" rel="noopener noreferrer" href="'+clean(v.video)+'">Assistir à vistoria no YouTube</a>':'')+'</div>').join('')||placeholder('Aqui você acompanha suas vistorias e acessa os laudos liberados.','servicos','Comparar vistorias')))
 if(page==='learn'||page==='book')show(cfg.items.filter(i=>i.kind===(page==='learn'?'course':'ebook')).map(i=>'<button class="item" onclick="product(\''+i.id+'\')">'+clean(i.title)+'<small>'+(profile.available.includes(i.id)?'Abrir':!i.ready?'Em breve':realPrice(i.price))+'</small></button>').join('')||empty)

 if(page==='help'){
 show('<details><summary>O CarHunter tem limite de vistorias?</summary><p>Não. Todas são completas e ilimitadas durante a busca contratada.</p></details><details><summary>Quando recebo o laudo?</summary><p>Depois que o vistoriador confirmar o término e você quitar o saldo.</p></details><form class="pad" id="helpForm"><label>Sua dúvida<textarea id="doubt" maxlength="700" required placeholder="O que você gostaria de saber?"></textarea></label><button class="cta">Continuar no WhatsApp</button></form>');
 el('helpForm').onsubmit=e=>{e.preventDefault();if(el('doubt').value.trim())window.open('https://wa.me/5581920085098?text='+encodeURIComponent('Olá! '+el('doubt').value.trim()),'_blank','noopener,noreferrer')}
 }
 if(page==='app')show('<div class="label">Em desenvolvimento</div><h3>Monitoramento do veículo</h3><p>O app INSPEC ainda não foi lançado. Veja um exemplo do painel com o carro ligado.</p><div class="sheet">Rotação do motor <b>850 rpm</b></div><div class="sheet">Temperatura do motor <b>89 °C</b></div><div class="sheet">Tensão da bateria <b>13,9 V</b></div><small>Dados simulados. Nenhum carro conectado.</small>'+wa('Olá! Gostaria de saber quando o app INSPEC estiver disponível.','Pedir aviso de lançamento'))
}
async function product(id){
 if(!cfg)await setup()
 if(!cfg.me)return auth(()=>product(id))
 profile=await api('me')
 const i=cfg.items.find(x=>x.id===id),files=profile.files.filter(f=>f.parent===id)
 let body=''
 if(profile.available.includes(id))body=files.map(f=>'<div class="sheet"><b>'+clean(f.title)+'</b>'+(f.mime.startsWith('video')?'<video playsinline controls preload="metadata" style="width:100%;display:block;margin-top:15px" src="/file/'+f.id+'"></video>':'<a class="contact" href="/file/'+f.id+'" target="_blank">Abrir PDF</a>')+'</div>').join('')||empty
 else if(i.ready&&i.price>0&&!cfg.catalog)body='<p>'+realPrice(i.price)+' • Acesso após o pagamento</p><button id="buyNow" class="cta">Gerar Pix</button>'
 else body='<p>Conteúdo indisponível para compra.</p>'
 showPanel(i.title,body,()=>account())
 if(el('buyNow'))el('buyNow').onclick=()=>buy(id,'')
}
async function startPlate(p){
 if(!cfg)await setup()
 if(cfg?.catalog){window.open('https://wa.me/5581920085098?text='+encodeURIComponent('Olá! Quero consultar a placa '+p+'.'),'_blank','noopener,noreferrer');return}
 if(!cfg.me)return auth(()=>startPlate(p))
 const i=cfg.items.find(x=>x.id==='placa')
 showPanel('Consultar '+p,'<p>Confirme a placa antes de gerar a cobrança de '+realPrice(i.price)+'. O resultado ficará em Minha conta.</p><button class="cta" id="buyNow">Gerar Pix</button>')
 el('buyNow').onclick=()=>buy(i.id,p)
}
async function buy(id,plate){
 el('buyNow').disabled=true;el('buyNow').textContent='Gerando Pix…'
 displayOrder(await api('buy',{id,plate,expected:cfg.items.find(i=>i.id===id).price}))
}
async function openOrder(id){
 const o=(await api('me')).orders.find(x=>x.id===id)
 displayOrder(o)
}
function displayOrder(o){
 let body='<p>'+clean(o.plate)+' • '+realPrice(o.value)+' • '+clean(o.status)+'</p><small>Pedido '+o.id+'</small>'
 if(['sinal','saldo','busca','deslocamento'].includes(o.kind))body+='<p>'+(o.paid?'Recebimento confirmado pela INSPECAR'+(o.method?' · '+clean(o.method):''):'Aguardando confirmação da INSPECAR.')+'</p>'
 else if(!o.paid&&cfg.catalog)body+=wa('Olá! Preciso de ajuda com meu pedido.')
 else if(!o.paid&&o.status!=='expirada'){
 if(o.cardUrl&&!o.paid)body+='<a class="contact" href="'+clean(o.cardUrl)+'">Mercado Pago · '+realPrice(o.cardTotal)+'</a>'
 if(o.pix&&cfg.live)body+='<label>Pix Copia e Cola<textarea readonly id="pix">'+clean(o.pix)+'</textarea></label><button class="contact" id="copy">Copiar Pix</button>'
 body+='<button id="verify" class="cta">'+(cfg.live?'Verificar pagamento':'Simular pagamento • teste')+'</button>'
 }else if(o.result){
 body+='<small>Resumo dos campos retornados. Dados ausentes não significam ausência de ocorrências.</small>'+Object.entries(JSON.parse(o.result)).map(([k,v])=>'<div class="sheet"><b>'+clean(k)+'</b><p>'+clean(v)+'</p></div>').join('')+'<button class="contact" onclick="window.print()">Salvar em PDF</button>'
 }else if(o.paid&&o.kind==='produto')body+='<button class="cta" onclick="product(\''+o.ref+'\')">Abrir conteúdo</button>'
 else if(o.status==='revisão')body+='<p>Pagamento recebido. A consulta precisa de revisão. Não pague novamente.</p>'+wa('Preciso de ajuda com o pedido '+o.id)
 else if(o.status==='consultando')body+='<button class="contact" onclick="openOrder(\''+o.id+'\')">Atualizar resultado</button>'
 showPanel(o.label,body,()=>account('orders'))
 if(el('copy'))el('copy').onclick=async()=>{el('pix').select();try{await navigator.clipboard.writeText(o.pix);el('copy').textContent='Copiado'}catch{el('copy').textContent='Use Ctrl+C para copiar'}}
 if(el('verify'))el('verify').onclick=async()=>{el('verify').disabled=true;el('verify').textContent='Verificando…';const order=await api('check',{id:o.id,simulate:!cfg.live});if(panel.open&&el('verify'))displayOrder(order)}
}

async function stock(){
 if(!el('inventory'))return
 try{cars=await api('listings');market()}
 catch{el('inventory').innerHTML='<div class="empty">Não foi possível carregar o estoque. <button onclick="stock()">Tentar de novo</button></div>'}
}
stock()
setup().then(()=>{if(new URLSearchParams(location.search).get('minhas')==='vistorias')return account('docs')}).catch(()=>{el('extras').innerHTML='<div class="empty">Não foi possível carregar os produtos. <button onclick="setup()">Tentar de novo</button></div>'})

async function contractView(id){
 if(!cfg?.me)return auth(()=>contractView(id))
 if(cfg.me.role!=='client')return location.replace('/admin')
 profile=await api('me')
 const v=profile.visits.find(x=>x.id===id&&x.contract)
 if(!v)return account('docs')
 const base='/api/laudos/document?id='+encodeURIComponent(id)+'&kind='
 showPanel('Contrato • '+v.plate,'<p>'+(v.verified?'Documentação conferida pela INSPECAR.':'Aguardando o contrato assinado e a conferência dos documentos pela INSPECAR.')+'</p><a class="contact" href="'+base+'original">Baixar contrato original (PDF)</a><a class="contact" href="https://assinador.iti.br/" target="_blank" rel="noopener noreferrer">Assinar pelo Gov.br</a><p>Use conta prata ou ouro. O cliente, a loja/vendedor e a INSPECAR devem assinar o mesmo PDF, preservando todas as assinaturas. Não imprima nem reconverta o arquivo.</p>'+(v.signed?'<a class="contact" href="'+base+'signed">Baixar PDF enviado</a>':'')+(!v.verified?'<form id="signedForm"><label>PDF final assinado<input type="file" required accept="application/pdf,.pdf" name="file"></label><button class="cta">Enviar PDF para conferência</button><p id="contractMsg" role="status"></p></form>':''),()=>account('docs'))
 const f=el('signedForm')
 if(f)f.onsubmit=async e=>{e.preventDefault();const file=f.elements.file.files[0],button=f.querySelector('button');button.disabled=true;try{const res=await fetch(base+'signed',{method:'POST',body:file});const j=await res.json();if(!res.ok)throw Error(j.error);await contractView(id)}catch(err){el('contractMsg').textContent=err.message;button.disabled=false}}
}
const linkedContract=new URLSearchParams(location.search).get('contrato')
if(linkedContract&&/^[a-f0-9-]{36}$/.test(linkedContract))setup().then(()=>contractView(linkedContract)).catch(()=>{})
