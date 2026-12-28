const $=s=>document.getElementById(s),esc=v=>String(v??'').replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('>','&gt;').replaceAll('"','&quot;'),br=n=>n==null?'Sob consulta':(n/100).toLocaleString('pt-BR',{style:'currency',currency:'BRL'}),date=t=>new Date(t).toLocaleDateString('pt-BR',{timeZone:'America/Recife'}),today=()=>new Date().toLocaleDateString('sv-SE',{timeZone:'America/Recife'})
const names={main:'Visão geral',listings:'Veículos à venda',clients:'Clientes',visits:'Vistorias',models:'Cadastrar modelos',cases:'CarHunter',orders:'Faturamento',prices:'Preços',library:'Cursos e e-books'}
const icons={
 main:'M3 3h7v7H3zM14 3h7v7h-7zM3 14h7v7H3zM14 14h7v7h-7z',
 listings:'M3 18v-6l3-7h12l3 7v6H3Zm0-7h18M6 15h2m8 0h2M5 18v2m14-2v2',
 clients:'M16 8a4 4 0 1 1-8 0 4 4 0 1 1 8 0ZM4 21a8 7 0 0 1 16 0',
 models:'M3 4v10q0 4 4 4h14m-5-5 5 5-5 5',
 visits:'M5 5h14v16H5zM9 3h6v4H9zM8 14l3 3 5-6',
 cases:'M18 10A7 7 0 1 1 4 10a7 7 0 1 1 14 0Zm-2 5 6 6',
 orders:'M3 4v17h18M8 17v-5m5 5V5m5 12V9',
 prices:'M3 3h9l9 9-9 9-9-9zM8 8h1',
 library:'M3 4h5q4 0 4 3 0-3 4-3h5v15h-6l-3 2-3-2H3zM12 7v14'
}
let D,tab='main',selected='',timer
function tell(s){$('error').textContent=s;clearTimeout(timer);timer=setTimeout(()=>$('error').textContent='',6500)}
async function req(url,data,file){
 const r=await fetch(url,data||file?{method:'POST',body:file||JSON.stringify(data)}:{})
 if(r.status===401||r.status===403||r.status===404){
  const current=await (await fetch('/api/start')).json()
  if(current.me?.role!=='admin'){location.reload();throw Error('Página não encontrada')}
 }
 const j=await r.json();if(!r.ok)throw Error(j.error);return j
}
window.onunhandledrejection=e=>{
 tell(e.reason.message)
 if(!D)$('page').innerHTML='<h1>Dados indisponíveis</h1><button class="cta" onclick="go()">Tentar novamente</button>'
}
const client=id=>esc(D.clients.find(x=>x.id===id)?.name),prod=id=>esc(D.items.find(x=>x.id===id)?.title)
const button=(s,fn)=>'<button class="minor" type="button" onclick="'+fn+'">'+s+'</button>'
const toggle=$('adminToggle')
const menu=open=>toggle.setAttribute('aria-expanded',String(open))
toggle.onclick=()=>menu(toggle.getAttribute('aria-expanded')!=='true')
document.addEventListener('click',e=>{if(!e.target.closest('#adminToggle'))menu(false)})
document.addEventListener('keydown',e=>{
 if(e.key==='Escape'&&toggle.getAttribute('aria-expanded')==='true'){menu(false);toggle.focus()}
})
matchMedia('(max-width:1100px)').addEventListener('change',()=>menu(false))
function table(titles,rows){
 if(!rows.length)return '<p class="empty">Nenhum registro nesta seleção.</p>'
 const labels=titles.split('|').map(t=>t||'Ações')
 const head=labels.map(t=>'<th scope="col">'+t+'</th>').join('')
 const body=rows.map(row=>'<tr>'+row.map((c,i)=>'<td data-title="'+labels[i]+'"><div class="value">'+c+'</div></td>').join('')+'</tr>').join('')
 return '<div class="table"><table><thead><tr>'+head+'</tr></thead><tbody>'+body+'</tbody></table></div>'
}
const metrics=items=>'<div class="metrics">'+items.map(([t,v])=>'<div class="metric"><div class="muted">'+t+'</div><b>'+v+'</b></div>').join('')+'</div>'
const inp=(k,t,v='',type='text',attr='required')=>'<label>'+t+'<input name="'+k+'" type="'+type+'" '+(type==='number'?'inputmode="'+(['year','km'].includes(k)?'numeric':'decimal')+'" ':'')+'value="'+esc(v)+'" '+attr+'></label>'
const price=(k,t,n,opt=false)=>inp(k,t+' (R$)',n==null?'':(n/100).toFixed(2),'number','min="0" step=".01" '+(opt?'':'required'))
const select=(k,t,opts,v)=>'<label>'+t+'<select required name="'+k+'">'+opts.map(a=>{const [key,label]=Array.isArray(a)?a:[a,a];return '<option value="'+esc(key)+'" '+(key===v?'selected':'')+'>'+esc(label)+'</option>'}).join('')+'</select></label>'
const users=(v)=>select('user','Cliente',[['','Selecione'],...D.clients.filter(x=>!v||x.id===v).map(x=>[x.id,x.name+' • '+x.email])],v)
const form=(path,body,label='Salvar',id='')=>'<form data-path="'+path+'" data-id="'+id+'">'+body+'<button class="cta">'+label+'</button></form>'
let generation=0
async function go(t=tab,id=''){
 const changed=tab!==t||selected!==id
 const page=$('page')
 const version=++generation
 page.setAttribute('aria-busy','true')
 try{
 const session=await req('/api/start')

 if(session.me?.role!=='admin')return location.reload()
 const result=await req(['clients','main'].includes(t)?'/admin/data?view='+t:'/admin/data')
 if(version!==generation)return
 D=result;tab=t;selected=id
 $('adminNav').innerHTML=Object.entries(names).map(([id,n])=>'<button class="'+(id===t?'on':'')+'" onclick="go(\''+id+'\')">'+n+'</button>').join('')+'<a href="/laudos">Laudos, contratos e equipe</a><a target="_blank" href="/">Abrir site</a><button onclick="logout()">Sair</button>'
 document.title=names[t]+' | Inspecar'
 $('page').innerHTML='<div class="line"><div class="label">'+(D.live||D.catalog?'Vistorias e CarHunter • confirmação manual':'Simulação • sem dinheiro real')+'</div>'+button('Atualizar','go(tab,selected)')+'</div><h1>'+names[t]+'</h1><div id="view"></div>'
 for(const [i,key] of Object.keys(names).entries()){
  const link=$('adminNav').children[i]
  link.insertAdjacentHTML('afterbegin','<svg aria-hidden="true" viewBox="0 0 24 24"><path d="'+icons[key]+'"/></svg>')
  if(key==='models')link.classList.add('models-link')
  if(key===tab)link.setAttribute('aria-current','page')
 }
 render()
 if(changed){window.scrollTo({top:0,behavior:'instant'});$('page').querySelector('h1').tabIndex=-1;$('page').querySelector('h1').focus({preventScroll:true})}
 }finally{if(version===generation)page.removeAttribute('aria-busy')}
}
async function logout(){await req('/api/out',{});location.replace('/')}
function sum(list){return br(list.reduce((s,x)=>s+x.value,0))}
function internalName(id,user){
 const v=D.internal.find(x=>x.visit===id)
 return v?esc(v.name||'Uso interno'):client(user)
}
function orderTable(rows){
 return table('Data|Cliente|Descrição|Valor|Situação|Ações',rows.map(o=>[date(o.created),internalName(o.ref,o.user),esc(o.label)+' '+esc(o.plate)+'<small>'+o.id+'</small>',br(o.value),esc(o.status)+(o.method?' · '+esc(o.method):'')+(o.paid?'<small>Recebido em '+date(o.paid)+'</small>':''),o.kind==='avulsa'?'<a class="minor" href="/vistoria?id='+esc(o.ref)+'">Gerenciar</a>':o.paid||['sinal','saldo','busca','deslocamento'].includes(o.kind)?'<span class="blankAction">—</span>':button('Verificar',"verify('"+o.id+"')")]))
}
async function verify(id){await req('/api/check',{id});await go(tab,selected)}
function render(){
 const v=$('view'),paid=D.orders.filter(o=>o.paid),vis=D.visits.filter(x=>x.status!=='Agendada')
 if(tab==='models')return VehicleModels.register(v,req)
 if(tab==='main'){
 v.innerHTML='<div class="shortcuts">'+button('Nova vistoria',"go('visits')")+button('Cadastrar veículo',"go('listings')")+'<a class="minor" href="/contratos-admin">Nova busca</a>'+'</div>'+metrics([['Recebido no mês',br(D.stats.income)],['Clientes',D.stats.clients],['Vistorias realizadas',D.stats.completed],['Buscas ativas',D.stats.searches]])+'<h2>Últimos pagamentos e pedidos</h2>'+orderTable(D.orders.slice(0,8))+'<h2>Próximas vistorias</h2>'+visitTable(D.visits.filter(x=>x.status==='Agendada').reverse());return
 }
 if(tab==='orders'){
 v.innerHTML='<form id="period">'+inp('from','De',today().slice(0,8)+'01','date')+inp('to','Até',today(),'date')+'<button class="cta">Filtrar</button></form><p>Recebimentos brutos pela data de confirmação. Pendências pela data de criação. Sem deduzir taxas ou estornos.</p><div id="ledger"></div>'
 $('period').onsubmit=e=>{e?.preventDefault();const {from,to}=Object.fromEntries(new FormData($('period'))),rows=D.orders.filter(o=>{const d=date(o.paid||o.created).split('/').reverse().join('-');return from<=d&&d<=to}),p=rows.filter(o=>o.paid)
 $('ledger').innerHTML=metrics([['Recebido',sum(p)],['Pendente',sum(rows.filter(x=>!x.paid&&x.status!=='expirada'))],['Consultas',sum(p.filter(x=>x.kind==='placa'))],['CarHunter',sum(p.filter(x=>x.kind==='busca'))],['Vistorias',sum(p.filter(x=>['saldo','sinal','deslocamento','avulsa'].includes(x.kind)))],['Produtos',sum(p.filter(x=>x.kind==='produto'))]])+orderTable(rows)}
 $('period').onsubmit();return
 }
 if(tab==='listings'){
 const x=D.listings.find(c=>c.id===selected)||{}
 v.innerHTML='<div class="sheet"><div class="line"><div><h2>Loja de carros</h2><p id="storeStatus">'+(D.storeEnabled?'Ativada — visível no site.':'Desativada — oculta no site.')+'</p></div><button class="minor" type="button" id="storeToggle" onclick="toggleStore()">'+(D.storeEnabled?'Desativar loja de carros':'Ativar loja de carros')+'</button></div><p>O estoque e as fotos ficam salvos, mesmo com a loja desativada.</p></div><div class="line"><h2>'+(x.id?'Editar veículo':'Novo veículo')+'</h2>'+button('Novo cadastro',"go('listings')")+'</div><p>Somente sua conta gerencia a vitrine. Salve como rascunho para adicionar fotos antes de publicar.</p>'+
 form('/admin/listing',inp('name','Marca, modelo e versão',x.name)+inp('year','Ano',x.year,'number')+inp('km','Quilometragem',x.km,'number')+price('price','Preço',x.price)+inp('city','Cidade',x.city||'Recife')+select('category','Tipo',['Sedã','SUV','Hatch','Picape','Outro'],x.category)+select('status','Situação',['Rascunho','Disponível','Reservado','Vendido','Arquivado','Pausado'],x.status)+'<label><input name="checked" type="checkbox" '+(x.checked?'checked':'')+'> Confirmei a vistoria da Inspecar</label><label class="full">Descrição pública e resumo da vistoria, sem dados pessoais<textarea name="description" maxlength="1800" required>'+esc(x.description)+'</textarea></label>','Salvar veículo',x.id)
 if(x.id){
 v.innerHTML+='<h2>Fotos de '+esc(x.name)+'</h2><p>A foto mais recente é a capa. Use fotos sem placas ou dados pessoais.</p>'+form('/admin/listing/photo','<label>JPEG, PNG ou WebP até 32 MB<input required type="file" name="file" accept="image/jpeg,image/png,image/webp"></label>','Enviar foto',x.id)+'<div class="layout">'+x.photos.map(photo=>'<div><img loading="lazy" alt="Foto do veículo" src="/foto/'+photo+'">'+button('Remover foto',"removePhoto('"+x.id+"','"+photo+"')")+'</div>').join('')+'</div>'
 }
 v.innerHTML+='<h2>Estoque</h2>'+table('Veículo|Ano|Preço|Situação|Fotos|',D.listings.map(c=>[esc(c.name),c.year,br(c.price),c.status,c.photos.length,listingActions(c)]))
 return
 }
 if(tab==='clients'){
  v.innerHTML='<button class="cta" type="button" id="add-contact" aria-controls="contact-form" aria-expanded="false">Cadastrar cliente avulso</button>'+
   '<div id="contact-form" hidden style="margin:16px 0">'+form('/admin/cliente-avulso',
    inp('name','Nome','','text','required maxlength="150" autocomplete="off"')+
    inp('phone','Telefone com DDD','','tel','required maxlength="32" autocomplete="off"')+
    inp('cpf','CPF (opcional)','','text','inputmode="numeric" maxlength="18" autocomplete="off"')+
    inp('email','E-mail (opcional)','','email','maxlength="200" autocomplete="off"'),'Salvar cliente')+'</div>'+
   '<input style="display:block;margin:20px 0 12px" id="search" type="search" aria-label="Buscar cliente" placeholder="Buscar por nome, telefone ou e-mail"><div id="list"></div><h2>Vendedores cadastrados</h2>'+
   table('Nome|E-mail Google|Cadastro',(D.sellers||[]).map(x=>[esc(x.name),esc(x.email),date(x.created)]))
  const formBox=$('contact-form')
  $('add-contact').onclick=e=>{
   formBox.hidden=!formBox.hidden
   e.currentTarget.setAttribute('aria-expanded',String(!formBox.hidden))
   if(!formBox.hidden)formBox.querySelector('input').focus()
  }
  browseContacts($('search'),$('list'))
  return
 }
 if(tab==='prices'||tab==='library'){
 const library=tab==='library'
 const list=D.items.filter(i=>library?['course','ebook'].includes(i.kind):true)
 v.innerHTML='<p>Alterações valem para novos pedidos. Preço vazio indica sob consulta. O app permanece desativado.</p>'+form('/admin/item',select('kind','Categoria',library?[['course','Curso'],['ebook','E-book']]:[['service','Outro serviço']])+inp('title','Nome')+price('price','Preço',null,true)+'<label><input name="published" type="checkbox" checked> Publicar</label>','Adicionar')+list.map(i=>i.id==='sinal'?'<div class="panel"><h3>Sinal de reserva</h3>R$ 80,00 · fixo no contrato</div>':'<div class="panel"><h3>'+esc(i.title)+'</h3>'+form('/admin/item',(i.kind==='base'||i.id==='placa'?'':inp('title','Nome',i.title))+price('price','Preço',i.price,i.kind!=='base'&&i.id!=='placa')+(i.kind==='base'||i.id==='placa'?'':'<label><input name="published" type="checkbox" '+(i.published?'checked':'')+'> Publicar</label>'),'Salvar preço',i.id)+(library?fileList(i.id)+upload(i.id,i.kind==='course'?'lesson':'ebook'):'')+'</div>').join('');return
 }
 if(tab==='visits'){
 const x=D.visits.find(x=>x.id===selected)||{}
 if(!x.id){v.innerHTML='<h2>Nova vistoria</h2><p>Envie o link para o cliente preencher os dados e assinar o contrato.</p><div style="display:flex;flex-wrap:wrap;gap:12px;margin-top:16px"><a class="cta" href="/contratos-admin">Criar link de contratação</a><button class="cta" type="button" id="new-internal" aria-expanded="false" aria-controls="internal-form">Nova vistoria avulsa</button></div><div hidden class="panel" id="internal-form"></div>'+((D.pendingVisits||[]).length?'<h2>Links em andamento</h2>'+table('Data|Serviço|Situação|',D.pendingVisits.map(x=>[x.day?x.day.split('-').reverse().join('/'):'A definir',x.kind==='visita'?'CarHunter':prod(x.kind),'Link criado · #'+esc(x.id.slice(0,8)),'<a class="minor" href="/vistoria?id='+encodeURIComponent(x.id)+'">Gerenciar</a>'])):'')+'<h2>Vistorias</h2>'+visitTable(D.visits);internalForm();return}
 v.innerHTML='<h2>'+(x.id?'Editar vistoria':'Nova vistoria')+'</h2>'+(x.id?'<a class="minor" href="/contratos-admin?target='+encodeURIComponent(x.id)+'">Contratos e assinaturas</a>':'')+form('/admin/visit',users(x.user)+inp('plate','Placa',x.plate)+select('service','Serviço',[['cautelar','Cautelar'],['completa','Mecânica']],x.service)+inp('day','Data',x.day||today(),'date')+select('status','Situação',x.status==='Realizada'?['Realizada']:['Agendada'],x.status)+'<label>Vínculo<select name="caseId"><option value="">Avulsa</option>'+D.cases.map(c=>'<option value="'+c.id+'" '+(x.caseId===c.id?'selected':'')+'>'+client(c.user)+' • '+esc(c.wish)+'</option>').join('')+'</select></label>'+inp('notes','Observações',x.notes,'text',''),'Salvar vistoria',x.id)+visitTable(D.visits)
 if(x.id&&x.status!=='Liberada'){
 const orders=D.orders.filter(o=>o.ref===x.id&&o.status!=='expirada')
 v.innerHTML+='<h2>'+esc(x.plate)+' • '+client(x.user)+'</h2>'+fileList(x.id)+'<a class="minor" href="/laudos?vistoria='+x.id+'">Gerenciar contrato e laudo</a>'+ (x.status==='Realizada'&&!x.report?upload(x.id,'report'):'')
 if(D.digital.includes(x.id)){
  v.innerHTML+=orderTable(orders)
  if(x.service==='completa')v.innerHTML+='<div class="panel"><h3>Histórico pela placa</h3><p>Usa a consulta abatida ou realiza a consulta incluída pela INSPECAR, sem cobrar o cliente.</p>'+button('Consultar ou ver resultado',"includedLookup('"+x.id+"')")+'<div id="included"></div></div>'
 }
 else if(!x.caseId){
 if(!orders.some(o=>o.kind==='sinal'&&o.paid)&&x.status==='Agendada')v.innerHTML+=form('/admin/bill',hidden(x.user,x.id,'sinal')+select('credit','Consulta a descontar',[['nenhuma','Sem consulta anterior'],...D.orders.filter(o=>x.service==='completa'&&o.user===x.user&&o.plate===x.plate&&o.status==='concluída').map(o=>[o.id,date(o.created)+' • '+br(o.value)])])+'<p>O valor da taxa segue o contrato emitido.</p>'+inp('proof','Referência do aceite do contrato')+'<label><input type="checkbox" name="accepted" required> Aceite já coletado</label>','Confirmar recebimento da reserva')
 if(x.status==='Realizada'&&!orders.some(o=>o.kind==='saldo'&&o.paid))v.innerHTML+=form('/admin/bill',hidden(x.user,x.id,'saldo'),'Confirmar recebimento do saldo')
 v.innerHTML+=orderTable(orders)}
 if(x.status==='Realizada')v.innerHTML+=form('/admin/release','','Liberar laudo após quitação',x.id)
 }
 return
 }
 const c=D.cases.find(x=>x.id===selected)||{}
 v.innerHTML='<p>Cadastre manualmente oportunidades da OLX e do Facebook Marketplace. Busca automática por IA prevista para uma próxima versão.</p>'+form('/admin/case',users(c.user)+inp('wish','Modelo e critérios',c.wish)+price('budget','Orçamento',c.budget)+select('step','Etapa',['Em busca','Em vistoria','Negociação','Entregue','Cancelada'],c.step)+inp('next','Próxima ação',c.next,'text',''),'Salvar busca',c.id)+table('Cliente|Busca|Orçamento|Etapa|Próxima ação|Vistorias|',D.cases.map(x=>[client(x.user),esc(x.wish),br(x.budget),esc(x.step),esc(x.next),vis.filter(y=>y.caseId===x.id).length,button('Gerenciar',"go('cases','"+x.id+"')")]))
 if(c.id){
 if(D.digital.includes(c.id)&&!D.orders.some(o=>o.kind==='busca'&&o.ref===c.id&&o.paid))v.innerHTML+='<a class="cta" href="/contratos-admin?target='+encodeURIComponent(c.id)+'">Assinaturas e recebimento do CarHunter</a>'
 v.innerHTML+='<h2>'+client(c.user)+' • '+esc(c.wish)+'</h2><a class="minor" href="/contratos-admin?target='+encodeURIComponent(c.id)+'">Contrato CarHunter</a>'+ (D.digital.includes(c.id)||D.orders.some(o=>o.ref===c.id&&o.paid)?orderTable(D.orders.filter(o=>o.ref===c.id)):form('/admin/bill',hidden(c.user,c.id,'busca'),'Confirmar recebimento do CarHunter'))+'<h2>Veículos da busca</h2>'+[{},...D.cars.filter(x=>x.caseId===c.id)].map(a=>form('/admin/car','<input type="hidden" name="caseId" value="'+c.id+'">'+inp('name','Veículo',a.name)+price('price','Preço',a.price)+inp('link','Link do anúncio',a.link,'url','')+select('status','Situação',['Selecionado','Descartado','Agendado','Vistoriado','Aprovado','Reprovado','Comprado'],a.status)+inp('notes','Notas ou motivo',a.notes,'text','')+(a.link?'<a href="'+esc(a.link)+'" target="_blank" rel="noopener noreferrer">Abrir anúncio</a>':''),a.id?'Atualizar':'Adicionar veículo',a.id)).join('')+visitTable(D.visits.filter(x=>x.caseId===c.id))
 }
}
function hidden(user,ref,kind){return select('method','Forma de recebimento',[['','Selecione'],['pix','Pix'],['maquineta','Maquineta']])+'<input type="hidden" name="user" value="'+user+'"><input type="hidden" name="ref" value="'+ref+'"><input type="hidden" name="kind" value="'+kind+'">'}
function visitTable(rows){return table('Data|Cliente|Placa|Serviço|Situação|',rows.map(x=>[x.day.split('-').reverse().join('/'),internalName(x.id,x.user),esc(x.plate),D.internal.some(i=>i.visit===x.id)?'Avulsa · '+prod(x.service):x.caseId?'CarHunter':prod(x.service),x.status,D.internal.some(i=>i.visit===x.id)||D.digital.includes(x.id)?'<a class="minor" href="/vistoria?id='+encodeURIComponent(x.id)+'">Gerenciar</a>':x.status==='Liberada'?'Concluída':button('Gerenciar',"go('visits','"+x.id+"')")]))}
function fileList(id){return D.files.filter(x=>x.parent===id).map(x=>'<a class="minor" href="/file/'+x.id+'" target="_blank">'+esc(x.title)+'</a>').join(' ')}
function upload(id,type){return form('/admin/upload',inp('title',type==='lesson'?'Nome da aula':'Título do PDF')+'<label>Arquivo de até 1 GB<input required name="file" type="file" accept="'+(type==='lesson'?'.pdf,.webm,.mp4':'.pdf')+'"></label><input type="hidden" name="parent" value="'+id+'"><input type="hidden" name="type" value="'+type+'">','Enviar arquivo')}
document.addEventListener('submit',async e=>{
 const f=e.target,path=f.dataset.path;if(!path)return;e.preventDefault()
 if(path==='/admin/release'&&!confirm('Liberar o laudo para o cliente?'))return
 const data=Object.fromEntries(new FormData(f))
 if(f.dataset.id)data.id=f.dataset.id
 if(path==='/admin/listing'&&data.status==='Disponível'&&!confirm('Publicar este veículo na vitrine?'))return
 const b=f.querySelector('button'),caption=b.textContent;b.disabled=true;b.textContent=data.file?'Enviando…':'Processando…'
 const pending=document.createElement('progress')
 pending.className='full'
 pending.setAttribute('aria-label',b.textContent)
 f.append(pending)
 try{
 for(const k of ['price','travel','budget'])if(k in data)data[k]=data[k]===''?null:Math.round(Number(data[k])*100)
 if(path==='/admin/listing'){data.km=Number(data.km);data.year=Number(data.year);data.checked=!!data.checked}
 data.published=!!data.published;data.accepted=!!data.accepted;if(data.credit==='nenhuma')data.credit=''
 let result
 if(path==='/admin/listing/photo')result=await req(path+'?id='+data.id,null,data.file)
 else if(path==='/admin/upload'){let {file,type,parent,title}=data;result=await req(path+'?'+new URLSearchParams({type,parent,title,ext:file.name.split('.').pop().toLowerCase()}),null,file)}
 else if(path==='/admin/bill'){
  result=await reviewReceipt(req,path,data)
  if(!result){b.disabled=false;b.textContent=caption;return}
 }else result=await req(path,data)
 if(path==='/admin/bill')try{localStorage.setItem('inspecar-receipt',String(Date.now()))}catch{}
 await go(tab,['/admin/case','/admin/visit','/admin/listing'].includes(path)?result.id:selected)
 tell(path==='/admin/bill'?'Recebimento contabilizado no faturamento.':'Salvo.')
 }catch(err){tell(err.message);b.disabled=false;b.textContent='Tentar novamente'}finally{pending.remove()}
})
go(new URLSearchParams(location.search).get('aba')==='visitas'?'visits':tab)

