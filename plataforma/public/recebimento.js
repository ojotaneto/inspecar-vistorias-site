// A tela só apresenta os valores que o servidor vai conferir novamente ao salvar.
async function reviewReceipt(request,path,data){
 const info=await request(path,{...data,preview:true})
 const dialog=document.createElement('dialog')
 dialog.className='receipt-review'
 dialog.setAttribute('aria-labelledby','receipt-heading')
 dialog.setAttribute('aria-describedby','receipt-effect')
 dialog.innerHTML=`
  <header><img src="/logo-dark.svg" width="114" height="32" alt="Inspecar">
   <button type="button" data-dismiss aria-label="Fechar sem confirmar">×</button></header>
  <div class="review-main">
   <h2 id="receipt-heading">Confirmar recebimento?</h2>
   <p id="receipt-effect">Ao confirmar, este valor entra no faturamento e atualiza o saldo do cliente.</p>
   <div class="review-amount"><span></span><strong></strong></div>
   <dl></dl>
   <label><input type="checkbox"><span></span></label>
   <div class="review-actions"><button type="button" data-dismiss autofocus>Cancelar</button>
    <button type="button" data-post disabled>Confirmar recebimento</button></div>
  </div>`
 const find=selector=>dialog.querySelector(selector)
 find('.review-amount span').textContent=info.stage
 find('.review-amount strong').textContent=(info.value/100).toLocaleString('pt-BR',{style:'currency',currency:'BRL'})
 for(const [k,v] of [['Cliente',info.name],['Placa',info.plate],['Referência',info.ref.slice(0,8)],['Recebido por',info.method]]){
  if(!v)continue
  const key=document.createElement('dt'),val=document.createElement('dd')
  key.textContent=k
  val.textContent=v
  find('dl').append(key,val)
 }
 find('label span').textContent=info.stage==='Vistoria Avulsa'?'Conferi o recebimento integral do valor desta vistoria.':info.method==='Pix'?'Conferi o crédito do Pix no extrato da conta.':'Conferi a aprovação da venda na maquineta.'
 const check=find('input'),post=find('[data-post]')
 check.onchange=()=>{post.disabled=!check.checked}
 dialog.querySelectorAll('[data-dismiss]').forEach(b=>b.onclick=()=>dialog.close('cancel'))
 post.onclick=()=>{if(check.checked&&!post.disabled){post.disabled=true;dialog.close('save')}}
 document.body.append(dialog)
 const accepted=await new Promise(resolve=>{
  dialog.onclose=()=>resolve(dialog.returnValue==='save'&&check.checked)
  dialog.showModal()
 }).finally(()=>dialog.remove())
 if(!accepted){
  await request('/admin/receipt/cancel',{token:info.token}).catch(()=>{})
  return null
 }
 return request(path,{...data,confirmed:true,token:info.token})
}
