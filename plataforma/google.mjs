import {createPublicKey,verify} from 'node:crypto'

let cache,refresh
async function keys(){
 if(cache?.expires>Date.now())return cache.keys
 if(!refresh)refresh=(async()=>{
  const res=await fetch('https://www.googleapis.com/oauth2/v3/certs',{redirect:'error',signal:AbortSignal.timeout(6000)})
  if(!res.ok)throw Error('Google indisponível')
  const {keys}=await res.json()
  const seconds=Number(res.headers.get('cache-control')?.match(/max-age=(\d+)/)?.[1]||0)
  const age=Number(res.headers.get('age')||0)
  cache={keys,expires:Date.now()+Math.max(0,Math.min(86400,seconds-age))*1000}
  return keys
 })().finally(()=>{refresh=null})
 return refresh
}
const decode=part=>JSON.parse(Buffer.from(part,'base64url').toString('utf8'))
export async function identity(token,clientId,nonce){
 if(!clientId||!nonce||typeof token!=='string'||token.length>12000||!/^[-\w]+\.([-\w]+)\.([-\w]+)$/.test(token))return null
 const [h,p,s]=token.split('.')
 const head=decode(h)
 if(head.alg!=='RS256'||typeof head.kid!=='string'||head.crit)return null
 const jwk=(await keys()).find(k=>k.kid===head.kid&&k.kty==='RSA'&&k.use==='sig'&&k.alg==='RS256')
 if(!jwk||!verify('RSA-SHA256',Buffer.from(h+'.'+p),createPublicKey({key:jwk,format:'jwk'}),Buffer.from(s,'base64url')))return null
 const c=decode(p),now=Math.floor(Date.now()/1000)
 if(!['accounts.google.com','https://accounts.google.com'].includes(c.iss)||c.aud!==clientId||
   (c.azp!==undefined&&c.azp!==clientId)||c.nonce!==nonce||c.email_verified!==true||
   !Number.isSafeInteger(c.exp)||c.exp<=now||!Number.isSafeInteger(c.iat)||c.iat>now+60||c.iat>=c.exp||
   (c.nbf!==undefined&&(!Number.isSafeInteger(c.nbf)||c.nbf>now))||
   typeof c.sub!=='string'||!c.sub||c.sub.length>255||
   typeof c.email!=='string'||c.email.length>200||!/^\S+@[^@\s]+\.[^@\s]+$/.test(c.email))return null
 return {sub:c.sub,email:c.email.toLowerCase(),emailAuthority:c.email.toLowerCase().endsWith('@gmail.com')||(typeof c.hd==='string'&&c.hd.length>0),name:typeof c.name==='string'&&c.name.trim()?c.name.trim().slice(0,90):'Cliente'}
}
