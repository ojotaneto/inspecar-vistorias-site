// Contatos internos são independentes das identidades Google.
import {randomUUID} from 'node:crypto'
import {cpf, whatsapp} from './digital.mjs'
export function directory({db,run,one,all,check,txt}){
 function add(b){
  const name=txt(b.name,150).replace(/\s+/g,' '),phone=whatsapp(txt(b.phone,32))
  check(/^[1-9]\d{9,10}$/.test(phone),'Informe o telefone com DDD.')
  const doc=b.cpf?txt(b.cpf,18):null, email=b.email?txt(b.email,200).toLowerCase():null
  check(!doc||cpf(doc),'Confira o CPF.')
  check(!email||/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email),'Confira o e-mail.')
  const digits=doc?.replace(/\D/g,'')||null
  check(!one('SELECT 1 FROM manual_clients WHERE (phone=? AND lower(name)=lower(?)) OR cpf_key=?',phone,name,db.tag(digits)),'Cliente avulso já cadastrado.',409)
  const id=randomUUID()
  run('INSERT INTO manual_clients VALUES(?,?,?,?,?,?,?)',id,name,phone,db.encrypt('manual_clients.cpf',digits),email,Date.now(),db.tag(digits))
  return {id}
 }
 function get(id){
  const row=one('SELECT name,phone,cpf,email FROM manual_clients WHERE id=?',txt(id,36))
  check(row,'Cliente avulso não encontrado.',404)
  return Object.fromEntries(Object.entries(row).filter(([,v])=>v))
 }
 async function page(b){
  const q=typeof b.query==='string'?b.query.trim().slice(0,150):''
  const offset=b.offset??0,manual=b.manual===true
  check(Number.isSafeInteger(offset)&&offset>=0,'Página inválida.')
  const source=`SELECT id,name,phone,email,created,1 manual FROM manual_clients
    ${manual?'':"UNION ALL SELECT id,name,NULL phone,email,created,0 FROM users WHERE role='client'"}`
  const phone=/^[()+. 0-9-]+$/.test(q)?q.replace(/\D/g,''):''
  const where=q?"WHERE strpos(lower(name),lower(?))>0 OR strpos(lower(email),lower(?))>0 OR (?::text<>'' AND strpos(phone,?)>0)":''
  const projection=manual?'id,name,phone,created,manual':`p.*,
    CASE WHEN manual=1 THEN
      (SELECT count(*) FROM manual_visits m JOIN visits v ON v.id=m.visit WHERE m.contact=p.id AND v.status<>'Agendada')
    ELSE (SELECT count(*) FROM visits WHERE user=p.id AND status<>'Agendada') END n,
    CASE WHEN manual=1 THEN
      (SELECT coalesce(sum(o.value),0) FROM manual_visits m JOIN orders o ON o.ref=m.visit
       WHERE m.contact=p.id AND o.kind='avulsa' AND o.paid IS NOT NULL)
    ELSE (SELECT coalesce(sum(value),0) FROM orders WHERE user=p.id AND paid IS NOT NULL) END total`
  const rows=await db.page(`WITH people AS (${source}), page AS MATERIALIZED
    (SELECT * FROM people ${where} ORDER BY created DESC,id LIMIT 31 OFFSET ?)
    SELECT ${projection} FROM page p ORDER BY created DESC,id`,...(q?[q,q,phone,phone]:[]),offset)
  const more=rows.length>30
  if(more)rows.pop()
  return {rows,more}
 }
 return {add,get,page}
}
