// Loaded only by the isolated test process. Never installed in a release.
const original=globalThis.fetch
globalThis.fetch=async(url,...args)=>url==='https://www.googleapis.com/oauth2/v3/certs'
 ?Response.json({keys:[JSON.parse(process.env.TEST_PUBLIC_KEY)]},{headers:{'cache-control':'max-age=90'}})
 :original(url,...args)
