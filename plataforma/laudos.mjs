import {attachments} from './anexos.mjs'
import {randomUUID as uid,createHash} from 'node:crypto'
import {writeFileSync,unlinkSync,readFileSync} from 'node:fs'
import {reportScanner} from './scanner.mjs'
import {reportPhotos} from './fotos.mjs'
import {reportMaps} from './mapas.mjs'
import {renderReport} from './relatorio.mjs'
import {join} from 'node:path'

const stateNames={open:'Em elaboração',finished:'Finalizado',deleted:'Excluído'}
const docNames={signed:'Contrato final assinado por todas as partes',validation:'Relatório de validação do ITI',vehicle:'Documento do veículo (CRLV)',representative:'Comprovação de representação da loja'}
const basic=[
 'Identificação | Placa, chassi e etiquetas','Identificação | Vidros e gravações','Estrutura | Longarinas dianteiras','Estrutura | Longarinas traseiras','Estrutura | Colunas A, B e C','Estrutura | Torres de suspensão','Estrutura | Caixas de ar','Estrutura | Painéis dianteiro e traseiro','Estrutura | Assoalho e pontos de solda','Pintura | Espessura da pintura por painel','Pintura | Repinturas, massa e verniz','Pneus | Desgaste, danos e data de fabricação','Rodas | Trincas, amassados e reparos']
