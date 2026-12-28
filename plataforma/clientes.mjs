// Contatos internos são independentes das identidades Google.
import {randomUUID} from 'node:crypto'
import {cpf, whatsapp} from './digital.mjs'
export function directory({db,run,one,all,check,txt}){
 db.exec(`CREATE TABLE IF NOT EXISTS manual_clients(
   id TEXT PRIMARY KEY, name TEXT NOT NULL CHECK(length(trim(name)) BETWEEN 1 AND 150),
   phone TEXT NOT NULL CHECK(length(phone) IN (10,11) AND phone NOT GLOB '*[^0-9]*'),
   cpf TEXT UNIQUE CHECK(length(cpf)=11), email TEXT, created INTEGER NOT NULL,
   UNIQUE(phone,name COLLATE NOCASE));
 CREATE TABLE IF NOT EXISTS manual_visits(
   visit TEXT PRIMARY KEY REFERENCES internal_visits(visit) ON DELETE CASCADE,
   contact TEXT NOT NULL REFERENCES manual_clients(id));
 CREATE INDEX IF NOT EXISTS manual_by_contact ON manual_visits(contact);
 CREATE INDEX IF NOT EXISTS manual_recent ON manual_clients(created DESC,id);
 CREATE INDEX IF NOT EXISTS users_by_role ON users(role,created DESC);
 CREATE INDEX IF NOT EXISTS visits_by_user ON visits(user,status);
 CREATE INDEX IF NOT EXISTS visits_day ON visits(day DESC);
 CREATE INDEX IF NOT EXISTS orders_ref_kind ON orders(ref,kind,paid);
 CREATE INDEX IF NOT EXISTS visits_status_day ON visits(status,day);
 CREATE INDEX IF NOT EXISTS orders_paid_month ON orders(paid,value) WHERE paid IS NOT NULL;
 CREATE INDEX IF NOT EXISTS orders_recent ON orders(created DESC);
 CREATE INDEX IF NOT EXISTS orders_client_paid ON orders(user,paid) WHERE paid IS NOT NULL;
 CREATE INDEX IF NOT EXISTS cases_by_user ON cases(user);
 CREATE INDEX IF NOT EXISTS files_parent ON files(parent);
 CREATE INDEX IF NOT EXISTS photos_listing ON photos(listing);
 CREATE INDEX IF NOT EXISTS contracts_target ON contracts_v3(target,active,kind);
 CREATE INDEX IF NOT EXISTS contracts_buyer ON contracts_v3(buyer,active,created DESC);
 CREATE INDEX IF NOT EXISTS contracts_seller ON contracts_v3(seller_user,active,created DESC);
 CREATE INDEX IF NOT EXISTS intake_pending ON intake(expires) WHERE done=0;
 CREATE INDEX IF NOT EXISTS jobs_assignee ON inspection_jobs(assignee);
 CREATE INDEX IF NOT EXISTS photo_expiry ON report_photos(created) WHERE draft_revision IS NOT NULL;`)
 function add(b){
  const name=txt(b.name,150).replace(/\s+/g,' '),phone=whatsapp(txt(b.phone,32))
  check(/^[1-9]\d{9,10}$/.test(phone),'Informe o telefone com DDD.')
  const doc=b.cpf?txt(b.cpf,18):null, email=b.email?txt(b.email,200).toLowerCase():null
  check(!doc||cpf(doc),'Confira o CPF.')
  check(!email||/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email),'Confira o e-mail.')
  const digits=doc?.replace(/\D/g,'')||null
  check(!one('SELECT 1 FROM manual_clients WHERE (phone=? AND name=? COLLATE NOCASE) OR cpf=?',phone,name,digits),'Cliente avulso já cadastrado.',409)
  const id=randomUUID()
  run('INSERT INTO manual_clients VALUES(?,?,?,?,?,?)',id,name,phone,digits,email,Date.now())
  return {id}
 }
 function get(id){
  const row=one('SELECT name,phone,cpf,email FROM manual_clients WHERE id=?',txt(id,36))
  check(row,'Cliente avulso não encontrado.',404)
  return Object.fromEntries(Object.entries(row).filter(([,v])=>v))
 }
 function page(b){
  const q=typeof b.query==='string'?b.query.trim().slice(0,150):''
  const offset=b.offset??0,manual=b.manual===true
  check(Number.isSafeInteger(offset)&&offset>=0,'Página inválida.')
  const source=`SELECT id,name,phone,email,created,1 manual FROM manual_clients
    ${manual?'':"UNION ALL SELECT id,name,NULL phone,email,created,0 FROM users WHERE role='client'"}`
  const phone=/^[()+. 0-9-]+$/.test(q)?q.replace(/\D/g,''):''
  const where=q?"WHERE instr(lower(name),lower(?)) OR instr(lower(email),lower(?)) OR (?<>'' AND instr(phone,?))":''
  const projection=manual?'id,name,phone,created,manual':`p.*,
    CASE WHEN manual=1 THEN
      (SELECT count(*) FROM manual_visits m JOIN visits v ON v.id=m.visit WHERE m.contact=p.id AND v.status<>'Agendada')
    ELSE (SELECT count(*) FROM visits WHERE user=p.id AND status<>'Agendada') END n,
    CASE WHEN manual=1 THEN
      (SELECT coalesce(sum(o.value),0) FROM manual_visits m JOIN orders o ON o.ref=m.visit
       WHERE m.contact=p.id AND o.kind='avulsa' AND o.paid IS NOT NULL)
    ELSE (SELECT coalesce(sum(value),0) FROM orders WHERE user=p.id AND paid IS NOT NULL) END total`
  const rows=all(`WITH people AS (${source}), page AS MATERIALIZED
    (SELECT * FROM people ${where} ORDER BY created DESC,id LIMIT 31 OFFSET ?)
    SELECT ${projection} FROM page p ORDER BY created DESC,id`,...(q?[q,q,phone,phone]:[]),offset)
  const more=rows.length>30
  if(more)rows.pop()
  return {rows,more}
 }
 return {add,get,page}
}
