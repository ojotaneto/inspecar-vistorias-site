// Used only by the owner and the inspector assigned to this visit.
function sellerDispatch(box,visit,d,request){
 if(!box||!d)return
 box.replaceChildren()
 const note=document.createElement('p')
 box.append(note)
 if(d.signed){note.textContent='Autorização assinada pelo vendedor.';return}
 if(d.waiting){note.textContent='O envio ao vendedor ficará disponível após a assinatura do cliente.';return}
 note.textContent='Aguardando assinatura do vendedor'+(d.phone?' · +'+d.phone:'')
 const actions=document.createElement('div')
 const reports=document.body.classList.contains('reports-page')
 const button=reports?'cta':'sig-action'
 actions.className=reports?'report-actions':'sig-actions'
 box.append(actions)
 if(!d.url){
  const prepare=document.createElement('button')
  prepare.type='button'
  prepare.textContent='Preparar link do vendedor'
  prepare.className=button
  actions.append(prepare)
  prepare.onclick=async()=>{
   prepare.disabled=true
   try{
    const fresh=await request('/api/laudos/seller-invite',{id:visit})
    sellerDispatch(box,visit,fresh,request)
   }catch(e){note.textContent=e.message;prepare.disabled=false}
  }
  return
 }
 const link=location.origin+d.url
 if(d.phone){
  const wa=document.createElement('a')
  wa.className=button
  wa.href='https://wa.me/'+d.phone+'?text='+encodeURIComponent(d.text+link)
  wa.target='_blank'
  wa.rel='noopener noreferrer'
  wa.textContent='Enviar autorização pelo WhatsApp'
  actions.append(wa)
 }
 const copy=document.createElement('button')
 copy.type='button'
 copy.className=reports?'minor':'sig-action secondary'
 copy.textContent='Copiar link do vendedor'
 copy.onclick=async()=>{
  try{await navigator.clipboard.writeText(link);copy.textContent='Link copiado'}
  catch{const field=document.createElement('input');field.readOnly=true;field.value=link;box.append(field);field.select()}
 }
 actions.append(copy)
}
