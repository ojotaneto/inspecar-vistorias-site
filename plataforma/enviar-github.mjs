import {execFileSync as exec} from 'node:child_process'
import {mkdtempSync,copyFileSync,mkdirSync,readFileSync,lstatSync} from 'node:fs'
import {tmpdir} from 'node:os'
import {join,dirname} from 'node:path'
import {fileURLToPath} from 'node:url'
const src=dirname(fileURLToPath(import.meta.url)),repo='ojotaneto/inspecar-vistorias-site',base=process.argv[2]||'migracao/hostinger-vps'
if(!['main','migracao/hostinger-vps'].includes(base))throw Error('Base não reconhecida')
const cwd=mkdtempSync(join(tmpdir(),'inspecar-git-')),branch='atualizacao/inspecar-'+Date.now()
const git=(...args)=>exec('git',args,{cwd,stdio:'inherit'})
const files=['README.md','LEIA-ME.txt','INICIAR.cmd','.env.example','.gitignore','server.mjs','inspec.mjs','google.mjs','deploy/mock-google.mjs','test.mjs','package.json','enviar-github.mjs','deploy/instalar.sh','deploy/nginx.sh','deploy/verificar.sh','deploy/test-origin.mjs','public/404.html','public/admin.html','public/admin.js','public/carros.webp','public/index.html','public/neto.jpg','public/placa.js','public/politica-de-privacidade.html','public/style.css']
if(readFileSync(join(src,'.env.example'),'utf8').split(/\r?\n/).some(x=>/^\s*(WOOVI_APP_ID|INSPEC_API_TOKEN|ADMIN_PASSWORD|ADMIN_GOOGLE_EMAIL|GOOGLE_CLIENT_ID)\s*=\s*\S/.test(x)))throw Error('Remova segredos de .env.example')
git('clone','--single-branch','--branch',base,'https://github.com/'+repo+'.git','.')
git('switch','-c',branch)
for(const f of files){
 const from=join(src,f),to=join(cwd,'plataforma',f)
 if(!lstatSync(from).isFile())throw Error(f)
 mkdirSync(dirname(to),{recursive:true})
 copyFileSync(from,to)
}
for(const file of ['test.mjs','deploy/test-origin.mjs'])exec(process.execPath,[file],{cwd:join(cwd,'plataforma'),stdio:'inherit'})
git('add','--',...files.map(f=>'plataforma/'+f))
if(!exec('git',['diff','--cached','--name-only'],{cwd,encoding:'utf8'}).trim()){console.log('Sem alterações para enviar.');process.exit(0)}
git('diff','--cached','--stat')
git('commit','-m','Atualizar plataforma INSPECAR')
git('push','-u','origin',branch)
console.log('https://github.com/'+repo+'/compare/'+base+'...'+branch+'?expand=1')