async function removePhoto(id,photo){
 if(!confirm('Remover esta foto da vitrine?'))return
 await req('/admin/listing/remove-photo',{id,photo});await go('listings',id)
}

window.addEventListener('pageshow',e=>{if(e.persisted)location.reload()})

function listingActions(c){
 const action=(label,key)=>button(label,"listingAction('"+c.id+"','"+key+"')")
 return '<div style="display:flex;flex-wrap:wrap;gap:6px">'+button('Editar',"go('listings','"+c.id+"')")+
 (['Pausado','Vendido','Arquivado','Rascunho'].includes(c.status)?action('Reativar','resume'):action('Pausar','pause'))+
 (c.status==='Vendido'?'':action('Marcar como vendido','sold'))+action('Deletar anúncio','delete')+'</div>'
}
let listingBusy=false
async function listingAction(id,action){
 if(listingBusy)return
 const c=D.listings.find(x=>x.id===id)
 if(!c)return
 if(!confirm(({pause:'Pausar anúncio?',resume:'Reativar anúncio?',sold:'Marcar como vendido?',delete:'Excluir definitivamente o anúncio e todas as fotos?'})[action]+'\n'+c.name))return
 listingBusy=true
 try{await req('/admin/listing/action',{id,action});await go('listings',action==='delete'&&selected===id?'':selected);tell('Anúncio atualizado.')}
 catch(e){tell(e.message)}finally{listingBusy=false}
}

