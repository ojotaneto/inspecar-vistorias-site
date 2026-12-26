// Checkout Pro. O valor contábil do serviço continua separado do total do cartão.
export function mercado(env,base,live){
 const rate=Number(env.MP_FEE_BPS)
 const enabled=!!(live&&env.MP_ENABLED==='true'&&env.MP_ACCESS_TOKEN&&env.MP_COLLECTOR_ID&&/^\d{1,4}$/.test(env.MP_FEE_BPS||'')&&rate<10000&&base.startsWith('https://'))
 const total=value=>enabled?Math.ceil(value*10000/(10000-rate)):null
 async function api(path,data){
  if(!enabled)throw Error('Cartão indisponível')
  const r=await fetch('https://api.mercadopago.com'+path,{method:data?'POST':'GET',headers:{Authorization:'Bearer '+env.MP_ACCESS_TOKEN,'Content-Type':'application/json'},body:data?JSON.stringify(data):undefined,signal:AbortSignal.timeout(15000),redirect:'error'})
  if(!r.ok)throw Error('Mercado Pago indisponível')
  return r.json()
 }
 async function checkout(id,label,cents){
  const back=base+'/assinar'
  const p=await api('/checkout/preferences',{external_reference:id,items:[{id,title:label,quantity:1,currency_id:'BRL',unit_price:cents/100}],payment_methods:{installments:12,excluded_payment_types:['ticket','bank_transfer','atm','debit_card','prepaid_card'].map(id=>({id}))},back_urls:{success:back,failure:back,pending:back}})
  const u=new URL(p.init_point)
  if(u.protocol!=='https:'||!['www.mercadopago.com.br','mercadopago.com.br'].includes(u.hostname)||String(p.collector_id)!==env.MP_COLLECTOR_ID)throw Error('Checkout não confirmado')
  return u.href
 }
 async function approved(id,cents){
  const res=await api('/v1/payments/search?external_reference='+encodeURIComponent(id))
  return res.results.find(x=>x.external_reference===id&&String(x.collector_id)===env.MP_COLLECTOR_ID&&x.payment_type_id==='credit_card'&&x.live_mode===true&&x.currency_id==='BRL'&&x.status==='approved'&&x.transaction_amount_refunded===0&&Math.round(x.transaction_amount*100)===cents&&x.installments>=1&&x.installments<=12)?.id
 }
 return {enabled,total,checkout,approved}
}
