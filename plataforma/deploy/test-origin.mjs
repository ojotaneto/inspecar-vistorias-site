import {spawn} from 'node:child_process'
import {mkdtempSync,rmSync} from 'node:fs'
import {tmpdir} from 'node:os'
import {join} from 'node:path'
import {randomUUID} from 'node:crypto'
import http from 'node:http'
import assert from 'node:assert/strict'
const dir=mkdtempSync(join(tmpdir(),'inspecar-vps-')),pass=randomUUID(),host='vistoriasinspecar.com.br'
const child=spawn(process.execPath,['server.mjs'],{env:{...process.env,PORT:'3892',GOOGLE_CLIENT_ID:'',ADMIN_GOOGLE_EMAIL:'',PUBLIC_ORIGIN:'https://'+host,MODE:'catalog',DATA_DIR:dir},stdio:['ignore','pipe','inherit']})
function call(path,body,headers={}){return new Promise((resolve,reject)=>{
const req=http.request({hostname:'127.0.0.1',port:3892,path,method:body?'POST':'GET',headers:{host,origin:'https://'+host,...headers}},res=>{let text='';res.on('data',b=>text+=b);res.on('end',()=>resolve({code:res.statusCode,h:res.headers,text}))})
req.on('error',reject);req.end(body?JSON.stringify(body):undefined)
})}
try{
 await new Promise((resolve,reject)=>{const timer=setTimeout(()=>reject(Error('startup')),6000);child.stdout.on('data',b=>{if(String(b).includes(host)){clearTimeout(timer);resolve()}})})
 for(const p of ['/','/index.html','/politica-de-privacidade.html','/healthz','/carros.webp','/neto.jpg','/placa.js','/style.css'])assert.equal((await call(p)).code,200,p)
 const b={email:'admin@inspecar.local',password:pass}
 assert.equal((await call('/api/auth',b,{origin:'https://example.org'})).code,403)
 assert.equal((await call('/api/auth',b)).code,403)
 assert.equal((await call('/admin')).code,303)
 assert.equal((await call('/api/google/start',{})).code,503)
 const r=await call('/api/auth',{register:true,email:'customer@example.org',name:'Cliente',password:pass})
 assert.equal(r.code,200);assert.match(r.h['set-cookie'][0],/Secure/)
 assert.equal((await call('/api/buy',{}, {cookie:r.h['set-cookie'][0].split(';')[0]})).code,503)
 console.log('OK • domínio, interface, privacidade, cookie HTTPS e bloqueio de cobranças')
}finally{child.kill();await new Promise(r=>child.once('exit',r));rmSync(dir,{recursive:true,force:true})}