async function toggleStore(){
 const control=$('storeToggle')
 if(!control||control.disabled)return
 const enabled=!D.storeEnabled
 control.disabled=true
 try{
  await req('/admin/store',{enabled})
  await go('listings',selected)
  tell(enabled?'Loja ativada.':'Loja desativada.')
 }catch(e){tell(e.message)}finally{control.disabled=false}
}

async function includedLookup(id){
 const box=$('included')
 box.textContent='Consultando…'
 try{
  const x=await req('/admin/included-query',{id})
  box.innerHTML='<p>'+esc(x.status)+'</p>'+(x.result?Object.entries(JSON.parse(x.result)).map(([k,v])=>'<p><strong>'+esc(k)+'</strong> '+esc(v)+'</p>').join(''):'')
 }catch(e){box.textContent=e.message}
}

window.addEventListener('storage',async e=>{
 if(e.key!=='inspecar-receipt'||!['main','orders'].includes(tab))return
 const current=generation
 try{
  const fresh=await req(tab==='main'?'/admin/data?view=main':'/admin/data')
  if(current!==generation)return
  D=fresh
  if(tab==='orders'&&$('period'))$('period').onsubmit()
  else render()
 }catch{tell('Atualize a página para conferir os recebimentos.')}
})

function internalForm(){
 const host=$('internal-form'),toggle=$('new-internal')
 toggle.onclick=()=>{
  host.hidden=!host.hidden
  toggle.setAttribute('aria-expanded',String(!host.hidden))
 }
 host.innerHTML=`<p>Uso exclusivo do administrador. Sem contrato, assinatura ou envio automático ao cliente.</p>
 <form>
 <label>Placa<input name="plate" maxlength="10" required></label>
 <label>Marca, modelo e ano<input name="vehicle" maxlength="150" required></label>
 <label>Serviço<select name="service"><option value="express">Express</option><option value="cautelar">Cautelar</option><option value="completa">Mecânica completa</option></select></label>
 <label>Observações internas<textarea name="notes" maxlength="1200"></textarea></label>
 <label>Adicionar dados do cliente<select name="add"><option value="">Não</option><option value="yes">Preencher agora</option><option value="saved">Selecionar cliente avulso</option></select></label>
 <div class="full" hidden id="saved-box"><label>Buscar cliente avulso<input type="search" id="saved-query" placeholder="Nome ou telefone"></label>
 <div id="saved-results"></div></div>
 <label>Nome do cliente<input name="customerName" maxlength="150" required></label>
 <label>WhatsApp com DDD<input name="phone" type="tel" required></label>
 <label>CPF opcional<input name="cpf" maxlength="18"></label>
 <label>E-mail opcional<input name="email" type="email"></label>
 <label>Cobrança<select name="status" required><option value="">Selecione</option><option value="free">Sem cobrança</option><option value="pending">Remunerada · A receber</option><option value="paid">Remunerada · Recebido</option></select></label>
 <label>Valor em reais<input name="value" required type="number" min="0.01" step="0.01"></label>
 <label>Recebido por<select required name="payment"><option value="">Selecione</option><option value="pix">Pix</option><option value="maquineta">Cartão</option><option value="cash">Dinheiro</option><option value="mixed">Pagamento combinado</option></select></label>
 <button class="cta">Criar vistoria Avulsa</button></form>`
 const f=host.querySelector('form'),fields=f.elements,id=crypto.randomUUID()
 let loaded=false
 function show(key,on){
  const input=fields.namedItem(key)
  input.disabled=!on
  input.parentElement.hidden=!on
  input.parentElement.style.display=on?'':'none'
 }
 f.onchange=()=>{
  for(const key of ['customerName','phone','cpf','email'])show(key,fields.add.value==='yes')
  const saved=fields.add.value==='saved'
  $('saved-box').hidden=!saved
  if(saved&&!loaded){loaded=true;browseContacts($('saved-query'),$('saved-results'),true)}
  if(fields.contact){fields.contact.disabled=!saved;fields.contact.required=saved}
  show('value',['paid','pending'].includes(fields.status.value))
  show('payment',fields.status.value==='paid')
 }
 f.onchange()
 f.onsubmit=async e=>{
  e.preventDefault()
  const b=Object.fromEntries(new FormData(f))
  const data={id,plate:b.plate,vehicle:b.vehicle,service:b.service,notes:b.notes.trim(),status:b.status,value:Math.round(Number(b.value||0)*100),method:b.payment}
  if(b.add==='saved'){
   if(!b.contact)return tell('Selecione o cliente avulso.')
   data.contact=b.contact
  }
  if(b.add==='yes')data.customer={name:b.customerName,phone:b.phone,cpf:b.cpf,email:b.email}
  const btn=f.querySelector('button.cta')
  if(btn.disabled)return
  btn.disabled=true
  try{
   const saved=b.status==='paid'?await reviewReceipt(req,'/admin/avulsa',data):await req('/admin/avulsa',data)
   if(saved&&b.status==='paid')try{localStorage.setItem('inspecar-receipt',String(Date.now()))}catch{}
  if(saved)location.assign('/vistoria?id='+encodeURIComponent(saved.id))
  }catch(err){tell(err.message)}
  finally{btn.disabled=false}
 }
}

