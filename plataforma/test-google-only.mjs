import {testDB} from './prepare-test.mjs'
import {spawn} from 'node:child_process'
import {mkdtempSync,mkdirSync,rmSync} from 'node:fs'
import {tmpdir} from 'node:os'
import {join} from 'node:path'
import assert from 'node:assert/strict'
import {generateKeyPairSync,sign,scryptSync} from 'node:crypto'
import {openVault} from './vault.mjs'
const dir=mkdtempSync(join(tmpdir(),'inspecar-google-only-')),base='http://127.0.0.1:3840',owner='owner@gmail.com',client='123-test.apps.googleusercontent.com'
const testfolder=join(dir,'teste');mkdirSync(testfolder,{recursive:true})
const db=openVault(testfolder)
db.exec(`CREATE TABLE users(id TEXT PRIMARY KEY,name TEXT,email TEXT UNIQUE,hash TEXT,role TEXT,created INTEGER);
CREATE TABLE orders(id TEXT PRIMARY KEY,user TEXT REFERENCES users(id),kind TEXT,label TEXT,value INTEGER,plate TEXT,status TEXT,created INTEGER,paid INTEGER,pix TEXT,result TEXT,ref TEXT);`)
const password='password-only-test',hash='salt:'+scryptSync(password,'salt',64).toString('hex')
for(const [id,email] of [['legacy-gmail','old@gmail.com'],['legacy-work','old@company.example'],['legacy-external','old@example.org']])db.prepare("INSERT INTO users VALUES(?,?,?,?,'client',?)").run(id,'Cliente antigo',email,hash,Date.now())
db.prepare("INSERT INTO orders VALUES(?,?,?,?,?,?,?,?,?,?,?,?)").run('old-order','legacy-gmail','placa','Consulta histórica',3990,'ABC1D23','Pago',Date.now(),Date.now(),'','{}','')
db.activate()
await testDB(dir)
const {publicKey,privateKey}=generateKeyPairSync('rsa',{modulusLength:2048})
const jwk={...publicKey.export({format:'jwk'}),alg:'RS256',use:'sig',kid:'test'}
const proc=spawn(process.execPath,['--import','./deploy/mock-google.mjs','server.mjs'],{env:{...process.env,PUBLIC_ORIGIN:'',PORT:'3840',ADMIN_GOOGLE_EMAIL:owner,GOOGLE_CLIENT_ID:client,TEST_PUBLIC_KEY:JSON.stringify(jwk),MODE:'test',DATA_DIR:dir},stdio:['ignore','pipe','inherit']})
const session=()=>{let cookies={};return async(path,data,status=200)=>{const r=await fetch(base+path,{redirect:'manual',method:data==null?'GET':'POST',body:data==null?undefined:JSON.stringify(data),headers:{Cookie:Object.entries(cookies).map(([k,v])=>k+'='+v).join('; '),Origin:base}});for(const c of r.headers.getSetCookie()){const [k,v]=c.split(';')[0].split('=');cookies[k]=v}const text=await r.text();assert.equal(r.status,status,path+' '+text);return r.headers.get('content-type')?.includes('json')?JSON.parse(text):text}}
const enc=x=>Buffer.from(JSON.stringify(x)).toString('base64url')
async function google(req,email,sub,extra={},status=200,start){const {nonce,attempt}=start||await req('/api/google/start',{}),now=Math.floor(Date.now()/1000),header=enc({alg:'RS256',kid:'test'}),payload=enc({sub,iss:'https://accounts.google.com',email,email_verified:true,nonce,aud:client,iat:now,exp:now+300,name:'Conta Google',...extra}),data=header+'.'+payload;return req('/api/google',{attempt,credential:data+'.'+sign('RSA-SHA256',Buffer.from(data),privateKey).toString('base64url')},status)}
try{
 await new Promise((resolve,reject)=>{const timer=setTimeout(()=>reject(Error('startup')),6000);proc.stdout.on('data',b=>{if(String(b).includes(base)){clearTimeout(timer);resolve()}})})
 const old=session(),work=session(),other=session(),fresh=session(),admin=session(),attacker=session()
 // Valid historical passwords, new credentials and GET are all rejected.
 for(const req of [old,work,other,fresh])for(const email of ['old@gmail.com','old@example.org','fresh@gmail.com',owner]){
  await req('/api/auth',{email,password},404)
  await req('/api/auth',{register:true,name:'Teste',email,password},404)
 }
 await old('/api/auth',null,404)
 assert.equal((await old('/api/start')).me,null)
 await old('/api/me',null,401)
 // Verify legacy Gmail and Workspace binding and unchanged historical data.
 await google(old,'old@gmail.com','old-sub')
 assert.equal((await old('/api/start')).me.id,'legacy-gmail')
 assert.equal((await old('/api/me')).orders[0].id,'old-order')
 await google(work,'old@company.example','workspace-sub',{hd:'company.example'})
 assert.equal((await work('/api/start')).me.id,'legacy-work')
 // No takeover by a different sub, unverified email, or external mailbox.
 await google(attacker,'old@gmail.com','different-sub',{},409)
 await google(other,'old@example.org','external-sub',{},409)
 await google(session(),'old@gmail.com','unverified',{email_verified:false},401)
 assert.equal((await other('/api/start')).me,null)
 assert.equal((await attacker('/api/start')).me,null)
 await google(fresh,'fresh@example.org','new-google-sub')
 assert.equal((await fresh('/api/start')).me.role,'client')
 await fresh('/admin',null,404)
 await google(admin,owner,'owner-sub')
 await admin('/admin')
 await old('/api/out',{})
 await old('/api/me',null,401)
 await google(old,'old@gmail.com','old-sub')
 assert.equal((await old('/api/me')).orders[0].id,'old-order')
 const multi=session()
 const [first,second]=await Promise.all([1,2].map(()=>multi('/api/google/start',{isolated:true})))
 assert.ok(first.attempt&&second.attempt)
 assert.notEqual(first.attempt,second.attempt)
 await google(session(),'tabs@gmail.com','tabs',{},401,first)
 await google(multi,'tabs@gmail.com','tabs',{},200,first)
 await google(multi,'tabs@gmail.com','tabs',{},401,first)
 await google(multi,'tabs@gmail.com','tabs',{},200,second)
 assert.equal((await multi('/api/start')).me.role,'client')
 console.log('OK: duas abas, tentativa sem cookie, uso único.')
 console.log('OK: autenticação local encerrada, Gmail/Workspace legados vinculados sem perda de dados, Google exclusivo, sub protegido e contas externas legadas sem vinculação automática.')
}finally{proc.kill();await new Promise(r=>proc.once('exit',r));rmSync(dir,{recursive:true,force:true})}
