;(()=>{
 const create=(tag,cls,label)=>{
  const e=document.createElement(tag)
  if(cls)e.className=cls
  if(label)e.textContent=label
  if(tag==='button')e.type='button'
  return e
 }
 const route=id=>'/api/laudos/foto?id='+encodeURIComponent(id)
 const url=(id,file)=>route(id)+'&file='+encodeURIComponent(file)
 function thumbnail(id,file,caption){
  const link=create('a','ev-preview')
  link.href=url(id,file);link.target='_blank';link.rel='noopener noreferrer'
  const img=create('img');img.loading='lazy';img.src=link.href;img.alt=caption
  link.append(img);return link
 }
 async function compress(file){
  if(file.size>32*1024*1024||!file.type.startsWith('image/')||file.type==='image/svg+xml')throw Error('Use uma foto de até 32 MB.')
  let source
  try{
   try{source=await createImageBitmap(file,{imageOrientation:'from-image'})}
   catch{
    const img=new Image(),src=URL.createObjectURL(file)
    try{img.src=src;await img.decode();source=img}finally{URL.revokeObjectURL(src)}
   }
   const canvas=create('canvas'),ctx=canvas.getContext('2d',{alpha:false})
   for(const [side,quality] of [[1920,.83],[1920,.72],[1600,.7],[1280,.68]]){
    const k=Math.min(1,side/Math.max(source.width,source.height))
    canvas.width=Math.max(1,Math.round(source.width*k));canvas.height=Math.max(1,Math.round(source.height*k))
    ctx.fillStyle='white';ctx.fillRect(0,0,canvas.width,canvas.height)
    ctx.drawImage(source,0,0,canvas.width,canvas.height)
    const jpg=await new Promise(resolve=>canvas.toBlob(resolve,'image/jpeg',quality))
    if(jpg&&jpg.size<=1024*1024){canvas.width=canvas.height=1;return jpg}
   }
  }catch{}finally{source?.close?.()}
  throw Error('Não foi possível preparar esta foto. Tente uma imagem JPEG ou PNG.')
 }
 const icons={
  camera:'M3 7h4l2-3h6l2 3h4v13H3z M16 13a4 4 0 1 1-8 0 4 4 0 1 1 8 0',
  gallery:'M3 4h18v16H3z M3 17l5-5 4 4 4-5 5 6 M10 9a1 1 0 1 1-2 0 1 1 0 1 1 2 0'
 }
 function picker(kind,label,add){
  const button=create('button','ev-'+kind)
  button.innerHTML='<svg viewBox="0 0 24 24" width="19" height="19" aria-hidden="true" stroke="currentColor" fill="none" stroke-width="1.8" stroke-linejoin="round"><path d="'+icons[kind]+'"/></svg>'
  button.append(document.createTextNode(label))
  const input=create('input')
  input.type='file';input.accept='image/*';input.hidden=true
  if(kind==='camera')input.setAttribute('capture','environment')
  else input.multiple=true
  button.onclick=()=>input.click()
  input.onchange=()=>{
   const files=Array.from(input.files);input.value=''
   if(files.length)add(files)
  }
  return [button,input]
 }
 window.installPhotos=(form,id,revision,views,stored)=>{
  const groups=new Map(),changes=()=>form.dispatchEvent(new Event('input',{bubbles:true}))
  let sending=false
  const groupFor=key=>{
   if(!groups.has(key))groups.set(key,[])
   return groups.get(key)
  }
  for(const p of stored){
   const key=p.item??views[p.view]?.marks[p.mark]
   if(key===undefined)throw Error('Uma foto perdeu o vínculo com o mapa. Atualize a página.')
   groupFor(key).push({file:p.file,description:p.description||''})
  }
  const removed=new Set(),saved=new Set(stored.map(p=>p.file))
  form.removedPhotos=()=>Array.from(removed)
  function widget(key){
   const photos=groupFor(key),wrap=create('div','ev-evidence'),actions=create('div','ev-actions')
   const cards=create('div','ev-cards'),status=create('span','ev-status')
   status.setAttribute('role','status')
   const notify=s=>{status.textContent=s}
   const hint=create('small','ev-hint','Todas as fotos entram no PDF. Preencha cada descrição antes de finalizar.')
   const draw=()=>{
    cards.replaceChildren()
    for(const [i,p] of photos.entries()){
     const card=create('div','ev-card'),caption=create('textarea'),label=create('label'),remove=create('button','ev-remove','Remover')
     caption.maxLength=500;caption.rows=3;caption.value=p.description
     caption.dataset.file=p.file
     caption.placeholder='Descreva o que a foto mostra'
     caption.setAttribute('aria-required','true')
     caption.oninput=()=>{
      p.description=caption.value
      caption.removeAttribute('aria-invalid')
      label.querySelector('.ev-error')?.remove()
     }
     label.append(document.createTextNode('Descrição da foto '+(i+1)),caption)
     remove.setAttribute('aria-label','Remover foto '+(i+1))
     remove.onclick=()=>{
      if(sending)return
      const warning=create('div','ev-question','Retirar esta foto?')
      const yes=create('button','','Retirar'),no=create('button','','Manter')
      yes.onclick=()=>{if(sending)return;if(saved.has(p.file))removed.add(p.file);photos.splice(i,1);changes();draw();notify('Alteração pendente. Salve o rascunho.')}
      no.onclick=draw
      warning.append(no,yes);card.replaceChildren(warning);no.focus()
     }
     card.append(thumbnail(id,p.file,'Ampliar foto '+(i+1)),label,remove);cards.append(card)
    }
    hint.hidden=!photos.length
   }
   async function add(files){
    if(sending)return
    if([...groups.values()].reduce((n,v)=>n+v.length,files.length)>150)return notify('Limite de 150 fotos por laudo.')
    sending=true;changes()
    const work=form.querySelector('.body-map')
    const items=[work,...form.querySelectorAll('.ev-evidence')].filter(Boolean)
    items.forEach(el=>el.inert=true)
    const failures=[]
    try{
     for(const [i,file] of files.entries()){
      if(!form.isConnected)break
      const counter='foto '+(i+1)+' de '+files.length
      try{
       notify('Preparando '+counter+'…')
       const jpeg=await compress(file)
       notify('Enviando '+counter+'…')
       const controller=new AbortController(),timer=setTimeout(()=>controller.abort(),60000)
       let data
       try{
        const r=await fetch(route(id)+'&revision='+revision,{method:'POST',body:jpeg,signal:controller.signal,cache:'no-store'})
        data=await r.json()
        if(!r.ok||!data.file)throw Error(data.error||'Falha no envio.')
       }finally{clearTimeout(timer)}
       photos.push({file:data.file,description:''});draw();changes()
      }catch(err){
       failures.push((i+1)+' ('+(err.name==='Error'?err.message:'Confira sua conexão e tente novamente.')+')')
      }
     }
    }finally{
     sending=false;items.forEach(el=>el.inert=false)
     notify(failures.length?'Fotos não anexadas: '+failures.join(', '):'')
    }
   }
   actions.append(...picker('camera','Tirar foto',add),...picker('gallery','Galeria',add))
   wrap.append(actions,cards,status,hint);draw();return wrap
  }
  form.querySelectorAll('.check,.report-check').forEach((line,i)=>line.append(widget(i)))
  const slot=form.querySelector('[data-ev-slot]')
  form.showPhotos=m=>{slot.replaceChildren();if(m)slot.append(widget(m))}
  form.canRemoveMark=m=>{
   if(!groupFor(m).length){groups.delete(m);return true}
   const warn=create('p','ev-status','Retire as fotos desta peça antes de apagar a marcação ou remover a vista.')
   slot.prepend(warn)
   warn.scrollIntoView({block:'center'});return false
  }
  form.getPhotos=(maps,final)=>{
   if(sending)throw Error('Aguarde o envio das fotos antes de salvar.')
   const out=[]
   for(const [i] of form.querySelectorAll('.check,.report-check').entries())
    for(const p of groupFor(i))out.push({...p,item:i})
   maps.forEach((v,view)=>v.marks.forEach((m,mark)=>{
    for(const p of groupFor(m))out.push({...p,view,mark})
   }))
   if(out.length!==[...groups.values()].reduce((n,v)=>n+v.length,0))throw Error('Confira as fotos antes de salvar. Há vínculos pendentes.')
   const index=out.findIndex(p=>!p.description.replace(/[\s\u200b-\u200f\u2060\ufeff]/g,''))
   if(final&&index>=0){
    const missing=out[index]
    const show=async()=>{
     if(missing.view!==undefined)await form.openPhotoMark(maps[missing.view],missing.mark)
     const field=Array.from(form.querySelectorAll('.ev-card textarea')).find(t=>t.dataset.file===missing.file)
     if(!field)return
     field.setAttribute('aria-invalid','true')
     if(!field.parentElement.querySelector('.ev-error'))field.parentElement.append(create('span','ev-error','Descreva esta foto para finalizar.'))
     field.focus({preventScroll:true});field.scrollIntoView({block:'center'})
    }
    requestAnimationFrame(show)
    throw Error('Falta a descrição da foto '+(index+1)+' do registro fotográfico.')
   }
   return out
  }
 }
 window.showReportPhotos=async(host,id,request)=>{
  if(!host)return
  try{
   const {photos}=await request(route(id))
   if(!photos.length)return
   const section=create('details','ev-evidence'),grid=create('div','ev-cards')
   section.append(create('summary','','Fotos da vistoria ('+photos.length+')'),grid)
   photos.forEach((p,i)=>{
    const card=create('div','ev-card')
    card.append(thumbnail(id,p.file,'Ampliar foto '+(i+1)),create('b','',p.label),create('small','',p.description||(p.include?'Incluída no PDF':'Uso interno')))
    grid.append(card)
   })
   host.append(section)
  }catch{host.textContent='Não foi possível carregar as fotos desta vistoria.'}
 }
})()