const mechanical=[...basic,'Motor | Nível e condição do óleo','Motor | Arrefecimento e vazamentos','Motor | Endoscopia e condição interna acessível','Motor | Ruídos anormais','Motor | Marcha lenta e funcionamento','Transmissão | Funcionamento do câmbio','Transmissão | Ruídos e vazamentos','Transmissão | Embreagem','Suspensão | Amortecedores, molas e buchas','Suspensão | Articulações e coifas','Freios | Discos, pastilhas e funcionamento','Freios | Fluido e vazamentos','Eletrônica | Scanner e módulos disponíveis','Quilometragem | Coerência entre módulos e registros','Quilometragem | Contato com concessionária quando possível','Rodagem | Teste autorizado pelo vendedor','Rodagem | Direção, retomada, vibrações e ruídos']
const defaultTemplate='CONTRATO DE PRESTAÇÃO DE SERVIÇOS DE VISTORIA VEICULAR\nIdentificador: {{codigo}}\nContratante: {{cliente}} — CPF: {{cpf}}\nLoja/vendedor: {{loja}} — identificação: {{documento_loja}}\nRepresentante: {{representante}} — CPF: {{cpf_representante}}\nPrestadora: {{prestadora}}\nVeículo: {{veiculo}} — placa {{placa}}\nServiço: {{servico}} — data: {{data}}\nValor e condições: {{valor}}\n\n[Inserir cláusulas aprovadas pela INSPECAR: escopo, limites, condições de pagamento, deslocamento, autorizações, uso de imagem e dados, cancelamento.]\n\nAssinaturas: contratante, representante da loja/vendedor e INSPECAR.'
const sha=x=>createHash('sha256').update(x).digest('hex')
function pdf(title,lines){
 const normalized=s=>String(s).replace(/[\u2010-\u2015]/g,'-').replace(/[\u2018\u2019]/g,"'").replace(/[\u201c\u201d]/g,'"').replace(/[^\x20-\xff\n]/g,'?')
 const wrap=s=>normalized(s).split('\n').flatMap(line=>{const chunks=[];while(line.length>86){let n=line.lastIndexOf(' ',86);if(n<20)n=86;chunks.push(line.slice(0,n));line=line.slice(n).trimStart()}chunks.push(line);return chunks})
 const words=lines.flatMap(wrap),pages=[]
 for(let p=0;p<Math.max(1,Math.ceil(words.length/43));p++)pages.push(words.slice(p*43,(p+1)*43))
 const obj=['<< /Type /Catalog /Pages 2 0 R >>','', '<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica /Encoding /WinAnsiEncoding >>']
 const hex=s=>Buffer.from(normalized(s),'latin1').toString('hex')
 const refs=[]
 for(let i=0;i<pages.length;i++){const pg=obj.length+1,stream=pg+1;refs.push(pg+' 0 R')
 const content=['BT /F1 17 Tf 45 790 Td <'+hex('INSPECAR | '+title)+'> Tj ET','BT /F1 10 Tf 45 758 Td 15 TL',...pages[i].map((x,n)=>(n?'T* ':'')+'<'+hex(x)+'> Tj'),'ET','BT /F1 9 Tf 45 34 Td <'+hex('Página '+(i+1)+' de '+pages.length)+'> Tj ET'].join('\n')
 obj.push('<< /Type /Page /Parent 2 0 R /MediaBox [0 0 595 842] /Resources << /Font << /F1 3 0 R >> >> /Contents '+stream+' 0 R >>','<< /Length '+Buffer.byteLength(content)+' >>\nstream\n'+content+'\nendstream')
 }
 obj[1]='<< /Type /Pages /Kids ['+refs.join(' ')+'] /Count '+refs.length+' >>'
 let out='%PDF-1.4\n',offsets=[0];obj.forEach((x,i)=>{offsets.push(out.length);out+=(i+1)+' 0 obj\n'+x+'\nendobj\n'})
 const at=out.length;out+='xref\n0 '+offsets.length+'\n0000000000 65535 f \n'+offsets.slice(1).map(x=>String(x).padStart(10,'0')+' 00000 n \n').join('')+'trailer\n<< /Size '+offsets.length+' /Root 1 0 R >>\nstartxref\n'+at+'\n%%EOF\n'
 return Buffer.from(out,'latin1')
}
export function createLaudos({db,run,one,all,check,txt,folder,read,ownerEmail,vault,contracts}){
 db.exec(`
 CREATE TABLE IF NOT EXISTS inspector_roles(email TEXT PRIMARY KEY,name TEXT NOT NULL,active INTEGER NOT NULL,changed INTEGER NOT NULL);
 CREATE TABLE IF NOT EXISTS inspection_templates(kind TEXT PRIMARY KEY,body TEXT NOT NULL,approved INTEGER NOT NULL,version INTEGER NOT NULL);
 CREATE TABLE IF NOT EXISTS inspection_jobs(visit TEXT PRIMARY KEY REFERENCES visits(id),assignee TEXT NOT NULL DEFAULT '',contract TEXT,contract_version INTEGER,required TEXT,verified INTEGER,verified_by TEXT,created INTEGER NOT NULL);
 CREATE TABLE IF NOT EXISTS inspection_documents(visit TEXT NOT NULL REFERENCES visits(id),kind TEXT NOT NULL,bytes BLOB NOT NULL,hash TEXT NOT NULL,uploaded INTEGER NOT NULL,actor TEXT NOT NULL,PRIMARY KEY(visit,kind));
 CREATE TABLE IF NOT EXISTS structured_reports(visit TEXT PRIMARY KEY REFERENCES visits(id),author TEXT NOT NULL,template_version INTEGER NOT NULL,checklist TEXT NOT NULL,answers TEXT NOT NULL,vehicle TEXT NOT NULL,km TEXT NOT NULL,conclusion TEXT NOT NULL,notes TEXT NOT NULL,video TEXT NOT NULL,status TEXT NOT NULL,created INTEGER NOT NULL,finished INTEGER,deleted INTEGER,revision INTEGER NOT NULL DEFAULT 0);
 CREATE TABLE IF NOT EXISTS inspection_document_archive(id TEXT PRIMARY KEY,visit TEXT NOT NULL,kind TEXT NOT NULL,bytes BLOB NOT NULL,hash TEXT NOT NULL,archived INTEGER NOT NULL,actor TEXT NOT NULL);
 CREATE TABLE IF NOT EXISTS inspection_audit(id TEXT PRIMARY KEY,visit TEXT,actor TEXT NOT NULL,event TEXT NOT NULL,detail TEXT NOT NULL,at INTEGER NOT NULL);
 `)
 for(const [k,b] of [['cautelar',basic.join('\n')],['completa',mechanical.join('\n')],['contract',defaultTemplate]])run('INSERT OR IGNORE INTO inspection_templates VALUES(?,?,0,1)',k,b)
 // Substitui apenas os rascunhos iniciais, preservando modelos editados e laudos congelados.
 const approved=JSON.parse(readFileSync(new URL('./checklists.json',import.meta.url),'utf8'))
 const items=obj=>Object.entries(obj).flatMap(([category,list])=>list.map(item=>category+' | '+item))
 run('INSERT OR IGNORE INTO inspection_templates VALUES(?,?,1,1)','express',items(approved.express).join('\n'))
 const internal=id=>one('SELECT * FROM internal_visits WHERE visit=?',id)
 const purpose=id=>JSON.parse(one('SELECT offer FROM intake WHERE id=?',id)?.offer||'{}').purpose
 const approvedBasic=items(approved.cautelar)
 const approvedMechanical=[...approvedBasic,...items(approved.completa)]
 for(const [k,body] of [['cautelar',approvedBasic.join('\n')],['completa',approvedMechanical.join('\n')]])run('UPDATE inspection_templates SET body=?,approved=1,version=2 WHERE kind=? AND version=1 AND approved=0',body,k)
 const isStaff=email=>!!one('SELECT email FROM inspector_roles WHERE email=? AND active=1',email)
 const audit=(visit,actor,event,detail='')=>run('INSERT INTO inspection_audit VALUES(?,?,?,?,?,?)',uid(),visit,actor,event,detail,Date.now())
 const atomic=fn=>{db.exec('BEGIN IMMEDIATE');try{const x=fn();db.exec('COMMIT');return x}catch(e){db.exec('ROLLBACK');throw e}}
 const scanner=reportScanner({db,one,all,run,check,folder,vault,atomic})
 const media=attachments({db,vault,folder})
 const photos=reportPhotos({db,one,all,run,check,folder,vault,atomic})
 db.exec('CREATE TABLE IF NOT EXISTS vehicle_models(id TEXT PRIMARY KEY, name TEXT NOT NULL, meta TEXT NOT NULL)')
 const maps=reportMaps({db,run,one,folder,vault,check})
 const job=id=>one('SELECT * FROM inspection_jobs WHERE visit=?',id)
 const report=id=>one('SELECT * FROM structured_reports WHERE visit=?',id)
 const visit=id=>one('SELECT * FROM visits WHERE id=?',id)
 const template=k=>one('SELECT * FROM inspection_templates WHERE kind=?',k)
 const prepare=id=>run('INSERT OR IGNORE INTO inspection_jobs(visit,created) VALUES(?,?)',id,Date.now())
 const ready=id=>{if(internal(id))return true;const v=visit(id),j=job(id),c=v?contracts.visitState(v):{exists:false};return j?.contract?!!(j.verified&&JSON.parse(j.required).every(k=>one('SELECT 1 FROM inspection_documents WHERE visit=? AND kind=?',id,k))):c.ready}
 const clientData=id=>{const j=job(id),r=report(id),v=visit(id);return {contract:!!j?.contract,verified:ready(id),signed:!!one("SELECT 1 FROM inspection_documents WHERE visit=? AND kind='signed'",id),video:v?.status==='Liberada'&&r?.status==='finished'?r.video:'',reportStatus:r?stateNames[r.status]:null}}
 function youtube(value){if(!value)return '';let u;try{u=new URL(value)}catch{check(false,'Link do YouTube inválido')}check(u.protocol==='https:'&&!u.username&&!u.password&&!u.port&&['youtube.com','www.youtube.com','youtu.be','m.youtube.com'].includes(u.hostname),'Use um link HTTPS de vídeo do YouTube')
 const id=u.hostname==='youtu.be'?u.pathname.slice(1):u.pathname==='/watch'?u.searchParams.get('v'):u.pathname.match(/^\/(?:shorts|live)\/([\w-]+)$/)?.[1];check(/^[\w-]{11}$/.test(id||''),'Informe o link de um vídeo específico');return 'https://www.youtube.com/watch?v='+id}
 function getCheck(t){const a=t.body.split('\n').map(x=>x.trim()).filter(Boolean);check(a.length>0&&a.length<=700&&a.every(x=>x.length<=180&&x.includes('|')&&x.split('|').every(y=>y.trim()))&&new Set(a).size===a.length,'Use uma linha por item: Categoria | Item (até 700)');return a}
 function canWork(id,me,owner){const v=visit(id),j=job(id);check(v&&(owner||(!internal(id)&&me?.role==='inspector'&&j?.assignee===me.email)),'Vistoria não encontrada',404);return v}
 function canOwner(owner){check(owner,'Somente o proprietário',404)}
 const summary=id=>{const j=job(id),r=report(id);return {assignee:j?.assignee||'',newContracts:contracts.visitState(visit(id)),contract:!!j?.contract,verified:ready(id),required:j?.required?JSON.parse(j.required):[],documents:all('SELECT kind,hash,uploaded,actor FROM inspection_documents WHERE visit=?',id),report:r?{...r,checklist:JSON.parse(r.checklist),answers:JSON.parse(r.answers)}:null}}
 const detail=(id,owner)=>{const x=summary(id);x.digital=!!internal(id)||contracts.digitalTarget(id);if(internal(id))x.client=JSON.parse(internal(id).customer).name||'Avulsa';x.delivery=contracts.staffDelivery(id);if(!owner){delete x.documents;delete x.required}return x}
 const upload=async q=>{let n=0;const a=[];for await(const c of q){n+=c.length;check(n<=10*1024*1024,'Arquivo de até 10 MB');a.push(c)}const b=Buffer.concat(a);check(b.subarray(0,5).toString()==='%PDF-'&&b.subarray(-2048).includes(Buffer.from('%%EOF')),'Envie o PDF digital original');return b}
 function download(r,buf,name,inline=false){r.writeHead(200,{'Content-Type':'application/pdf','Content-Disposition':(inline?'inline':'attachment')+'; filename="'+name+'.pdf"','Content-Length':buf.length,'Cache-Control':'no-store'});r.end(buf)}
 async function handle({q,r,url,path,post,me,owner,send,active}){
 const actor=owner?ownerEmail:me?.email
 if(path==='/api/laudos/data'&&!post){
  check(owner||me?.role==='inspector','Página não encontrada',404)
  const rows=owner?all('SELECT v.*,u.name client FROM visits v JOIN users u ON u.id=v.user ORDER BY day DESC'):all("SELECT v.id,v.plate,v.service,v.day,v.status FROM visits v JOIN inspection_jobs j ON j.visit=v.id WHERE j.assignee=? AND NOT EXISTS(SELECT 1 FROM internal_visits iv WHERE iv.visit=v.id) AND NOT EXISTS(SELECT 1 FROM structured_reports sr WHERE sr.visit=v.id AND sr.status='deleted') ORDER BY day DESC",actor)
  return send({owner,visits:rows.map(v=>({...v,pdfId:v.report||null,...detail(v.id,owner)})),...(owner?{staff:all('SELECT * FROM inspector_roles ORDER BY name'),templates:all("SELECT * FROM inspection_templates WHERE kind!='express'"),audit:all('SELECT * FROM inspection_audit ORDER BY at DESC LIMIT 150'),docNames}: {})})
 }
 if(path==='/api/laudos/modelos'){
  check(active()&&(owner||(me?.role==='inspector'&&isStaff(actor))),'Acesso indisponível',404)
  if(post){
   canOwner(owner)
   const body=await read(q,true)
   check(active(),'Sessão expirada',401)
   const fields=['brand','model','generation','years','body']
   const meta={}
   for(const key of fields){
    const value=body?.[key]
    check(typeof value==='string'&&value.length<=60,'Dados do modelo inválidos.')
    meta[key]=value.trim()
   }
   check(meta.brand&&meta.model,'Preencha a marca e o modelo.')
   const titles=['Frente','Traseira','Lateral esquerda','Lateral direita','Superior']
   const views=maps.validate(body.views,false)
   check(views.length===5&&views.every((v,i)=>!v.marks.length&&v.title===titles[i]),'Envie os cinco desenhos originais sem pintura.')
   const name=fields.map(k=>meta[k]).filter(Boolean).join(' · '),id=uid()
   vault.fileWrite(id,Buffer.from(JSON.stringify(views)))
   try{atomic(()=>run('INSERT INTO vehicle_models VALUES(?,?,?)',id,name,JSON.stringify(meta)))}
   catch(error){if(!one('SELECT id FROM vehicle_models WHERE id=?',id))unlinkSync(join(folder,id));throw error}
   return send({id,name})
  }
  if(!owner){
   const id=url.searchParams.get('visit')
   canWork(id,me,owner)
   const current=report(id)
   check(current?.status==='open'&&current.author===actor,'Laudo indisponível',404)
  }
  const model=url.searchParams.get('model')
  if(!model)return send({models:all('SELECT id,name FROM vehicle_models ORDER BY name COLLATE NOCASE')})
  const row=one('SELECT id FROM vehicle_models WHERE id=?',model)
  check(row,'Modelo indisponível',404)
  return send({views:JSON.parse(vault.fileRead(row.id).toString())})
 }
 if(path==='/api/laudos/scanner'){
  const id=url.searchParams.get('id'),file=url.searchParams.get('file')
  const authorize=()=>{
   check(active()&&(owner||(me.role==='inspector'&&isStaff(actor))),'Acesso indisponível',404)
   const v=canWork(id,me,owner),a=report(id)
   check(v.service==='completa'&&a&&(owner||a.author===actor)&&['open','finished'].includes(a.status),'Laudo indisponível',404)
   if(post)check(a.status==='open'&&ready(id),'O laudo está fechado ou bloqueado.',409)
   return a
  }
  authorize()
  if(post){
   const revision=url.searchParams.get('revision')
   check(revision!==null&&/^\d+$/.test(revision))
   let name
   try{name=decodeURIComponent(q.headers['x-scanner-name']||'')}catch{check(false,'Nome de arquivo inválido.')}
   return send(await scanner.upload(q,id,actor,Number(revision),name,authorize))
  }
  if(file)return await scanner.preview(id,file,actor,r,authorize)
  return send(scanner.list(id))
 }
 if(path==='/api/laudos/foto'){
  const id=url.searchParams.get('id'),file=url.searchParams.get('file')
  const authorize=()=>{
   check(active()&&(owner||(me.role==='inspector'&&isStaff(actor))),'Acesso indisponível',404)
   canWork(id,me,owner)
   const a=report(id)
   check(a&&(owner||a.author===actor)&&['open','finished'].includes(a.status),'Laudo indisponível',404)
   if(post)check(a.status==='open'&&ready(id),'O laudo está fechado ou bloqueado.',409)
   return a
  }
  authorize()
  if(post){
   const revision=url.searchParams.get('revision')
   check(revision!==null&&/^\d+$/.test(revision))
   return send(await photos.upload(q,id,actor,Number(revision),authorize))
  }
  if(file)return photos.download(id,file,r,actor,url.searchParams.get('original')==='1')
  return send({photos:photos.list(id)})
 }
 if(path==='/api/laudos/mapas'&&!post){
  const id=url.searchParams.get('id')
  canWork(id,me,owner)
  const current=report(id)
  check(current?.status==='open'&&(owner||current.author===actor),'Laudo indisponível',404)
  return send({revision:current.revision,maps:maps.load(id),photos:photos.list(id),scanner:visit(id).service==='completa'?scanner.list(id):undefined})
 }
 if(path==='/api/laudos/pdf'&&!post){
  const id=url.searchParams.get('id'),v=canWork(id,me,owner),a=report(id);check(v.report&&a?.status==='finished'&&(owner||a.author===actor),'Laudo indisponível',404)
  return download(r,vault.fileRead(v.report),'inspecar-laudo-'+v.plate)
 }
 if(path==='/api/laudos/document'){
  const id=url.searchParams.get('id'),kind=url.searchParams.get('kind'),v=visit(id),j=job(id)
  check(v&&j?.contract&&(owner||(me?.role==='client'&&v.user===me.id&&['original','signed'].includes(kind))),'Documento indisponível',404)
  if(!post){const doc=one('SELECT storage,hash FROM inspection_documents WHERE visit=? AND kind=?',id,kind)
   check(doc?.storage,'Documento não encontrado',404)
   const b=vault.fileRead(doc.storage)
   check(sha(b)===doc.hash,'Falha de integridade do documento.',500)
   return download(r,b,'inspecar-'+kind,kind==='original'&&url.searchParams.get('preview')==='1')}
  check(kind!=='original'&&JSON.parse(j.required).includes(kind)&&(!j.verified&&!report(id)),'Documentos bloqueados ou tipo inválido')
  const b=await upload(q)
  if(kind==='signed')check(b.includes(Buffer.from('/ByteRange'))&&b.includes(Buffer.from('/Contents')),'O PDF não contém campos de assinatura digital reconhecíveis. Envie o original assinado; a validade será conferida no ITI.')
  check(active(),'Sessão expirada.',401)
  const prev=one('SELECT storage FROM inspection_documents WHERE visit=? AND kind=?',id,kind)
  const storage=media.write(b)
  try{atomic(()=>{
   const fresh=job(id)
   check(fresh&&!fresh.verified&&!report(id)&&fresh.contract===j.contract,'Contrato alterado ou já conferido')
   run("INSERT INTO inspection_documents VALUES(?,?,X'',?,?,?,?) ON CONFLICT(visit,kind) DO UPDATE SET storage=excluded.storage,hash=excluded.hash,uploaded=excluded.uploaded,actor=excluded.actor",id,kind,sha(b),Date.now(),actor,storage)
   audit(id,actor,'documento enviado',kind+' '+sha(b))
  })}catch(e){media.drop(storage);throw e}
  media.drop(prev?.storage)
  return send({ok:true})
 }
 check(post,'Página não encontrada',404)
 check(owner||me?.role==='inspector','Página não encontrada',404)
 const b=await read(q,path==='/api/laudos/save'||path==='/api/laudos/finish')
 if(!owner)check(isStaff(actor),'Acesso revogado',404)
 if(path==='/api/laudos/staff'){
  canOwner(owner);const email=txt(b.email).toLowerCase();check(/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)&&email!==ownerEmail&&email!=='admin@inspecar.local','E-mail inválido');check(typeof b.active==='boolean')
  run('INSERT INTO inspector_roles VALUES(?,?,?,?) ON CONFLICT(email) DO UPDATE SET name=excluded.name,active=excluded.active,changed=excluded.changed',email,txt(b.name,90),Number(b.active),Date.now());audit(null,actor,b.active?'avaliador autorizado':'avaliador revogado',email);return send({})
 }
 if(path==='/api/laudos/template'){
  canOwner(owner);check(['cautelar','completa','contract'].includes(b.kind));const body=txt(b.body,60000)
  if(b.kind!=='contract')getCheck({body})
  else {check(['codigo','cliente','cpf','loja','documento_loja','representante','cpf_representante','prestadora','veiculo','placa','servico','data','valor'].every(k=>body.includes('{{'+k+'}}')),'Mantenha todos os campos obrigatórios do modelo');if(b.approved)check(!body.includes('[Inserir cláusulas'),'Substitua o texto provisório por cláusulas aprovadas')}
  run('UPDATE inspection_templates SET body=?,approved=?,version=version+1 WHERE kind=?',body,Number(b.approved===true),b.kind);audit(null,actor,'modelo atualizado',b.kind);return send({})
 }
 const id=txt(b.id,80),v=canWork(id,me,owner),j=job(id),current=report(id)
 if(internal(id))check(owner&&['start','save','finish','delete'].includes(path.split('/').pop()),'Acesso indisponível',404)
 if(path==='/api/laudos/seller-invite')return send(contracts.resend(id,me.id))
 if(path==='/api/laudos/assign'){
  canOwner(owner);check(v.status==='Agendada'&&!current,'Atribuição bloqueada após início');const email=b.email?txt(b.email).toLowerCase():'';check(!email||isStaff(email),'Avaliador não autorizado');prepare(id);run('UPDATE inspection_jobs SET assignee=? WHERE visit=?',email,id);audit(id,actor,'atribuição',email||'Proprietário');return send({})
 }
 if(path==='/api/laudos/contract'){
  canOwner(owner);check(!process.env.PUBLIC_ORIGIN,'Use a área Contratos padronizados para emitir novos documentos.',410);check(!contracts.visitState(v).exists,'Use os contratos padronizados');check(v.status==='Agendada'&&!current&&!j?.verified&&!j?.contract,'Contrato já criado ou vistoria iniciada');check(!contracts.visitState(v).exists,'Use os contratos padronizados já emitidos');const t=template('contract');check(t.approved,'O modelo de contrato está em rascunho. Revise e aprove em Modelos e checklists antes de gerar.')
  const customer=one('SELECT name FROM users WHERE id=?',v.user)
  check(customer?.name,'Cliente não encontrado nesta vistoria')
  const field=(key,label,max)=>{const value=b[key];check(typeof value==='string'&&value.trim()&&value.length<=max,'Preencha corretamente: '+label+' (até '+max+' caracteres).');return value.trim()}
  const vars={codigo:id,cliente:customer.name,cpf:field('cpf','CPF do cliente',25),loja:field('loja','Loja ou vendedor',150),documento_loja:field('documento_loja','CNPJ/CPF da loja ou vendedor',30),representante:field('representante','Representante que assinará',150),cpf_representante:field('cpf_representante','CPF do representante',25),prestadora:field('prestadora','Razão social e CNPJ/CPF da INSPECAR',180),veiculo:field('veiculo','Marca, modelo, ano e versão',150),placa:v.plate,servico:v.service==='cautelar'?'Vistoria cautelar':'Vistoria mecânica completa',data:v.day,valor:field('valor','Valor e condições contratadas',500)}
  const text=t.body.replace(/\{\{(\w+)\}\}/g,(m,k)=>Object.hasOwn(vars,k)?vars[k]:m);check(!text.includes('{{'),'Campo desconhecido no modelo')
  const req=['signed','validation','vehicle','representative'],bytes=pdf('Contrato de vistoria',text.split('\n'))
  atomic(()=>{prepare(id);run('UPDATE inspection_jobs SET contract=?,contract_version=?,required=? WHERE visit=?',sha(bytes),t.version,JSON.stringify(req),id);run("INSERT INTO inspection_documents VALUES(?,?,X'',?,?,?,?)",id,'original',sha(bytes),Date.now(),actor,media.write(bytes));audit(id,actor,'contrato gerado',sha(bytes))});return send({ok:true})
 }
 if(path==='/api/laudos/reset'){
  canOwner(owner);check(v.status==='Agendada'&&j?.contract&&!current,'Não é possível invalidar após início')
  const reason=txt(b.reason,500)
  atomic(()=>{for(const d of all('SELECT * FROM inspection_documents WHERE visit=?',id))run('INSERT INTO inspection_document_archive VALUES(?,?,?,?,?,?,?,?)',uid(),id,d.kind,d.bytes,d.hash,Date.now(),actor,d.storage);run('DELETE FROM inspection_documents WHERE visit=?',id);run('UPDATE inspection_jobs SET contract=NULL,contract_version=NULL,required=NULL,verified=NULL,verified_by=NULL WHERE visit=?',id);audit(id,actor,'contrato invalidado e arquivado',reason)});return send({})
 }
 if(path==='/api/laudos/verify'){
  canOwner(owner);check(v.status==='Agendada'&&j?.contract&&!current&&!j.verified,'Contrato não disponível para conferência')
  check(b.signers===true&&b.integrity===true&&b.docs===true&&b.authority===true,'Confirme todas as verificações')
  check(JSON.parse(j.required).every(k=>one('SELECT 1 FROM inspection_documents WHERE visit=? AND kind=?',id,k)),'Faltam documentos obrigatórios')
  const signed=one("SELECT hash FROM inspection_documents WHERE visit=? AND kind='signed'",id);check(signed.hash!==j.contract,'O PDF enviado é igual ao original não assinado')
  const proof=txt(b.proof,500);const hashes=all('SELECT kind,hash FROM inspection_documents WHERE visit=?',id).map(d=>d.kind+':'+d.hash).join(' | ');atomic(()=>{run('UPDATE inspection_jobs SET verified=?,verified_by=? WHERE visit=?',Date.now(),actor,id);audit(id,actor,'conferência manual das assinaturas e documentos',proof+' | '+hashes)});return send({})
 }
 if(path==='/api/laudos/start'){
  check(v.status==='Agendada'&&!current&&ready(id),'A vistoria só começa após conferência do contrato e dos documentos');const t=template(v.service);check(t?.approved,'O proprietário precisa aprovar o checklist')
  const checklist=[...new Set([...getCheck(t),...contracts.extras(v)])]
  atomic(()=>{run('INSERT INTO structured_reports(visit,author,template_version,checklist,answers,vehicle,km,conclusion,notes,video,status,created) VALUES(?,?,?,?,?,?,?,?,?,?,?,?)',id,actor,t.version,JSON.stringify(checklist),'{}','','','','','','open',Date.now());audit(id,actor,'laudo iniciado','Checklist v'+t.version)});return send({})
 }
 if(path==='/api/laudos/save'||path==='/api/laudos/finish'){
  check(current?.status==='open'&&ready(id)&&(owner||current.author===actor),'Laudo indisponível para edição');check(b.revision===current.revision,'O laudo foi alterado em outra sessão. Atualize a página.')
  const checklist=JSON.parse(current.checklist),answers={};check(b.answers&&typeof b.answers==='object'&&!Array.isArray(b.answers))
  for(let i=0;i<checklist.length;i++){
   const a=b.answers[i];if(!a||!a.status)continue
   check(['OK','Atenção','Reprovado','Não aplicável','Não verificado'].includes(a.status),'Resposta inválida')
   const note=typeof a.note==='string'?a.note.trim().slice(0,500):'';if(path.endsWith('/finish')&&a.status!=='OK')check(note,'Justifique o item '+(i+1));answers[i]={status:a.status,note}
  }
  const vehicle=String(b.vehicle||'').trim().slice(0,150),km=String(b.km||'').trim().slice(0,80),conclusion=String(b.conclusion||''),notes=String(b.notes||'').trim().slice(0,2500),video=current.video
  check(['','Aprovado','Aprovado com ressalvas','Reprovado','Inconclusivo'].includes(conclusion))
  check(b.maps!==undefined||!maps.lookup(id),'Há um mapa salvo. Atualize a página antes de continuar.',409)
  const views=maps.validate(b.maps===undefined?[]:b.maps,path.endsWith('/finish'))
  check(active(),'Sessão expirada.',401)
  const diagnosis=scanner.prepare(id,actor,current.revision,b.scanner,v.service==='completa')
  const evidence=photos.prepare(id,actor,current.revision,b.photos,checklist,views,path.endsWith('/finish'),b.removedPhotos)
  if(path.endsWith('/save')){maps.save(id,views,atomic,()=>{evidence.commit();diagnosis.commit();run('UPDATE structured_reports SET answers=?,vehicle=?,km=?,conclusion=?,notes=?,revision=revision+1 WHERE visit=?',JSON.stringify(answers),vehicle,km,conclusion,notes,id);audit(id,actor,'rascunho salvo')});evidence.clean();diagnosis.clean();return send({})}
  check(Object.keys(answers).length===checklist.length&&vehicle&&km&&conclusion&&notes,'Preencha todos os itens, identificação, quilometragem, conclusão e observações')
  if(conclusion==='Aprovado')check(!Object.values(answers).some(a=>['Reprovado','Não verificado','Atenção'].includes(a.status)),'Revise a conclusão: há itens com ressalvas ou não verificados')
  const author=one('SELECT name FROM inspector_roles WHERE email=?',current.author)?.name||'Neto'
  const file=uid(),base=renderReport({scanner:diagnosis.info,id,plate:v.plate,day:v.day,service:v.service,vehicle,km,author,conclusion,notes,answers,checklist,views,photos:evidence.photos,version:current.template_version,purpose:purpose(id),internal:!!internal(id),client:internal(id)?JSON.parse(internal(id).customer).name:one('SELECT name FROM users WHERE id=?',v.user)?.name})
  const bytes=diagnosis.info.files.length?await diagnosis.merge(base):base
  if(diagnosis.info.files.length){
   const fresh=report(id)
   check(active()&&(owner||isStaff(actor)),'Sessão expirada.',401)
   check(canWork(id,me,owner).service==='completa'&&fresh?.status==='open'&&fresh.revision===current.revision&&ready(id),'O laudo mudou durante a geração. Atualize a página.',409)
  }
  const filePath=join(folder,file);vault.fileWrite(file,bytes)
  try{maps.save(id,[],atomic,()=>{evidence.commit();diagnosis.commit();run('INSERT INTO files VALUES(?,?,?,?,?,?,?)',file,'Laudo '+v.plate,'report',id,v.user,'application/pdf',Date.now());run("UPDATE visits SET status='Realizada',report=? WHERE id=?",file,id);run("UPDATE structured_reports SET answers=?,vehicle=?,km=?,conclusion=?,notes=?,status='finished',finished=?,revision=revision+1 WHERE visit=?",JSON.stringify(answers),vehicle,km,conclusion,notes,Date.now(),id);audit(id,actor,'laudo finalizado',sha(bytes))})}catch(e){unlinkSync(filePath);throw e}evidence.clean();diagnosis.clean();return send({})
 }
 if(path==='/api/laudos/video'){
  check(current?.status==='finished'&&(owner||current.author===actor),'Laudo não finalizado');const video=youtube(b.video);check(video,'Informe um vídeo');run('UPDATE structured_reports SET video=? WHERE visit=?',video,id);audit(id,actor,'vídeo vinculado',video);return send({})
 }
 if(path==='/api/laudos/delete'){
  canOwner(owner);check(current&&current.status!=='deleted','Laudo não encontrado');atomic(()=>{run("UPDATE structured_reports SET status='deleted',deleted=? WHERE visit=?",Date.now(),id);run("UPDATE visits SET report=NULL,status=CASE WHEN status='Liberada' THEN 'Realizada' ELSE status END WHERE id=?",id);audit(id,actor,'laudo excluído do acesso',txt(b.reason,500))});return send({})
 }
 check(false,'Página não encontrada',404)
 }
 return {isStaff,handle,clientData,prepare,report,job,ready}
}
