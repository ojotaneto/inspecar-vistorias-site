window.VehicleModels=(()=>{
 const ink=window.InspecarInk
 async function convert(f){
  if(!f||!['image/png','image/jpeg','image/webp'].includes(f.type)||f.size>16*1024*1024)throw Error('Use PNG, JPG ou WebP de até 16 MB.')
  let bmp
  try{
   bmp=await createImageBitmap(f)
   const factor=Math.min(1,ink.maxSide/Math.max(bmp.width,bmp.height))
   const w=Math.max(1,Math.round(bmp.width*factor)),h=Math.max(1,Math.round(bmp.height*factor))
   const tmp=document.createElement('canvas');tmp.width=w;tmp.height=h
   const cx=tmp.getContext('2d');cx.fillStyle='white';cx.fillRect(0,0,w,h);cx.drawImage(bmp,0,0,w,h)
   const src=cx.getImageData(0,0,w,h).data,bytes=new Uint8Array(w*h)
   for(let i=0,j=0;i<src.length;i+=4,j++){
    const k=(src[i]+src[i+1]*2+src[i+2])/4
    bytes[j]=k>239?255:k<16?0:Math.round(k/8)*8
   }
   const pipe=new Blob([bytes]).stream().pipeThrough(new CompressionStream('deflate'))
   const compressed=new Uint8Array(await new Response(pipe).arrayBuffer())
   let str=''
   for(let n=0;n<compressed.length;n+=16384)str+=String.fromCharCode(...compressed.subarray(n,n+16384))
   const data=btoa(str)
   return {w,h,data,marks:[],seal:false,title:''}
  }finally{bmp?.close()}
 }
 async function register(root,request){
  const url='/api/laudos/modelos'
  const names=['Frente','Traseira','Lateral esquerda','Lateral direita','Superior']
  const fields={brand:'Marca',model:'Modelo',generation:'Geração',years:'Anos do modelo',body:'Carroceria'}
  root.innerHTML=`<section class="vehicle-library">
   <p>Cadastre as cinco vistas uma vez. As marcações ficam apenas no laudo em que você as fizer.</p>
   <form><div class="model-fields">${Object.entries(fields).map(([key,label],i)=>`<label>${label}<input name="${key}" maxlength="60" ${i<2?'required':''}></label>`).join('')}</div>
   <h2>Vistas do veículo</h2><p>Use desenhos com fundo claro e contornos fechados. PNG, JPG ou WebP de até 16 MB por vista.</p>
   <div class="model-fields">${names.map(name=>`<label>${name}<canvas hidden width="360" height="240"></canvas><input type="file" required accept="image/png,image/jpeg,image/webp"></label>`).join('')}</div>
   <button class="cta">Cadastrar modelo</button><p role="status"></p></form>
   <h2>Modelos cadastrados</h2><ul></ul></section>`
  const f=root.querySelector('form'),list=root.querySelector('ul'),status=f.querySelector('[role=status]')
  const inputs=Array.from(f.querySelectorAll('[type=file]'))
  const add=m=>{const li=document.createElement('li');li.textContent=m.name;list.append(li)}
  inputs.forEach(input=>input.onchange=async()=>{
   const file=input.files[0],canvas=input.previousElementSibling
   canvas.hidden=true
   if(!file)return
   try{
    if(file.size>16777216)throw Error()
    const bmp=await createImageBitmap(file)
    const k=Math.min(360/bmp.width,240/bmp.height),ctx=canvas.getContext('2d')
    ctx.clearRect(0,0,360,240)
    ctx.drawImage(bmp,(360-k*bmp.width)/2,(240-k*bmp.height)/2,k*bmp.width,k*bmp.height)
    bmp.close();canvas.hidden=input.files[0]!==file
   }catch{if(input.files[0]===file){input.value='';status.textContent='Verifique o formato e o tamanho da imagem.'}}
  })
  f.onsubmit=async e=>{
   e.preventDefault()
   const data=Object.fromEntries(new FormData(f)),views=[]
   const lock=flag=>Array.from(f.elements).forEach(x=>x.disabled=flag)
   lock(true)
   try{
    for(const [i,input] of inputs.entries()){
     status.textContent='Preparando vista '+(i+1)+' de 5…'
     views.push({...await convert(input.files[0]),title:names[i]})
    }
    if(views.reduce((n,v)=>n+v.data.length,0)>ink.maxData)throw Error('Use desenhos menores ou mais simples.')
    status.textContent='Salvando modelo…'
    add(await request(url,{...data,views}))
    f.reset();f.querySelectorAll('canvas').forEach(c=>c.hidden=true)
    status.textContent='Modelo cadastrado. Selecione-o no mapa da vistoria.'
   }catch(err){status.textContent=err.message}
   finally{lock(false)}
  }
  const {models}=await request(url)
  models.forEach(add)
 }
 return {register,convert}
})()
