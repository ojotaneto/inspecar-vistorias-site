// Mesma segmentação no editor e no gerador de laudos. A linha escura é uma barreira.
;(function(){
 const colors=['#ff984f','#56b9f3','#f86777','#52d2aa','#b59aff','#f6d445']
 const palette=colors.map(c=>c.match(/\w\w/g).map(s=>parseInt(s,16)))
 function regions(gray,w,h,seal){
  const n=w*h, labels=new Int32Array(n),queue=new Int32Array(n)
  for(let i=0;i<n;i++)if(gray[i]<197)labels[i]=-1
  // Fechar intervalos estreitos só na máscara. Preservar os traços na imagem.
  if(seal){
   for(let d=1;d<=2;d++){
    for(let i=0;i<n;i++)if(!labels[i]&&(labels[i-1]===-d||labels[i+1]===-d||labels[i-w]===-d||labels[i+w]===-d))labels[i]=-d-1
   }
  }
  let id=0
  for(let i=0;i<n;i++){
   if(labels[i])continue
   let end=1,border=false
   labels[i]=++id;queue[0]=i
   for(let a=0;a<end;a++){
    const k=queue[a],x=k%w
    if(!x||x===w-1||k<w||k>=n-w)border=true
    if(x&&!labels[k-1]){labels[k-1]=id;queue[end++]=k-1}
    if(x<w-1&&!labels[k+1]){labels[k+1]=id;queue[end++]=k+1}
    if(labels[k-w]===0){labels[k-w]=id;queue[end++]=k-w}
    if(labels[k+w]===0){labels[k+w]=id;queue[end++]=k+w}
   }
   if(border)for(let a=0;a<end;a++)labels[queue[a]]=-4
  }
  if(seal)for(let d=3;d>=2;d--)for(let i=0;i<n;i++)if(labels[i]===-d){
   const near=[labels[i-w],labels[i+w],labels[i-1],labels[i+1]].find(x=>x>0)
   if(near)labels[i]=near
  }
  return labels
 }
 function paint(gray,labels,marks){
  const fill=new Map()
  for(const m of marks)for(const p of m.points){
   const key=labels[p]
   if(!(key>0)||fill.has(key))throw Error('Revise as áreas pintadas. Cada área deve pertencer a um único apontamento.')
   fill.set(key,palette[m.color])
  }
  const pixels=new Uint8Array(gray.length*3)
  for(let i=0,j=0;i<gray.length;i++,j+=3){
   const v=gray[i],c=fill.get(labels[i])
   if(!c)pixels[j]=pixels[j+1]=pixels[j+2]=v
   else for(let k=0;k<3;k++)pixels[j+k]=Math.round(v*c[k]/255)
  }
  return pixels
 }
 const tools={regions,paint,colors,maxViews:6,maxSide:1600,maxMarks:30,maxData:5*1024*1024}
 if(typeof module!=='undefined')module.exports=tools
 else window.InspecarInk=tools
})()
