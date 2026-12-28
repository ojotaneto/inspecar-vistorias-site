function setupCarHunter(){
 const area=document.getElementById('preferencias')
 const link=document.getElementById('huntLink'),budget=document.getElementById('budget')
 const fields=['marca','modelo','ano'].map(id=>document.getElementById('hunt-'+id))
 const [make,model,year]=fields
 const picks=[], list=document.getElementById('escolhidos')
 const status=document.getElementById('hunt-status')
 const norm=s=>s.normalize('NFD').replace(/[\u0300-\u036f]/g,'').toLowerCase().replace(/[^a-z0-9]+/g,'')
 let catalog=[],pending
 function load(){
  if(pending||catalog.length)return
  pending=fetch('/carros-br.json').then(r=>{if(!r.ok)throw Error();return r.json()}).then(data=>{
   catalog=data;pending=null;if(step===3)showBrands()
   fields.forEach((f,i)=>{if(f===document.activeElement) suggest(i)})
  }).catch(()=>{pending=null;if(step===3)showBrands();status.textContent='Sugestões indisponíveis. Você pode digitar os dados do carro.'})
 }
 function choices(i){
  if(i===0)return catalog.map(x=>x[0])
  const models=catalog.find(x=>norm(x[0])===norm(make.value))?.[1]||[]
  if(i===1)return models.map(x=>x[0])
  const exact=models.find(x=>norm(x[0])===norm(model.value))
  const years=exact?exact[1]:models.filter(x=>norm(x[0]).includes(norm(model.value))).flatMap(x=>x[1])
  return [...new Set(years)].sort((a,b)=>b-a).map(String)
 }
 function close(f){
  const box=f.nextElementSibling
  box.hidden=true;f.setAttribute('aria-expanded','false');f.removeAttribute('aria-activedescendant')
 }
 function suggest(i){
  const f=fields[i],box=f.nextElementSibling,q=norm(f.value)
  const words=f.value.trim().split(/\s+/).map(norm).filter(Boolean)
  const found=choices(i).filter(x=>norm(x).includes(q)||words.every(word=>norm(x).includes(word))).sort((a,b)=>Number(norm(b).startsWith(q))-Number(norm(a).startsWith(q)))
  close(f);box.replaceChildren()
  if(!found.length)return
  for(const name of found){
   const option=document.createElement('li')
   option.role='option';option.id=box.id+'-'+box.childElementCount;option.textContent=name
   option.addEventListener('mousedown',e=>e.preventDefault())
   option.onclick=()=>{f.value=name;close(f);compose();if(i<2)fields[i+1].focus()}
   box.append(option)
  }
  box.hidden=false;box.scrollTop=0;f.setAttribute('aria-expanded','true')
 }
 function draft(){return fields.map(f=>f.value.trim()).filter(Boolean).join(' ')}
 const get=id=>document.getElementById(id)
 const menu=get('hunt-menu'),known=get('hunt-known'),guided=get('hunt-guided'),review=get('hunt-review')
 const budgets=['Até R$ 40 mil','De R$ 40 mil a R$ 80 mil','De R$ 80 mil a R$ 200 mil ou mais']
 for(const name of budgets)budget.add(new Option(name,name))
 const questions=[
  ['Como podemos te chamar?'],
  ['Esse será seu primeiro carro?',['Sim','Não']],
  ['Qual tipo de carro você prefere?',['Hatch','Sedã','SUV','Picape','Coupé','Perua','Não tenho preferência'],true],
  ['Tem preferência por alguma marca?',['Sim','Não']],
  ['Quanto pretende gastar?',budgets],
  ['Qual câmbio você prefere?',['Manual','Automático','Indiferente']],
  ['O que você mais procura em um carro?',['Economia de combustível','Manutenção barata','Conforto','Desempenho','Espaço interno','Segurança','Tecnologia'],true]
 ]
 const answers=questions.map(()=>[]),brands=new Set()
 let step=0,mode='',cars=[],busy=false
 function display(view){
  for(const node of [menu,known,guided,review])node.hidden=node!==view
  const heading=view.querySelector('h3')
  heading.tabIndex=-1;heading.focus({preventScroll:true})
  if(area.getBoundingClientRect().top<80||area.getBoundingClientRect().top>innerHeight/3)area.scrollIntoView({block:'start',behavior:'instant'})
 }
 function asText(i){return answers[i].join(', ')}
 function updateNext(){
  get('hunt-next').disabled=!asText(step).trim()||(step===3&&asText(3)==='Sim'&&!brands.size)
 }
 function choice(text,multi,selected,change,group){
  const label=document.createElement('label'),input=document.createElement('input')
  input.type=multi?'checkbox':'radio';input.checked=selected;input.name=group;input.value=text
  input.onchange=()=>{change(input.checked);updateNext()}
  label.append(input,document.createTextNode(text));return label
 }
 function showBrands(){
  const box=get('hunt-brands')
  if(!box)return
  box.hidden=asText(3)!=='Sim'
  if(box.hidden)return
  const grid=get('brand-choices')
  grid.replaceChildren()
  if(!catalog.length){
   grid.textContent=pending?'Carregando marcas…':'Não foi possível carregar as marcas.'
   if(!pending){
    const retry=document.createElement('button');retry.type='button';retry.textContent='Tentar novamente'
    retry.onclick=()=>{load();showBrands()};grid.append(retry)
   }
   return
  }
  for(const [name] of catalog)grid.append(choice(name,true,brands.has(name),on=>on?brands.add(name):brands.delete(name),'brands'))
 }
 function draw(){
  const [title,items,multi]=questions[step]
  get('hunt-counter').textContent='Pergunta '+(step+1)+' de 7'
  get('hunt-progress').value=step+1
  get('hunt-question').textContent=title
  get('hunt-next').textContent=step===6?'Finalizar':'Continuar'
  const opts=get('hunt-options')
  opts.replaceChildren()
  if(!step){
   const input=document.createElement('input')
   input.placeholder='Seu nome ou apelido';input.maxLength=60;input.autocomplete='nickname'
   input.setAttribute('aria-labelledby','hunt-question');input.value=asText(0)
   input.oninput=()=>{answers[0]=[input.value];updateNext()}
   opts.append(input)
  }else{
   if(multi){
    const tip=document.createElement('small');tip.textContent='Selecione uma ou mais opções.';opts.append(tip)
   }
   for(const item of items)opts.append(choice(item,multi,answers[step].includes(item),on=>{
    const none='Não tenho preferência'
    if(!multi)answers[step]=[item]
    else if(!on)answers[step]=answers[step].filter(x=>x!==item)
    else if(item===none)answers[step]=[none]
    else answers[step]=answers[step].filter(x=>x!==none).concat(item)
    if(multi)for(const input of opts.querySelectorAll('input'))input.checked=answers[step].includes(input.value)
    if(step===3){
     if(item==='Não')brands.clear()
     else load()
     showBrands()
    }
   },'profile-'+step))
  }
  get('hunt-brands').hidden=true
  if(step===3)showBrands()
  updateNext();display(guided)
 }
 function compose(){
  const current=draft()
  cars=picks.slice()
  if(current&&!cars.includes(current))cars.push(current)
 }
 function message(){
  const name=(mode==='known'?get('hunt-name').value:asText(0)).trim()
  if(mode==='guided'){
   const options=new Intl.ListFormat('pt-BR',{type:'disjunction'})
   const types={Hatch:'um hatch','Sedã':'um sedã',SUV:'um SUV',Picape:'uma picape','Coupé':'um cupê',Perua:'uma perua'}
   const first=asText(1)==='Sim'?'estou procurando meu primeiro carro':'estou querendo um carro novo'
   const body=answers[2].includes('Não tenho preferência')?'Não tenho preferência por tipo de carroceria.':'Tenho interesse em '+options.format(answers[2].map(v=>types[v]))+'.'
   const makes=asText(3)==='Sim'?'Prefiro modelos '+options.format([...brands].map(v=>'da '+v))+'.':'Pode ser de qualquer marca.'
   const gear=asText(5)==='Indiferente'?'Para mim, tanto faz se o câmbio é manual ou automático.':'Prefiro câmbio '+asText(5).toLowerCase()+'.'
   const price=asText(4).replace(/^Até /,'de até ').replace(/^De /,'de ')
   const priorities=answers[6].length===1?'Minha prioridade é':'Minhas prioridades são'
   return [
    'Olá, pessoal! Me chamo '+name+' e '+first+'.',
    body+' '+makes+' '+gear,
    'Meu orçamento é '+price+'.',
    priorities+':\n'+answers[6].map(v=>'• '+v).join('\n')
   ].join('\n\n')
  }
  const body=[
   cars.length>1?'Modelos de interesse:\n'+cars.map((v,i)=>(i+1)+'. '+v).join('\n'):'Procuro: '+cars[0],
   budget.value&&'Orçamento: '+budget.value
  ]
  return ['Olá! Tenho interesse no CarHunter da INSPECAR.','','Pode me chamar de '+name+'.',...body.filter(Boolean)].join('\n')
 }
 function openReview(){
  get('hunt-overview').textContent=message()
  get('hunt-feedback').textContent=''
  link.textContent=cfg?.me?'Enviar pelo WhatsApp':'Entrar com Google para enviar'
  display(review)
 }
 function resumeHunter(){
  panel.close()
  openReview()
  link.focus({preventScroll:true})
 }
 resumeHunter.forHunter=true
 async function finish(send){
  if(busy)return
  busy=true;link.disabled=true
  const feedback=get('hunt-feedback')
  feedback.textContent=''
  try{
   const response=await fetch('/api/carhunter/whatsapp',{cache:'no-store'})
   if(response.status===401){
    await setup()
    if(!cfg.me){auth(resumeHunter);return}
    openReview();return
   }
   if(!response.ok)throw Error()
   const {url}=await response.json()
   if(!/^https:\/\/wa\.me\/\d+$/.test(url))throw Error()
   if(send)location.assign(url+'?text='+encodeURIComponent(message()))
   else link.textContent='Enviar pelo WhatsApp'
  }catch{feedback.textContent='Não foi possível confirmar o acesso. Tente novamente.'}
  finally{busy=false;link.disabled=false}
 }
 function finalize(){openReview();finish(false)}
 link.onclick=()=>finish(true)
 get('hunt-edit').onclick=()=>mode==='known'?display(known):draw()
 get('know-car').onclick=()=>{mode='known';display(known);load()}
 get('need-help').onclick=()=>{mode='guided';step=0;draw()}
 get('know-back').onclick=()=>display(menu)
 get('hunt-back').onclick=()=>{if(step===0)display(menu);else{step--;draw()}}
 guided.onsubmit=e=>{
  e.preventDefault()
  if(get('hunt-next').disabled)return
  if(step===6)finalize();else{step++;draw()}
 }
 get('known-finish').onclick=()=>{
  if(!get('hunt-name').value.trim()){status.textContent='Informe seu nome ou apelido.';get('hunt-name').focus();return}
  if(!picks.length||draft()){
   if(!make.value.trim()||!model.value.trim()){
    status.textContent='Informe a marca e o modelo.';(!make.value.trim()?make:model).focus();return
   }
  }
  compose();status.textContent='';finalize()
 }
 function render(){
  list.replaceChildren()
  picks.forEach((name,i)=>{
   const row=document.createElement('li'),remove=document.createElement('button')
   row.textContent=name;remove.type='button';remove.textContent='Remover';remove.setAttribute('aria-label','Remover '+name)
   remove.onclick=()=>{picks.splice(i,1);render();make.focus()}
   row.append(remove);list.append(row)
  })
  compose()
 }
 fields.forEach((f,i)=>{
  const box=f.nextElementSibling
  f.addEventListener('focus',()=>{load();suggest(i)})
  f.addEventListener('input',()=>{status.textContent='';suggest(i);compose()})
  f.addEventListener('blur',()=>setTimeout(()=>{if(document.activeElement!==f)close(f)},160))
  f.addEventListener('keydown',e=>{
   if(e.key==='Escape'){close(f);return}
   if(!['ArrowUp','ArrowDown','Enter'].includes(e.key))return
   if(box.hidden&&e.key!=='Enter')suggest(i)
   if(box.hidden)return
   const active=box.querySelector('[aria-selected="true"]')
   if(e.key==='Enter'){if(active){e.preventDefault();active.click()}return}
   e.preventDefault()
   const next=e.key==='ArrowDown'?active?.nextElementSibling||box.firstElementChild:active?.previousElementSibling||box.lastElementChild
   active?.setAttribute('aria-selected','false');next.setAttribute('aria-selected','true')
   f.setAttribute('aria-activedescendant',next.id);next.scrollIntoView({block:'nearest'})
  })
 })
 document.getElementById('add-car').onclick=()=>{
  if(!make.value.trim()||!model.value.trim()){
   status.textContent='Informe a marca e o modelo para adicionar à lista.'
   ;(!make.value.trim()?make:model).focus();return
  }
  const name=draft()
  if(!picks.includes(name))picks.push(name)
  fields.forEach(f=>{f.value='';close(f)});status.textContent='';render();make.focus()
 }

 if('IntersectionObserver' in window){
  const io=new IntersectionObserver(entries=>{if(entries.some(e=>e.isIntersecting)){io.disconnect();load()}},{rootMargin:'300px'})
  io.observe(area)
 }else load()
}
setupCarHunter()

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
    if(!after.forHunter&&['admin','inspector'].includes(result.role))return location.replace('/admin')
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
 const icons={service:'<rect x="2" y="5" width="20" height="14" rx="3"/><path d="M6 12h2m3 0h2m3 0h2"/>',course:'<path d="m2 9 10-5 10 5-10 5zM6 11v6q6 5 12 0v-6M22 9v7"/>',ebook:'<path d="M12 5v16M3 4h4q5 0 5 3 0-3 5-3h4v15h-4q-5 0-5 2-1-2-5-2H3z"/>',app:'<rect x="6" y="2" width="12" height="20" rx="3"/><path d="M9 12h2l1-3 2 6 1-3h1M11 19h2"/>'}
 const titles={service:'Serviço',course:'Curso',ebook:'E-book',app:'Monitoramento'}
 el('extras').innerHTML=cfg.items.filter(i=>i.kind!=='base').map(i=>'<div class="sheet"><div class="product-type"><span class="product-icon"><svg aria-hidden="true" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round">'+(icons[i.kind]||icons.service)+'</svg></span><small>'+clean(titles[i.kind]||'Produto')+'</small></div><h3>'+clean(i.title)+'</h3><b>'+(i.id==='guia'&&i.price===0?'Grátis':realPrice(i.price))+(i.kind==='app'?' / mês':'')+'</b>'+(i.id==='placa'?'<a href="https://consulta.inspec.api.br/" target="_blank" rel="noopener noreferrer" class="cta">Consultar</a>':i.id==='curso'||i.id==='guia'?'<button class="cta" data-product="'+i.id+'">'+(i.id==='curso'?'Assistir':i.price===0?'Baixar (grátis)':'Baixar')+'</button>':i.kind==='app'?'<button class="contact" disabled>Em desenvolvimento</button>':i.kind==='service'||i.price===null||cfg.catalog?wa('Olá! Quero informações sobre '+i.title,'Saber mais'):i.ready?'<button class="cta" data-product="'+clean(i.id)+'">Ver conteúdo</button>':'<button disabled class="contact">Em breve</button>')+'</div>').join('')
 el('extras').querySelectorAll('[data-product]').forEach(b=>b.onclick=()=>product(b.dataset.product))
}
async function setup(){
 cfg=await api('start')
 el('mode').hidden=cfg.live||cfg.catalog
 el('who').textContent=cfg.me?cfg.me.name.split(' ')[0]:'Minha conta'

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
 const selected=cfg.items.find(x=>x.id===id)
 if(selected&&!selected.ready&&['guia','curso'].includes(id)){
  showPanel(selected.title,'<p>'+(id==='guia'?'O PDF ainda não está disponível.':'As aulas ainda não estão disponíveis.')+'</p>');return
 }
 if(!cfg.me)return auth(()=>product(id))
 profile=await api('me')
 const i=cfg.items.find(x=>x.id===id),files=profile.files.filter(f=>f.parent===id)
 let body=''
 if(id==='guia'&&i.price===0&&profile.available.includes(id)&&files.length===1&&files[0].mime==='application/pdf'){
  const download=document.createElement('a')
  download.href='/file/'+encodeURIComponent(files[0].id)
  download.download='Carros-e-seus-problemas-cronicos.pdf'
  document.body.append(download);download.click();download.remove();return
 }
 if(id==='curso'&&cfg.catalog&&!profile.available.includes(id))body='<p>O acesso às aulas é liberado após a compra.</p>'+wa('Olá! Quero assistir ao curso '+i.title+'.','Falar com a INSPECAR')
 else if(profile.available.includes(id))body=files.map(f=>'<div class="sheet"><b>'+clean(f.title)+'</b>'+(f.mime.startsWith('video')?'<video playsinline controls preload="metadata" style="width:100%;display:block;margin-top:15px" src="/file/'+f.id+'"></video>':'<a class="contact" href="/file/'+f.id+'" target="_blank">Abrir PDF</a>')+'</div>').join('')||empty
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

// Mantém os mesmos preços, itens e destinos dos cartões de desktop.
function setupServicePicker(){
 const section=el('servicos'), plans=section.querySelector('.plans')
 const header=document.querySelector("body > header")
 if(header&&window.ResizeObserver){
  const position=()=>section.style.setProperty("--service-header",(getComputedStyle(header).position==="sticky"?header.offsetHeight+1:88)+"px")
  position();new ResizeObserver(position).observe(header)
 }
 const mobile=matchMedia('(max-width:760px)')
 const sheet=el('service-sheet'),body=sheet.querySelector('.service-body')
 const original=[...plans.children]
 const descriptions={
  completa:'Vistoria cautelar + vistoria mecânica com análise de quilometragem e mais de 500 itens vistoriados.',
  cautelar:'Identificação de colisões, reparos estruturais e repinturas.',
  busca:'Busca personalizada de veículos com vistorias completas ilimitadas.',
  express:'Avaliação básica e superficial de 25 itens.'
 }
 const services=new Map()
 for(const [id,description] of Object.entries(descriptions)){
  const card=el(id)
  const name=id==='completa'?'Vistoria Mecânica Completa':card.querySelector('h3').textContent
  const raw=card.querySelector('.cost').textContent.replace(/^\s*R\$\s*/,'').trim()
  if(!/^\d[\d.]*(,\d{2})?$/.test(raw))return
  const [whole,cents='00']=raw.replaceAll('.','').split(',')
  const price=Number(whole)*100+Number(cents)
  const button=document.createElement('button')
  button.type='button'
  button.className='service-pick'
  button.setAttribute('aria-haspopup','dialog')
  button.setAttribute('aria-controls',sheet.id)
  button.innerHTML='<span class="pick-icon" aria-hidden="true"></span><span class="pick-copy"><b>'+clean(name)+'</b><span>'+clean(description)+'</span><strong>'+cash(price/100)+'</strong></span><svg aria-hidden="true" viewBox="0 0 24 24"><path d="m9 6 6 6-6 6"/></svg>'
  button.firstChild.append(card.querySelector('.service-title svg').cloneNode(true))
  const item={id,card,name,price,button}
  services.set('#'+id,item)
  button.onclick=()=>open(item)
 }
 function open({id,card,name,price}){
  const hunt=id==='busca',fee=hunt?0:10000
  el('service-name').textContent=name
  body.replaceChildren()
  const unit=card.querySelector('.unit').textContent.replace(/^por carro · /,'Duração de ')
  const caption=document.createElement('p')
  caption.textContent=hunt?'Busca personalizada · Sem taxa de deslocamento':unit
  body.append(caption)
  const list=document.createElement('ul')
  // Os destaques resumem o texto expandido. Mostre cada verificação uma vez.
  const extras={
   completa:['Tudo da vistoria cautelar.','Mais de 500 itens vistoriados.','Motor, suspensão e freios.'],
   busca:['Busca por perfil e orçamento','Vistorias completas ilimitadas','Mais de 500 itens por carro'],
   cautelar:[],express:['Avaliação superficial de 25 itens']
  }
  for(const text of extras[id]){
   const li=document.createElement('li')
   li.textContent=text
   list.append(li)
  }
  for(const li of card.querySelectorAll('details li'))list.append(li.cloneNode(true))
  body.append(list)
  if(id==='cautelar'){
   const note=document.createElement('small')
   note.textContent='Não inclui mecânica nem análise de quilometragem.'
   body.append(note)
  }else if(id!=='completa')body.append(card.querySelector('details small').cloneNode(true))
  const totals=document.createElement('dl')
  const rows=[['Valor do serviço',price]]
  if(fee)rows.push(['Custos operacionais + deslocamento',fee])
  rows.push(['Valor total',price+fee])
  for(const [label,value] of rows){
   const dt=document.createElement('dt'),dd=document.createElement('dd')
   dt.textContent=label;dd.textContent=cash(value/100);totals.append(dt,dd)
  }
  const cta=card.querySelector(':scope > a').cloneNode(false)
  cta.className='cta'
  cta.textContent=hunt?'Contratar CarHunter':'Contratar pelo WhatsApp'
  if(hunt)cta.addEventListener('click',dismiss)
  body.append(totals,cta)
  if(!sheet.open)sheet.showModal()
  sheet.scrollTop=0
 }
 function dismiss(){
  if(services.has(location.hash))history.replaceState(history.state,'','#servicos')
  sheet.close()
 }
 sheet.querySelectorAll('button').forEach(b=>b.onclick=dismiss)
 sheet.oncancel=e=>{e.preventDefault();dismiss()}
 sheet.onclick=e=>{if(e.target===sheet&&e.clientY<sheet.getBoundingClientRect().top)dismiss()}
 function follow(){
  const item=services.get(location.hash)
  if(!item){if(sheet.open)sheet.close();return}
  if(mobile.matches){
   section.scrollIntoView({behavior:'instant'})
   item.button.focus({preventScroll:true})
   open(item)
  }else{
   item.card.querySelector('details').open=true
   item.card.scrollIntoView({behavior:'instant'})
  }
 }
 function arrange(){
  if(mobile.matches){
   for(const item of services.values()){
    item.card.prepend(item.button)
    plans.append(item.card)
   }
  }else{
   if(sheet.open)sheet.close()
   for(const item of services.values())item.button.remove()
   plans.append(...original)
  }
  section.classList.toggle('compact-services',mobile.matches)
  follow()
 }
 mobile.addEventListener('change',arrange)
 addEventListener('hashchange',follow)
 arrange()
}
setupServicePicker()