function browseContacts(input,host,manual=false){
 let version=0,timer
 async function loadPage(offset=0){
  const ticket=++version
  host.textContent='Buscando clientes…'
  try{
   const {rows,more}=await req('/admin/clientes',{query:input.value,offset,manual})
   if(ticket!==version||!host.isConnected)return
   if(manual){
    host.innerHTML=select('contact','Cliente avulso',[['',rows.length?'Selecione':'Nenhum cliente encontrado'],...rows.map(x=>[x.id,x.name+' · '+x.phone])])
    const field=host.querySelector('select')
    field.disabled=$('saved-box').hidden
   }else{
    host.innerHTML=table('Cliente|Telefone|E-mail|Cadastro|Vistorias|Total pago',rows.map(x=>[
     esc(x.name)+(x.manual?'<small>Avulso</small>':''),esc(x.phone||'—'),esc(x.email||'—'),date(x.created),x.n,br(x.total)]))
   }
   for(const [active,text,delta] of [[offset>0,'Anterior',-30],[more,'Próxima',30]]){
    if(!active)continue
    const b=document.createElement('button')
    b.type='button';b.className='minor';b.textContent=text
    b.onclick=()=>loadPage(offset+delta)
    host.append(b)
   }
  }catch(err){if(ticket===version)host.textContent=err.message}
 }
 input.oninput=()=>{++version;host.textContent='Buscando clientes…';clearTimeout(timer);timer=setTimeout(loadPage,240)}
 loadPage()
}
