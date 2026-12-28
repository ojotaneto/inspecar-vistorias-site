import {readFileSync} from 'node:fs'
import {createHmac,createCipheriv,createDecipheriv,hkdfSync,randomBytes} from 'node:crypto'

export const protectedFields={
 orders:['result'],included_queries:['result'],visits:['notes'],structured_reports:['answers','notes'],manual_clients:['cpf'],internal_visits:['customer'],digital_docs:['body','meta'],
 digital_evidence:['info'],contracts_v3:['quote'],pending_visit_links:['token'],seller_dispatch:['raw']
}
export function privacy(file){
 const master=readFileSync(file)
 if(master.length!==32)throw Error('Chave inválida')
 const derive=label=>hkdfSync('sha256',master,Buffer.alloc(0),'inspecar/postgres/v11/'+label,32)
 const key=derive('columns'),index=derive('search')
 function encrypt(label,value){
  if(value==null)return null
  const iv=randomBytes(12),c=createCipheriv('aes-256-gcm',key,iv)
  c.setAAD(Buffer.from(label))
  const data=Buffer.concat([c.update(value,'utf8'),c.final()])
  return 'pg1:'+Buffer.concat([iv,c.getAuthTag(),data]).toString('base64')
 }
 function decrypt(label,value){
  if(value==null)return null
  if(!value.startsWith('pg1:'))throw Error('Formato inválido')
  const b=Buffer.from(value.slice(4),'base64'),d=createDecipheriv('aes-256-gcm',key,b.subarray(0,12))
  d.setAAD(Buffer.from(label));d.setAuthTag(b.subarray(12,28))
  return Buffer.concat([d.update(b.subarray(28)),d.final()]).toString('utf8')
 }
 const tag=value=>value==null?null:createHmac('sha256',index).update(value).digest('hex')
 return {encrypt,decrypt,tag}
}
