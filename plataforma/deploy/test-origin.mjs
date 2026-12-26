import {spawn} from 'node:child_process'
import {mkdtempSync,mkdirSync,renameSync,rmSync} from 'node:fs'
import {tmpdir} from 'node:os'
import {join} from 'node:path'
import {generateKeyPairSync,sign} from 'node:crypto'
import http from 'node:http'
import assert from 'node:assert/strict'
import {openVault} from '../vault.mjs'
const dir=mkdtempSync(join(tmpdir(),'inspecar-vps-')),host='vistoriasinspecar.com.br',client='123-test.apps.googleusercontent.com'
const data=join(dir,'real'),creds=join(dir,'credentials')
mkdirSync(data);mkdirSync(creds)
const db=openVault(data)
db.activate()
renameSync(join(data,'.test-key'),join(creds,'inspecar-db-key'))
const {publicKey,privateKey}=generateKeyPairSync('rsa',{modulusLength:2048})
const jwk={...publicKey.export({format:'jwk'}),alg:'RS256',use:'sig',kid:'test'}
const child=spawn(process.execPath,['--import','./deploy/mock-google.mjs','server.mjs'],{env:{...process.env,PORT:'3892',GOOGLE_CLIENT_ID:client,ADMIN_GOOGLE_EMAIL:'owner@gmail.com',PUBLIC_ORIGIN:'https://'+host,MODE:'catalog',DATA_DIR:dir,CREDENTIALS_DIRECTORY:creds,TEST_PUBLIC_KEY:JSON.stringify(jwk)},stdio:['ignore','pipe','inherit']})
function call(path,body,headers={}){return new Promise((resolve,reject)=>{
const req=http.request({hostname:'127.0.0.1',port:3892,path,method:body?'POST':'GET',headers:{host,origin:'https://'+host,...headers}},res=>{let text='';res.on('data',b=>text+=b);res.on('end',()=>resolve({code:res.statusCode,h:res.headers,text}))})
req.on('error',reject);req.end(body?JSON.stringify(body):undefined)
})}
try{
 await new Promise((resolve,reject)=>{const timer=setTimeout(()=>reject(Error('startup')),6000);child.stdout.on('data',b=>{if(String(b).includes(host)){clearTimeout(timer);resolve()}})})
 for(const p of ['/','/index.html','/politica-de-privacidade.html','/healthz','/carros.webp','/neto.jpg','/placa.js','/style.css'])assert.equal((await call(p)).code,200,p)
 assert.equal(JSON.parse((await call('/healthz')).text).storage,'encrypted')
 const b={email:'admin@inspecar.local',password:'invalid'}
 assert.equal((await call('/api/google/start',{}, {origin:'https://example.org'})).code,403)
 assert.equal((await call('/api/auth',b,{origin:'https://example.org'})).code,403)
 assert.equal((await call('/api/auth',b)).code,404)
 assert.equal((await call('/admin')).code,404)
 const start=await call('/api/google/start',{})
 assert.equal(start.code,200);assert.match(start.h['set-cookie'][0],/Secure/);assert.match(start.h['set-cookie'][0],/HttpOnly/)
 const enc=x=>Buffer.from(JSON.stringify(x)).toString('base64url'),now=Math.floor(Date.now()/1000)
 const token=enc({alg:'RS256',kid:'test'})+'.'+enc({sub:'test-user',iss:'https://accounts.google.com',email:'customer@gmail.com',email_verified:true,nonce:JSON.parse(start.text).nonce,aud:client,iat:now,exp:now+300,name:'Cliente'})
 const r=await call('/api/google',{credential:token+'.'+sign('RSA-SHA256',Buffer.from(token),privateKey).toString('base64url')},{cookie:start.h['set-cookie'][0].split(';')[0]})
 assert.equal(r.code,200);assert.match(r.h['set-cookie'][0],/Secure/);assert.match(r.h['set-cookie'][0],/HttpOnly/);assert.match(r.h['set-cookie'][0],/SameSite=Strict/)
 assert.equal((await call('/api/buy',{}, {cookie:r.h['set-cookie'][0].split(';')[0]})).code,503)
 console.log('OK • domínio, interface, privacidade, Google simulado, cookie HTTPS, origem e bloqueio de cobranças')
}finally{child.kill();await new Promise(r=>child.once('exit',r));rmSync(dir,{recursive:true,force:true})}
