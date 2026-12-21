const input=document.getElementById('placa'),msg=document.getElementById('status'),assist=document.getElementById('assist'),original=assist.href;
function normalizePlate(text){
 const plate=text.trim().toUpperCase();
 return /^[A-Z]{3}[- ]?[0-9][A-Z0-9][0-9]{2}$/.test(plate)?plate.replace(/[- ]/,''):'';
}
input.addEventListener('input',()=>{
 input.removeAttribute('aria-invalid');
 msg.textContent='';
 const plate=normalizePlate(input.value);
 assist.href=plate?'https://wa.me/5581920085098?text='+encodeURIComponent('Olá, Neto! Quero consultar a placa '+plate+'.'):original;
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
 const lines=['Olá, Neto! Tenho interesse no CarHunter.',model && 'Procuro: '+model,budget && 'Orçamento: '+budget,'Podemos conversar sobre a busca?'];
 hunter.href=model||budget?'https://wa.me/5581920085098?text='+encodeURIComponent(lines.filter(Boolean).join('\n')):defaultHunter;
}
document.querySelectorAll('.brief input').forEach(el=>el.addEventListener('input',composeHunter));
hunter.addEventListener('click',composeHunter);

const el=id=>document.getElementById(id);
const panel=el('panel'), content=el('content');
const cash=n=>n.toLocaleString('pt-BR',{style:'currency',currency:'BRL'});
const clean=s=>String(s??'').replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('>','&gt;').replaceAll('"','&quot;');
const wa=(msg,label='Falar com Neto')=>'<a class="cta" target="_blank" rel="noopener noreferrer" href="https://wa.me/5581920085098?text='+encodeURIComponent(msg)+'">'+label+'</a>';
const key='inspecar.eco.v1';
let state={done:[],ads:[],history:[],used:[],logged:false};
function persist(){if(cfg?.me)localStorage.setItem(key+cfg.me.id,JSON.stringify(state.ads))}
el('hamb').onclick=()=>el('hamb').setAttribute('aria-expanded',el('links').classList.toggle('expanded'));
el('links').onclick=()=>{el('links').classList.remove('expanded');el('hamb').setAttribute('aria-expanded','false')};
el('close').onclick=()=>panel.close();
panel.addEventListener('click',e=>{if(e.target===panel&&e.clientX<panel.getBoundingClientRect().left)panel.close()});
function showPanel(title,body,back=null){
 el('social').hidden=true;
 el('back').hidden=!back;el('back').onclick=back;
 el('dialogTitle').textContent=title;
 content.innerHTML='<div class="pad">'+body+'</div>';
 if(!panel.open)panel.showModal();
 panel.scrollTop=0;el('dialogTitle').focus({preventScroll:true})
}
const cars=[
 ['Toyota Corolla XEi','Sedã',2020,'62.000',112900,'Recife','Prata','Repintura na porta traseira direita. Sem sinais de reparo estrutural na inspeção de exemplo.'],
 ['Jeep Renegade Sport','SUV',2022,'48.000',91900,'Olinda','Branco','Marcas superficiais nas rodas dianteiras. Pintura da carroceria sem retoques identificados no exemplo.'],
 ['Peugeot 208 Griffe','Hatch',2023,'31.000',79900,'Jaboatão dos Guararapes','Cinza','Retoque no para-choque traseiro. Sem sinais de reparo estrutural na inspeção de exemplo.']
];
const photo=i=>'<div role="img" aria-label="Imagem ilustrativa de '+cars[i][0]+'" class="tile pic'+i+'"></div>';
function market(filter='Todos'){
 el('inventory').innerHTML=cars.map(([name,type,year,km,value,city],i)=>filter==='Todos'||type===filter?'<button class="listing" onclick="car('+i+')"><div class="tile pic'+i+'"><i>Vistoriado · Exemplo</i></div><div class="desc"><b>'+name+'</b><small>'+year+' • '+km+' km • '+city+'</small><span>'+cash(value)+'</span>Ver carro e laudo</div></button>':'').join('');
 for(let b of el('filters').children)b.setAttribute('aria-pressed',b.textContent===filter)
}
el('filters').onclick=e=>{if(e.target.tagName==='BUTTON')market(e.target.textContent)};market();
function car(i){
 const [name,type,year,km,value,city,color]=cars[i];
 showPanel(name,photo(i)+'<b>'+cash(value)+'</b><p>'+type+' • '+year+' • '+color+' • Automático<br>'+km+' km • '+city+'</p><small class="note">Anúncio fictício para demonstração. Veículo indisponível para compra.</small><button class="contact" onclick="report('+i+',true)">Ver laudo de exemplo</button>'+wa('Olá, Neto! Vi o exemplo do '+name+' no site. Você pode procurar um carro parecido para mim?','Buscar um carro parecido'))
}
function report(i,publicView=false){
 if(!publicView&&!state.logged)return account('docs');
 const c=cars[i];
 showPanel('Laudo de vistoria', '<small class="note">Exemplo fictício • Sem validade técnica</small><h3>'+c[0]+' • '+c[2]+'</h3><p>Vistoria mecânica • '+c[3]+' km</p><div class="sheet"><b>Estrutura e pintura</b><p>'+c[7]+'</p></div><div class="sheet"><b>Mecânica e eletrônica</b><p>Nenhum vazamento visível no motor. Sem falhas ativas no scanner neste exemplo.</p></div><b>Resultado ilustrativo • Aprovado com observações</b><button class="contact" onclick="window.print()">Imprimir ou salvar em PDF</button>',publicView?()=>car(i):()=>account('docs'))
}
const tabs={orders:['Pagamentos','Pix e pedidos'],docs:['Minhas vistorias','Laudos e agendamentos'],history:['Consultas de placa','Resultados e pedidos'],learn:['Cursos','Minhas aulas'],book:['E-books','Biblioteca'],cases:['CarHunter','Minhas buscas'],sell:['Anunciar carro','Preparar anúncio'],help:['Dúvidas','Falar com Neto'],app:['INSPEC','Em desenvolvimento']};
const realPrice=v=>v===null?'Sob consulta':cash(v/100);
let cfg,profile
async function api(path,b){
 const r=await fetch('/api/'+path,b?{method:'POST',body:JSON.stringify(b)}:{})
 const data=await r.json();if(!r.ok)throw Error(data.error)
 return data
}
window.onunhandledrejection=e=>showPanel('Não foi possível concluir','<p>'+clean(e.reason.message)+'</p><button class="contact" onclick="location.reload()">Atualizar</button>')
function auth(after,register=false){
 showPanel(register?'Criar conta':'Entrar na INSPECAR','<form class="pad" id="loginForm">'+(register?'<label>Nome<input name="name" required maxlength="90"></label>':'')+'<label>E-mail<input type="email" required name="email"></label><label>Senha<input type="password" minlength="8" maxlength="128" name="password" required placeholder="Mínimo de 8 caracteres"></label><p id="warning" role="status"></p><button class="cta">'+(register?'Criar conta':'Entrar')+'</button></form><button id="switch" class="contact">'+(register?'Já tenho conta':'Quero me cadastrar')+'</button>')
 el('switch').onclick=()=>auth(after,!register)
 el('loginForm').onsubmit=async e=>{e.preventDefault();try{await api('auth',{...Object.fromEntries(new FormData(e.target)),register});await setup();after()}catch(err){el('warning').textContent=err.message}}
}
function products(){
 const titles={service:'Serviço',course:'Curso',ebook:'E-book',app:'Monitoramento'}
 el('extras').innerHTML=cfg.items.filter(i=>i.kind!=='base').map(i=>'<div class="sheet"><small>'+titles[i.kind]+'</small><h3>'+clean(i.title)+'</h3><b>'+realPrice(i.price)+(i.kind==='app'?' / mês':'')+'</b>'+(i.id==='placa'?'<a href="#consulta" class="contact">Consultar placa</a>':i.kind==='app'?'<button class="contact" disabled>Em desenvolvimento</button>':i.kind==='service'||i.price===null||cfg.catalog?wa('Olá, Neto! Quero informações sobre '+i.title,'Saber mais'):i.ready?'<button class="cta" data-product="'+clean(i.id)+'">Ver conteúdo</button>':'<button disabled class="contact">Em breve</button>')+'</div>').join('')
 el('extras').querySelectorAll('[data-product]').forEach(b=>b.onclick=()=>product(b.dataset.product))
}
async function setup(){
 cfg=await api('start');state.logged=!!cfg.me;state.ads=[];try{state.ads=JSON.parse(localStorage.getItem(key+cfg.me?.id)||'[]')}catch{}
 el('who').textContent=cfg.me?cfg.me.name.split(' ')[0]:'Minha conta'
 el('mode').hidden=cfg.live||cfg.catalog
 if(cfg.catalog){
 el('check').querySelector('button').textContent='Pedir pelo WhatsApp'
 el('guide').textContent='Atendimento por WhatsApp. Confira a placa antes de enviar a mensagem.'
 }
 products()
}
function row(o){return '<button class="item" onclick="openOrder(\''+o.id+'\')">'+clean(o.label)+' '+clean(o.plate)+' • '+realPrice(o.value)+'<small>'+new Date(o.created).toLocaleDateString('pt-BR')+' • '+clean(o.status)+'</small></button>'}
const empty='<p>Nenhum registro até o momento.</p>'
async function account(page='home'){
 if(!cfg)await setup()
 if(!cfg.me)return auth(()=>account(page))
 if(cfg.me.role==='admin'){location.href='/admin';return}
 profile=await api('me')
 if(page==='home'){
 showPanel('Olá, '+cfg.me.name+'!','<div class="portal">'+Object.entries(tabs).map(([id,[name,sub]])=>'<button data-page="'+id+'">'+name+'<small>'+sub+'</small></button>').join('')+'</div><button class="contact" id="out">Sair da conta</button>')
 content.querySelectorAll('[data-page]').forEach(b=>b.onclick=()=>account(b.dataset.page))
 el('out').onclick=async()=>{await api('out',{});location.reload()};return
 }
 const show=html=>showPanel(tabs[page][0],html,()=>account())
 if(page==='orders')show(profile.orders.map(row).join('')||empty)
 if(page==='history')show((profile.orders.filter(x=>x.kind==='placa').map(row).join('')||empty)+'<button class="cta" onclick="panel.close();location.hash=\'consulta\'">Consultar placa</button>')
 if(page==='cases')show(profile.cases.map(c=>'<div class="sheet">'+clean(c.wish)+'<small>'+clean(c.step)+'</small></div>').join('')||empty)
 if(page==='docs')show(profile.visits.map(v=>'<div class="sheet"><b>'+clean(v.plate)+' • '+v.day.split('-').reverse().join('/')+'</b><p>'+v.status+'</p>'+(v.report?'<a class="contact" target="_blank" href="/file/'+v.report+'">Ver laudo PDF</a>':'')+'</div>').join('')||empty)
 if(page==='learn'||page==='book')show(cfg.items.filter(i=>i.kind===(page==='learn'?'course':'ebook')).map(i=>'<button class="item" onclick="product(\''+i.id+'\')">'+clean(i.title)+'<small>'+(profile.available.includes(i.id)?'Abrir':!i.ready?'Em breve':realPrice(i.price))+'</small></button>').join('')||empty)
 if(page==='sell')sellScreen(show);
 if(page==='help'){
 show('<details><summary>O CarHunter tem limite de vistorias?</summary><p>Não. Todas são completas e ilimitadas durante a busca contratada.</p></details><details><summary>Quando recebo o laudo?</summary><p>Depois que o vistoriador confirmar o término e você quitar o saldo.</p></details><details><summary>Como anuncio meu carro?</summary><p>Abra Anunciar meu carro e prepare o pedido. A equipe combina a vistoria com você antes da publicação.</p></details><form class="pad" id="helpForm"><label>Sua dúvida<textarea id="doubt" maxlength="700" required placeholder="O que você gostaria de saber?"></textarea></label><button class="cta">Continuar no WhatsApp</button></form>');
 el('helpForm').onsubmit=e=>{e.preventDefault();if(el('doubt').value.trim())window.open('https://wa.me/5581920085098?text='+encodeURIComponent('Olá, Neto! '+el('doubt').value.trim()),'_blank','noopener,noreferrer')}
 }
 if(page==='app')show('<div class="label">Em desenvolvimento</div><h3>Monitoramento do veículo</h3><p>O app INSPEC ainda não foi lançado. Veja um exemplo do painel com o carro ligado.</p><div class="sheet">Rotação do motor <b>850 rpm</b></div><div class="sheet">Temperatura do motor <b>89 °C</b></div><div class="sheet">Tensão da bateria <b>13,9 V</b></div><small>Dados simulados. Nenhum carro conectado.</small>'+wa('Olá, Neto! Gostaria de saber quando o app INSPEC estiver disponível.','Pedir aviso de lançamento'))
}
function sellScreen(show){
 show('<p>Prepare seu anúncio e envie o pedido pelo WhatsApp. A publicação depende da vistoria e da aprovação da INSPECAR.</p>'+state.ads.map((a,i)=>'<div class="sheet"><b>'+clean(a.car)+' • '+clean(a.year)+'</b><small>Rascunho local • '+cash(a.price)+'</small>'+wa('Olá, Neto! Quero anunciar meu '+a.car+', ano '+a.year+', com '+a.km+' km, por '+cash(a.price)+'. Podemos marcar a vistoria?','Enviar pedido pelo WhatsApp')+'<button class="contact" data-rm="'+i+'">Excluir rascunho</button></div>').join('')+'<form class="pad" id="adForm"><label>Marca e modelo<input name="car" maxlength="70" required placeholder="Ex. Honda City"></label><label>Ano<input name="year" type="number" min="1900" max="'+(new Date().getFullYear()+1)+'" required></label><label>Quilometragem<input name="km" type="number" min="0" required></label><label>Preço em reais<input name="price" type="number" min="1" step=".01" required></label><button class="cta">Salvar rascunho</button></form>');
 el('adForm').onsubmit=e=>{e.preventDefault();let a=Object.fromEntries(new FormData(e.target));a.price=Number(a.price);if(!a.car.trim())return;state.ads.unshift(a);persist();account('sell')};
 content.querySelectorAll('[data-rm]').forEach(b=>b.onclick=()=>{state.ads.splice(Number(b.dataset.rm),1);persist();account('sell')})
}
async function product(id){
 if(!cfg.me)return auth(()=>product(id))
 profile=await api('me')
 const i=cfg.items.find(x=>x.id===id),files=profile.files.filter(f=>f.parent===id)
 let body=''
 if(profile.available.includes(id))body=files.map(f=>'<div class="sheet"><b>'+clean(f.title)+'</b>'+(f.mime.startsWith('video')?'<video controls preload="metadata" style="width:100%;display:block;margin-top:15px" src="/file/'+f.id+'"></video>':'<a class="contact" href="/file/'+f.id+'" target="_blank">Abrir PDF</a>')+'</div>').join('')||empty
 else if(i.ready&&i.price>0&&!cfg.catalog)body='<p>'+realPrice(i.price)+' • Acesso após o pagamento</p><button id="buyNow" class="cta">Gerar Pix</button>'
 else body='<p>Conteúdo indisponível para compra.</p>'
 showPanel(i.title,body,()=>account())
 if(el('buyNow'))el('buyNow').onclick=()=>buy(id,'')
}
function startPlate(p){
 if(cfg?.catalog){window.open('https://wa.me/5581920085098?text='+encodeURIComponent('Olá, Neto! Quero consultar a placa '+p+'.'),'_blank','noopener,noreferrer');return}
 if(!cfg?.me)return auth(()=>startPlate(p))
 const i=cfg.items.find(x=>x.id==='placa')
 showPanel('Consultar '+p,'<p>Confirme a placa antes de gerar a cobrança de '+realPrice(i.price)+'. O resultado ficará em Minha conta.</p><button class="cta" id="buyNow">Gerar Pix</button>')
 el('buyNow').onclick=()=>buy(i.id,p)
}
async function buy(id,plate){
 el('buyNow').disabled=true
 displayOrder(await api('buy',{id,plate,expected:cfg.items.find(i=>i.id===id).price}))
}
async function openOrder(id){
 const o=(await api('me')).orders.find(x=>x.id===id)
 displayOrder(o)
}
function displayOrder(o){
 let body='<p>'+clean(o.plate)+' • '+realPrice(o.value)+' • '+clean(o.status)+'</p><small>Pedido '+o.id+'</small>'
 if(!o.paid&&cfg.catalog)body+=wa('Olá, Neto! Preciso de ajuda com meu pedido.')
 else if(!o.paid&&o.status!=='expirada'){
 if(o.pix&&cfg.live)body+='<label>Pix Copia e Cola<textarea readonly id="pix">'+clean(o.pix)+'</textarea></label><button class="contact" id="copy">Copiar Pix</button>'
 body+='<button id="verify" class="cta">'+(cfg.live?'Verificar pagamento na Woovi':'Simular pagamento • teste')+'</button>'
 }else if(o.result){
 body+='<small>Resumo dos campos retornados. Dados ausentes não significam ausência de ocorrências.</small>'+Object.entries(JSON.parse(o.result)).map(([k,v])=>'<div class="sheet"><b>'+clean(k)+'</b><p>'+clean(v)+'</p></div>').join('')+'<button class="contact" onclick="window.print()">Salvar em PDF</button>'
 }else if(o.paid&&o.kind==='produto')body+='<button class="cta" onclick="product(\''+o.ref+'\')">Abrir conteúdo</button>'
 else if(o.status==='revisão')body+='<p>Pagamento recebido. A consulta precisa de revisão. Não pague novamente.</p>'+wa('Preciso de ajuda com o pedido '+o.id)
 else if(o.status==='consultando')body+='<button class="contact" onclick="openOrder(\''+o.id+'\')">Atualizar resultado</button>'
 showPanel(o.label,body,()=>account('orders'))
 if(el('copy'))el('copy').onclick=async()=>{el('pix').select();try{await navigator.clipboard.writeText(o.pix);el('copy').textContent='Copiado'}catch{el('copy').textContent='Use Ctrl+C para copiar'}}
 if(el('verify'))el('verify').onclick=async()=>{el('verify').disabled=true;el('verify').textContent='Verificando…';const order=await api('check',{id:o.id,simulate:!cfg.live});if(panel.open&&el('verify'))displayOrder(order)}
}
setup()
