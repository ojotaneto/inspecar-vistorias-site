// Reused in both report editors. Files only become part of the report on save/finish.
function installScanner(form,id,revision,initial){
 const box=document.createElement('section')
 box.className='scan-panel'
 box.innerHTML=`
  <h3>Diagnóstico eletrônico</h3>
  <p>Anexe os relatórios do scanner na ordem em que devem aparecer depois das fotos.</p>
  <input type="file" accept=".pdf,application/pdf" multiple hidden aria-label="Selecionar PDFs do scanner">
  <div class="scan-tools"><button type="button">+ Anexar PDF do scanner</button><small></small></div>
  <small>Até 5 PDFs de 10 MB cada. Limite total de 25 MB e 100 páginas.</small>
  <div class="scan-list"></div>
  <p class="scan-message" role="status" aria-live="polite"></p>
  <label>Interpretação técnica<textarea rows="4" maxlength="3000" placeholder="Descreva os códigos de falha, os módulos afetados e o que foi observado."></textarea></label>`
 form.querySelector('[name=conclusion]').closest('label').before(box)
 const input=box.querySelector('input'),pick=box.querySelector('button'),note=box.querySelector('textarea')
 const list=box.querySelector('.scan-list'),message=box.querySelector('.scan-message')
 const route='/api/laudos/scanner?id='+encodeURIComponent(id)
 const files=[...initial.files],saved=new Set(files.map(f=>f.file)),removed=new Set()
 let sending=false
 note.value=initial.note
 function changed(){
  box.dispatchEvent(new Event('input',{bubbles:true}))
  message.textContent='Salve o rascunho para manter as alterações.'
 }
 function draw(){
  list.replaceChildren()
  box.querySelector('small').textContent=files.length+' de 5 PDFs'
  for(const [index,f] of files.entries()){
   const card=document.createElement('div')
   const title=document.createElement('b'),meta=document.createElement('small')
   title.textContent=(index+1)+'. '+f.name
   meta.textContent=f.pages+(f.pages===1?' página':' páginas')+' · '+Math.ceil(f.bytes/1024)+' KB'
   const actions=document.createElement('div')
   const view=document.createElement('a')
   view.href=route+'&file='+encodeURIComponent(f.file)
   view.target='_blank';view.rel='noopener noreferrer';view.textContent='Visualizar PDF'
   const remove=document.createElement('button')
   remove.type='button';remove.textContent='Remover'
   remove.onclick=()=>{
    if(sending)return
    const cancel=document.createElement('button')
    cancel.type='button';cancel.textContent='Cancelar';cancel.onclick=draw
    const confirm=document.createElement('button')
    confirm.type='button';confirm.textContent='Confirmar remoção'
    confirm.onclick=()=>{
     if(sending)return
     if(saved.has(f.file))removed.add(f.file)
     files.splice(index,1);changed();draw()
    }
    actions.replaceChildren(confirm,cancel)
    cancel.focus()
   }
   actions.append(view,remove);card.append(title,meta,actions);list.append(card)
  }
 }
 draw()
 pick.onclick=()=>{if(!sending)input.click()}
 input.onchange=async()=>{
  if(sending||!input.files.length)return
  const selected=Array.from(input.files)
  input.value=''
  sending=true;pick.disabled=true
  try{
   if(files.length+selected.length>5)throw Error('Selecione até 5 relatórios por vistoria.')
   for(const f of selected){
    if(!/\.pdf$/i.test(f.name)||!f.size||f.size>10*1024**2)throw Error('Selecione um PDF válido de até 10 MB.')
    if(files.reduce((n,x)=>n+x.bytes,f.size)>25*1024**2)throw Error('Os anexos ultrapassam 25 MB.')
    message.textContent='Verificando '+f.name+'…'
    const controller=new AbortController(),timer=setTimeout(()=>controller.abort(),60000)
    try{
     const r=await fetch(route+'&revision='+revision,{method:'POST',body:f,cache:'no-store',
      headers:{'Content-Type':'application/pdf','X-Scanner-Name':encodeURIComponent(f.name)},signal:controller.signal})
     const data=await r.json().catch(()=>({}))
     if(!r.ok||!data.file)throw Error(data.error||'Não foi possível anexar o PDF. Verifique a conexão e tente novamente.')
     if(files.reduce((n,x)=>n+x.pages,data.pages)>100)throw Error('Este PDF ultrapassa o limite total de 100 páginas.')
     files.push(data);draw();changed()
    }finally{clearTimeout(timer)}
   }
  }catch(err){message.textContent=err.name==='AbortError'?'O envio demorou demais. Tente novamente.':err.message}
  finally{sending=false;pick.disabled=false}
 }
 form.getScanner=()=>{
  if(sending)throw Error('Aguarde o envio do scanner antes de salvar ou finalizar.')
  return {files:files.map(f=>f.file),note:note.value,removed:[...removed]}
 }
}
