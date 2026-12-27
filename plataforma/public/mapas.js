// Editor do checklist, compartilhado entre os dois painéis de vistoria.
function installBodyMap(form,id,revision,request){
 const ink=window.InspecarInk
 const box=document.createElement('div')
 box.className='body-map'
 const first=form.querySelector('.check,.report-check')
 form.insertBefore(box,first?.parentNode===form?first:form.firstChild)
 box.innerHTML=`
  <div class="map-top"><h3>Mapa de carroceria</h3><button type="button" data-add>+ Adicionar vista</button></div>
  <div class="model-picker" hidden><label>Modelo cadastrado<select data-model></select></label><button type="button" data-apply>Usar modelo</button></div>
  <input type="file" hidden accept="image/png,image/jpeg,image/webp">
  <p data-intro>Envie um desenho com fundo claro e contornos fechados. Toque na peça para pintar e registrar o que encontrou.</p>
  <p role="status" data-status>Carregando mapa…</p>
  <div data-work hidden>
   <div class="map-tabs"></div>
   <div class="map-head"><input aria-label="Nome da vista" placeholder="Nome da vista, ex. Frente" maxlength="60" data-title>
   <button type="button" data-remove>Remover vista</button></div>
   <div data-ask hidden>Excluir esta vista e seus apontamentos?
    <button type="button" data-no>Cancelar</button> <button type="button" data-yes>Excluir vista</button></div>
   <div class="map-top"><span data-target></span><button type="button" data-new>Nova peça</button></div>
   <div class="map-tools"><div class="map-colors" aria-label="Cor do preenchimento"></div>
    <div class="map-zoom"><button type="button" data-minus aria-label="Diminuir zoom">−</button><span>100%</span><button type="button" data-plus aria-label="Aumentar zoom">+</button></div></div>
   <div class="map-frame"><canvas aria-label="Desenho do veículo. Toque no interior de uma peça para pintar."></canvas></div>
   <div class="map-actions"><label><input type="checkbox" data-seal> Fechar pequenas falhas</label>
    <button type="button" data-undo>Desfazer pintura</button></div>
   <p data-tip>Toque em uma área clara para pintar. Toque na área pintada para editar.</p>
   <div class="map-index"></div>
   <div data-detail hidden>
    <div class="map-top"><strong></strong><button type="button" data-erase>Apagar marcação</button></div>
    <label>Peça<input data-part maxlength="65" placeholder="Ex. Capô"></label>
    <label>Apontamento<textarea rows="2" data-note maxlength="400" placeholder="Descreva o que foi identificado"></textarea></label>
    <div data-ev-slot></div>
    <label class="map-join"><input type="checkbox" data-join> Pintar outras áreas desta mesma peça</label>
   </div>
   <p class="map-foot">Use “Salvar rascunho” no checklist para guardar as marcações.</p>
  </div>
`
 const q=s=>box.querySelector(s),el=k=>q('[data-'+k+']')
 const canvas=q('canvas'),file=q('[type=file]'),ctx=canvas.getContext('2d')
 let views=[],view,labels,gray,current=null,color=0,zoom=1,pending=true,failed=false,history=[]
 const say=s=>{
  const status=el('status')
  if(view&&!pending)q('.map-frame').after(status)
  else el('intro').after(status)
  status.textContent=s
 }
 const changed=()=>box.dispatchEvent(new Event('input',{bubbles:true}))
 const picker=q('.model-picker'),url='/api/laudos/modelos?visit='+encodeURIComponent(id)
 const markNumber=i=>number(i+views.slice(0,views.indexOf(view)).reduce((n,v)=>n+v.marks.length,0))
 el('apply').onclick=async()=>{
  if(pending||failed||views.length||!el('model').value)return
  pending=true;say('Carregando vistas…')
  try{
   const result=await request(url+'&model='+encodeURIComponent(el('model').value))
   views.push(...result.views);changed()
  }catch(e){say(e.message)}
  finally{pending=false}
  if(views.length)await open(views[0])
 }
 const number=i=>String(i+1).padStart(2,'0')
 const button=(dest,s,fn,active=false)=>{
  const b=document.createElement('button');b.type='button';b.textContent=s
  b.setAttribute('aria-pressed',String(active));b.onclick=fn;dest.append(b);return b
 }
 function tabs(){
  const dest=q('.map-tabs');dest.replaceChildren()
  views.forEach((v,i)=>button(dest,v.title||'Vista '+number(i),()=>open(v),v===view))
 }
 function index(){
  const dest=q('.map-index');dest.replaceChildren()
  view.marks.forEach((m,i)=>{
   const b=button(dest,markNumber(i)+'  '+(m.part||'Peça'),()=>select(m),m===current)
   b.classList.add('ink-'+m.color)
  })
 }
 function palette(){
  const dest=q('.map-colors');dest.replaceChildren()
  const names=['Laranja','Azul','Vermelho','Verde','Roxo','Amarelo']
  ink.colors.forEach((_,i)=>{
   const b=button(dest,i===color?'✓':'',()=>{
    color=i
    if(current){current.color=i;changed();draw();index()}
    palette()
   },i===color)
   b.setAttribute('aria-label',names[i]);b.classList.add('ink-'+i)
  })
 }
 function draw(){
  const {w,h,marks}=view
  const rgb=ink.paint(gray,labels,marks),img=ctx.createImageData(w,h)
  for(let i=0,k=0;i<rgb.length;i+=3){
   img.data[k++]=rgb[i];img.data[k++]=rgb[i+1];img.data[k++]=rgb[i+2];img.data[k++]=255
  }
  ctx.putImageData(img,0,0)
  const r=Math.max(1,Math.max(w,h)/55)
  ctx.font='bold '+r+'px sans-serif';ctx.textAlign='center';ctx.textBaseline='middle'
  marks.forEach((m,i)=>{
   const p=m.points[0],x=p%w,y=Math.floor(p/w)
   ctx.fillStyle='#fff';ctx.fillRect(x-r,y-r*.9,r*2,r*1.8)
   ctx.fillStyle='#16181b';ctx.fillRect(x-r*.92,y-r*.82,r*1.84,r*1.64)
   ctx.fillStyle='#fff';ctx.fillText(markNumber(i),x,y+r*.06)
  })
 }
 function select(m){
  current=m;form.showPhotos(m);el('join').checked=false
  el('detail').hidden=!m;el('tip').hidden=!!m
  if(m){
   color=m.color;el('part').value=m.part;el('note').value=m.note
   q('[data-detail] strong').textContent='Apontamento '+markNumber(view.marks.indexOf(m))
  }else color=view.marks.length%ink.colors.length
  el('new').hidden=!m
  el('target').textContent=m?'Cor da peça '+markNumber(view.marks.indexOf(m)):'Cor da próxima peça'
  palette();index();say('')
 }
 function scale(z){
  zoom=Math.max(1,Math.min(5,z))
  canvas.className='zoom-'+zoom
  q('.map-zoom span').textContent=zoom*100+'%'
 }
 async function open(v){
  if(pending)return
  picker.hidden=!!v||!el('model').options.length
  el('ask').hidden=true;view=null;el('work').hidden=!v;el('intro').hidden=!!v
  history=[];gray=labels=current=null
  if(!v){say('');return}
  pending=true;el('work').hidden=true;say('Preparando vista…')
  try{
   const raw=Uint8Array.from(atob(v.data),c=>c.charCodeAt(0))
   const pipe=new Blob([raw]).stream().pipeThrough(new DecompressionStream('deflate'))
   gray=new Uint8Array(await new Response(pipe).arrayBuffer())
   view=v;canvas.width=v.w;canvas.height=v.h
   labels=ink.regions(gray,v.w,v.h,v.seal)
   el('title').value=v.title;el('seal').checked=v.seal
   scale(1);tabs();draw();select(v.marks[0]||null);el('work').hidden=false
   q('.map-frame').scrollTo(0,0)
  }catch{failed=true;say('Falha ao abrir o mapa. Atualize o navegador e recarregue o laudo.')}
  finally{pending=false}
 }
 el('add').onclick=()=>{
  if(pending||failed)return
  if(views.length>=ink.maxViews)return say('Este laudo já tem seis vistas.')
  file.click()
 }
 file.onchange=async()=>{
  const f=file.files[0];file.value=''
  if(!f||pending)return
  if(!['image/png','image/jpeg','image/webp'].includes(f.type)||f.size>16*1024*1024)return say('Use PNG, JPG ou WebP de até 16 MB.')
  pending=true;changed();say('Preparando desenho…')
  let v
  try{
   const {w,h,data}=await VehicleModels.convert(f)
   if(views.reduce((n,x)=>n+x.data.length,data.length)>ink.maxData)return say('As imagens excedem o limite. Use um desenho mais simples ou menor.')
   v={title:'',seal:false,w,h,data,marks:[]}
   views.push(v)
  }catch{say('Não foi possível abrir a imagem. Tente um desenho em PNG e um navegador atualizado.')}
  finally{pending=false}
  if(v)await open(v)
 }
 el('new').onclick=()=>select(null)
 el('plus').onclick=()=>scale(zoom+1)
 el('minus').onclick=()=>scale(zoom-1)
 el('remove').onclick=()=>el('ask').hidden=false
 el('no').onclick=()=>el('ask').hidden=true
 el('yes').onclick=()=>{
  if(pending)return
  for(const m of view.marks){
   select(m)
   if(!form.canRemoveMark(m)){el('ask').hidden=true;return}
  }
  views.splice(views.indexOf(view),1);changed();open(views[0])
 }
 el('title').oninput=e=>{view.title=e.target.value;tabs()}
 el('part').oninput=e=>{current.part=e.target.value;index()}
 el('note').oninput=e=>current.note=e.target.value
 el('seal').onchange=e=>{
  if(pending)return
  const next=ink.regions(gray,view.w,view.h,e.target.checked)
  try{ink.paint(gray,next,view.marks)}catch{
   e.target.checked=view.seal;return say('Essa troca afetaria outras peças. Desfaça a pintura dessas áreas primeiro.')
  }
  labels=next;view.seal=e.target.checked;draw();changed();say('Confira os contornos das peças pintadas.')
 }
 canvas.onclick=e=>{
  if(pending||failed||el('add').disabled)return
  const rect=canvas.getBoundingClientRect(),{w,h,marks}=view
  const x=Math.floor((e.clientX-rect.left)*w/rect.width),y=Math.floor((e.clientY-rect.top)*h/rect.height)
  if(x<0||y<0||x>=w||y>=h)return
  const p=y*w+x,key=labels[p]
  if(key<=0)return say(key===-4?'Essa área alcança o fundo. Tente “Fechar pequenas falhas” ou use um desenho com linhas fechadas.':'Toque dentro da peça, fora do traço escuro. Use o zoom para ampliar.')
  const prior=marks.find(m=>m.points.some(k=>labels[k]===key))
  if(prior)return select(prior)
  const join=current&&el('join').checked
  if(!join&&marks.length>=ink.maxMarks)return say('Limite de 30 apontamentos por vista.')
  if(join&&current.points.length>=40)return say('Limite de 40 áreas nesta peça.')
  const m=join?current:{color:current?(current.color+1)%ink.colors.length:color,part:'',note:'',points:[]}
  if(!join)marks.push(m)
  m.points.push(p);history.push({m,p});draw();select(m);el('join').checked=!!join;changed()
 }
 el('erase').onclick=()=>{
  if(!form.canRemoveMark(current))return
  view.marks.splice(view.marks.indexOf(current),1)
  history=history.filter(x=>x.m!==current);select(null);draw();changed()
 }
 el('undo').onclick=()=>{
  const last=history.pop()
  if(!last){say('Nenhuma pintura nova nesta vista. Selecione uma peça para apagar a marcação.');return}
  const m=last.m
  if(m.points.length===1){
   select(m)
   if(!form.canRemoveMark(m)){history.push(last);return}
  }
  m.points.splice(m.points.indexOf(last.p),1)
  if(!m.points.length)view.marks.splice(view.marks.indexOf(m),1)
  select(m.points.length?m:null);draw();changed()
 }
 form.openPhotoMark=async(v,i)=>{
  if(view!==v)await open(v)
  if(view===v&&!failed)select(v.marks[i])
 }
 form.getMaps=final=>{
  if(pending||failed)throw Error(failed?'Recarregue o mapa antes de salvar.':'Aguarde o carregamento do mapa.')
  if(final)for(const [i,v] of views.entries()){
   const missing=v.marks.findIndex(m=>!m.part.trim()||!m.note.trim())
   if(missing>=0){
    const msg='Vista '+number(i)+' · Preencha a peça e a observação do apontamento '+number(views.slice(0,i).reduce((n,x)=>n+x.marks.length,missing))+'.'
    open(v).then(()=>{if(missing>=0)select(v.marks[missing]);say(msg);box.scrollIntoView({block:'center'})})
    throw Error(msg)
   }
  }
  return views
 }
 request('/api/laudos/mapas?id='+encodeURIComponent(id)).then(res=>{
  if(res.revision!==revision)throw Error('O laudo mudou. Atualize a página para ver a versão atual.')
  views=res.maps
  installPhotos(form,id,revision,views,res.photos)
  if(res.scanner)installScanner(form,id,revision,res.scanner)
  pending=false;open(views[0])
  request(url).then(({models})=>{
   for(const m of models)el('model').add(new Option(m.name,m.id))
   picker.hidden=!!views.length||!models.length
  }).catch(()=>say('Não foi possível listar os modelos. Recarregue a página.'))
 }).catch(e=>{failed=true;say(e.message)})
}
