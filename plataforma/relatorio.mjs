import ink from './public/tinta.js'
import {inflateSync} from 'node:zlib'
// Marca vetorial derivada de public/logo-dark.svg
const logo=`q 1.75 0 0 -1.75 -44.1375 163.71726 cm .9098039 .3647059 .14509805 rg 37 78 m 37 58 l 37 45.333333 43.333333 39 56 39 c 83 39 l 68 51.72 l 58 51.72 l 54 51.72 52 53.98 52 58.5 c 52 65.28 l h f -.99999997 0 0 -.99999997 121.299999 118.534 cm 37 78 m 37 58 l 37 45.333333 43.333333 39 56 39 c 83 39 l 68 51.72 l 58 51.72 l 54 51.72 52 53.98 52 58.5 c 52 65.28 l h f -.018285715 0 0 .018285715 24.078576 46.12414 cm .9607843 .95686277 .9411765 rg 160 0 241 1440 re f 1 0 0 1 509.43775 0 cm 887 0 m 887 520 l 887 554 884.6667 591.6667 880 633 c 875.3333 674.3333 864.5 714.1667 847.5 752.5 c 830.5 790.8333 805.1667 822.3333 771.5 847 c 737.8333 871.6667 692.3333 884 635 884 c 604.3333 884 574 879 544 869 c 514 859 486.83335 841.8333 462.5 817.5 c 438.16667 793.1667 418.66667 759.8333 404 717.5 c 389.33335 675.1667 382 621 382 555 c 239 616 l 239 708 256.83335 791.3333 292.5 866 c 328.16667 940.6667 380.66667 1000.1667 450 1044.5 c 519.3333 1088.8334 604.6667 1111 706 1111 c 786 1111 852 1097.6666 904 1071 c 956 1044.3334 997.3333 1010.3333 1028 969 c 1058.6666 927.6667 1081.3334 883.6667 1096 837 c 1110.6666 790.3333 1120.1666 746.1667 1124.5 704.5 c 1128.8334 662.8333 1131 629 1131 603 c 1131 0 l h 138 0 m 138 1080 l 353 1080 l 353 745 l 382 745 l 382 0 l h f 1 0 0 1 1199.4375 0 cm 557 -30 m 423.66667 -30 315.33335 0 232 60 c 148.66667 120 98 204.33333 80 313 c 326 351 l 338.66667 297.66667 366.66667 255.66667 410 225 c 453.33335 194.33333 508 179 574 179 c 632 179 676.8333 190.5 708.5 213.5 c 740.1667 236.5 756 268 756 308 c 756 332.66667 750.1667 352.5 738.5 367.5 c 726.8333 382.5 701.3333 397 662 411 c 622.6667 425 562.3333 442.66667 481 464 c 390.33335 488 318.33335 513.8333 265 541.5 c 211.66667 569.1667 173.33333 602 150 640 c 126.666667 678 115 724 115 778 c 115 845.3333 132.66667 904 168 954 c 203.33333 1004 252.66667 1042.5 316 1069.5 c 379.33335 1096.5 454 1110 540 1110 c 624 1110 698.5 1097 763.5 1071 c 828.5 1045 881 1008 921 960 c 961 912 985.6667 855.6667 995 791 c 749 747 l 743 793 722.1667 829.3333 686.5 856 c 650.8333 882.6667 603.3333 897.6667 544 901 c 487.33335 904.3333 441.66667 895.8333 407 875.5 c 372.33335 855.1667 355 826.6667 355 790 c 355 769.3333 362 751.6667 376 737 c 390 722.3333 418.16667 707.6667 460.5 693 c 502.83335 678.3333 566 660.3333 650 639 c 736 617 804.8333 591.8333 856.5 563.5 c 908.1667 535.1667 945.5 501.33335 968.5 462 c 991.5 422.66667 1003 375 1003 319 c 1003 210.33333 963.5 125 884.5 63 c 805.5 1 696.3333 -30 557 -30 c h f 1 0 0 1 1031.437 0 cm 659 -30 m 553.6667 -30 465.33335 -5 394 45 c 322.66667 95 269 163.16667 233 249.5 c 197 335.83335 179 432.66667 179 540 c 179 648.6667 197 746 233 832 c 269 918 321.83335 985.8333 391.5 1035.5 c 461.16667 1085.1666 547.3333 1110 650 1110 c 752 1110 840.5 1085.1666 915.5 1035.5 c 990.5 985.8333 1048.6666 918.1667 1090 832.5 c 1131.3334 746.8333 1152 649.3333 1152 540 c 1152 432 1131.6666 335 1091 249 c 1050.3334 163 993 95 919 45 c 845 -5 758.3333 -30 659 -30 c h 138 -480 m 138 1080 l 351 1080 l 351 322 l 381 322 l 381 -480 l h 622 186 m 684.6667 186 736.3333 201.66667 777 233 c 817.6667 264.33335 847.8333 306.83335 867.5 360.5 c 887.1667 414.16667 897 474 897 540 c 897 605.3333 887 664.8333 867 718.5 c 847 772.1667 816 814.8333 774 846.5 c 732 878.1667 678.6667 894 614 894 c 552.6667 894 502.66667 879.1667 464 849.5 c 425.33335 819.8333 396.83335 778.5 378.5 725.5 c 360.16667 672.5 351 610.6667 351 540 c 351 470 360.16667 408.33335 378.5 355 c 396.83335 301.66667 425.83335 260.16667 465.5 230.5 c 505.16667 200.83333 557.3333 186 622 186 c h f 1 0 0 1 1180.4375 0 cm 631 -30 m 521.6667 -30 425.66667 -6.3333337 343 41 c 260.33335 88.333339 195.83333 154 149.5 238 c 103.166667 322 80 418.66667 80 528 c 80 646 102.666667 748.5 148 835.5 c 193.33333 922.5 256.33335 990 337 1038 c 417.66667 1086 511 1110 617 1110 c 729 1110 824.1667 1083.8334 902.5 1031.5 c 980.8333 979.1667 1039 905.3333 1077 810 c 1115 714.6667 1129.3334 602.3333 1120 473 c 881 473 l 881 561 l 880.3333 678.3333 859.6667 764 819 818 c 778.3333 872 714.3333 899 627 899 c 528.3333 899 455 868.5 407 807.5 c 359 746.5 335 657.3333 335 540 c 335 430.66667 359 346 407 286 c 455 226 525 196 617 196 c 676.3333 196 727.5 209.16667 770.5 235.5 c 813.5 261.83335 846.6667 300 870 350 c 1108 278 l 1066.6666 180.66667 1002.8333 105 916.5 51 c 830.1667 -3 735 -30 631 -30 c h 259 473 m 259 655 l 1002 655 l 1002 473 l h f 1 0 0 1 1152.438 0 cm 609 -30 m 497.66667 -30 402.66667 -5.1666667 324 44.5 c 245.33333 94.166667 185.16667 162 143.5 248 c 101.833339 334 80.666667 431.33335 80 540 c 80.666667 650.6667 102.5 748.8333 145.5 834.5 c 188.5 920.1667 249.66667 987.5 329 1036.5 c 408.33335 1085.5 502.66667 1110 612 1110 c 734.6667 1110 838.5 1079.1666 923.5 1017.5 c 1008.5 955.8333 1064 871.6667 1090 765 c 850 700 l 831.3333 758 800.3333 803.1667 757 835.5 c 713.6667 867.8333 664.3333 884 609 884 c 546.3333 884 494.66667 869.1667 454 839.5 c 413.33335 809.8333 383.33335 769 364 717 c 344.66667 665 335 606 335 540 c 335 437.33335 358 354.33335 404 291 c 450 227.66667 518.3333 196 609 196 c 673 196 723.5 210.66667 760.5 240 c 797.5 269.33335 825.3333 311.66667 844 367 c 1090 312 l 1056.6666 202 998.3333 117.5 915 58.5 c 831.6667 -.5 729.6667 -30 609 -30 c h f 1 0 0 1 1099.4365 0 cm 442 -30 m 364 -30 298 -15.166667 244 14.5 c 190 44.166669 149.16667 83.666667 121.5 133 c 93.833339 182.33333 80 236.66667 80 296 c 80 348 88.666667 394.83335 106 436.5 c 123.333339 478.16667 150 514.1667 186 544.5 c 222 574.8333 268.66667 599.6667 326 619 c 369.33335 633 420.16667 645.6667 478.5 657 c 536.8333 668.3333 600.1667 678.8333 668.5 688.5 c 736.8333 698.1667 808.3333 708.6667 883 720 c 797 671 l 797.6667 745.6667 781 800.6667 747 836 c 713 871.3333 655.6667 889 575 889 c 526.3333 889 479.33335 877.6667 434 855 c 388.66667 832.3333 357 793.3333 339 738 c 119 807 l 145.66667 898.3333 196.5 971.6667 271.5 1027 c 346.5 1082.3334 447.66667 1110 575 1110 c 671 1110 755.5 1094.3334 828.5 1063 c 901.5 1031.6666 955.6667 980.3333 991 909 c 1010.3333 871 1022 832.1667 1026 792.5 c 1030 752.8333 1032 709.6667 1032 663 c 1032 0 l 821 0 l 821 234 l 856 196 l 807.3333 118 750.5 60.833333 685.5 24.5 c 620.5 -11.833333 539.3333 -30 442 -30 c h 490 162 m 544.6667 162 591.3333 171.66667 630 191 c 668.6667 210.33333 699.5 234 722.5 262 c 745.5 290 761 316.33335 769 341 c 781.6667 371.66667 788.8333 406.83335 790.5 446.5 c 792.1667 486.16667 793 518.3333 793 543 c 867 521 l 794.3333 509.66667 732 499.66667 680 491 c 628 482.33335 583.3333 474.16667 546 466.5 c 508.66667 458.83335 475.66667 450.33335 447 441 c 419 431 395.33335 419.33335 376 406 c 356.66667 392.66667 341.83335 377.33335 331.5 360 c 321.16667 342.66667 316 322.33335 316 299 c 316 272.33335 322.66667 248.83333 336 228.5 c 349.33335 208.16667 368.83335 192 394.5 180 c 420.16667 168 452 162 490 162 c h f 1 0 0 1 1100.4385 0 cm 140 0 m 140 1080 l 353 1080 l 353 817 l 327 851 l 340.33335 887 358.16667 919.8333 380.5 949.5 c 402.83335 979.1667 429.66667 1003.6667 461 1023 c 487.66667 1041 517.1667 1055.1666 549.5 1065.5 c 581.8333 1075.8334 615 1082.1666 649 1084.5 c 683 1086.8334 716 1085.3334 748 1080 c 748 855 l 716 864.3333 679.1667 867.3333 637.5 864 c 595.8333 860.6667 558.3333 849 525 829 c 491.66667 811 464.5 788 443.5 760 c 422.5 732 407 700.1667 397 664.5 c 387 628.8333 382 590.3333 382 549 c 382 0 l h f Q`
const widths=[[278, 278, 278, 278, 278, 278, 278, 278, 278, 278, 278, 278, 278, 278, 278, 278, 278, 278, 278, 278, 278, 278, 278, 278, 278, 278, 278, 278, 278, 278, 278, 278, 278, 278, 355, 556, 556, 889, 667, 191, 333, 333, 389, 584, 278, 333, 278, 278, 556, 556, 556, 556, 556, 556, 556, 556, 556, 556, 278, 278, 584, 584, 584, 556, 1015, 667, 667, 722, 722, 667, 611, 778, 722, 278, 500, 667, 556, 833, 722, 778, 667, 778, 722, 667, 611, 722, 667, 944, 667, 667, 611, 278, 278, 278, 469, 556, 333, 556, 556, 500, 556, 556, 278, 556, 556, 222, 222, 500, 222, 833, 556, 556, 556, 556, 333, 500, 278, 556, 500, 722, 500, 500, 500, 334, 260, 334, 584, 278, 278, 278, 278, 278, 278, 278, 278, 278, 278, 278, 278, 278, 278, 278, 278, 278, 278, 278, 278, 278, 278, 278, 278, 278, 278, 278, 278, 278, 278, 278, 278, 278, 278, 333, 556, 556, 556, 556, 260, 556, 333, 737, 370, 556, 584, 333, 737, 333, 400, 584, 333, 333, 333, 556, 537, 278, 333, 333, 365, 556, 834, 834, 834, 611, 667, 667, 667, 667, 667, 667, 1000, 722, 667, 667, 667, 667, 278, 278, 278, 278, 722, 722, 778, 778, 778, 778, 778, 584, 778, 722, 722, 722, 722, 667, 667, 611, 556, 556, 556, 556, 556, 556, 889, 500, 556, 556, 556, 556, 278, 278, 278, 278, 556, 556, 556, 556, 556, 556, 556, 584, 611, 556, 556, 556, 556, 500, 556, 500], [278, 278, 278, 278, 278, 278, 278, 278, 278, 278, 278, 278, 278, 278, 278, 278, 278, 278, 278, 278, 278, 278, 278, 278, 278, 278, 278, 278, 278, 278, 278, 278, 278, 333, 474, 556, 556, 889, 722, 238, 333, 333, 389, 584, 278, 333, 278, 278, 556, 556, 556, 556, 556, 556, 556, 556, 556, 556, 333, 333, 584, 584, 584, 611, 975, 722, 722, 722, 722, 667, 611, 778, 722, 278, 556, 722, 611, 833, 722, 778, 667, 778, 722, 667, 611, 722, 667, 944, 667, 667, 611, 333, 278, 333, 584, 556, 333, 556, 611, 556, 611, 556, 333, 611, 611, 278, 278, 556, 278, 889, 611, 611, 611, 611, 389, 556, 333, 611, 556, 778, 556, 556, 500, 389, 280, 389, 584, 278, 278, 278, 278, 278, 278, 278, 278, 278, 278, 278, 278, 278, 278, 278, 278, 278, 278, 278, 278, 278, 278, 278, 278, 278, 278, 278, 278, 278, 278, 278, 278, 278, 278, 333, 556, 556, 556, 556, 280, 556, 333, 737, 370, 556, 584, 333, 737, 333, 400, 584, 333, 333, 333, 611, 556, 278, 333, 333, 365, 556, 834, 834, 834, 611, 722, 722, 722, 722, 722, 722, 1000, 722, 667, 667, 667, 667, 278, 278, 278, 278, 722, 722, 778, 778, 778, 778, 778, 584, 778, 722, 722, 722, 722, 667, 667, 611, 556, 556, 556, 556, 556, 556, 889, 556, 556, 556, 556, 556, 278, 278, 278, 278, 611, 611, 611, 611, 611, 611, 611, 584, 611, 611, 611, 611, 611, 556, 611, 556]]
const black='#16181b',white='#ffffff',accent='#e85d25',gray='#505962',light='#f5f4f0',red='#b52a1c'
const rgb=c=>c.slice(1).match(/../g).map(s=>(parseInt(s,16)/255).toFixed(3)).join(' ')
const num=i=>String(i+1).padStart(2,'0')
const clean=s=>String(s??'').normalize('NFC').replace(/[–—]/g,'-').replace(/[“”]/g,'"').replace(/[‘’]/g,"'").replace(/μ/g,'µ').replace(/•/g,'·').replace(/\s+/g,' ').replace(/[^ -~ -ÿ]/gu,'?').trim()
const measure=(s,n,b)=>Array.from(s).reduce((sum,c)=>sum+widths[b][c.charCodeAt(0)],0)*n/1000
function lines(value,w,n,b=0){
 const out=[]
 let s=''
 for(const word of clean(value).split(' ')){
  if(s&&measure(s+' '+word,n,b)>w){out.push(s);s=''}
  if(s)s+=' '
  for(const c of word){
   if(measure(s+c,n,b)>w){out.push(s);s=''}
   s+=c
  }
 }
 if(s)out.push(s)
 return out
}
function bounds(v){
 if(!v.compressed)return [0,0,v.w,v.h]
 const gray=inflateSync(Buffer.from(v.data,'base64'),{maxOutputLength:v.w*v.h})
 let l=v.w,r=-1,t=v.h,b=-1
 for(let i=0;i<gray.length;i++)if(gray[i]<197){
  const x=i%v.w,y=Math.floor(i/v.w)
  l=Math.min(l,x);r=Math.max(r,x);t=Math.min(t,y);b=Math.max(b,y)
 }
 return r<l?[0,0,v.w,v.h]:[l-4,t-4,r-l+9,b-t+9]
}
export function renderReport({id,plate,day,service,vehicle,km,author,conclusion,notes,answers,checklist,views,photos,version,client,purpose,internal,scanner}){
 const obj=['<< /Type /Catalog /Pages 2 0 R >>','']
 for(const name of ['Helvetica','Helvetica-Bold'])obj.push('<< /Type /Font /Subtype /Type1 /BaseFont /'+name+' /Encoding /WinAnsiEncoding >>')
 const stream=(data,props='')=>obj.push('<< '+props+' /Length '+data.length+' >>\nstream\n'+data+'\nendstream')
 const pages=[],images=new Map(),date=day.split('-').reverse().join('/'),kind=service==='express'?'LAUDO EXPRESS':service==='cautelar'?'LAUDO CAUTELAR':'LAUDO MECÂNICO COMPLETO'
 let page,y
 const op=s=>page.ops.push(s)
 const rect=(x,t,w,h,c)=>op(rgb(c)+' rg '+[x,842-t-h,w,h].join(' ')+' re f')
 function text(x,t,value,n=10,c=black,b=0,w=526,align='left'){
  const s=clean(value),len=measure(s,n,b)
  if(len>w)n*=w/len
  if(align==='right')x-=Math.min(len,w)
  if(align==='center')x-=Math.min(len,w)/2
  op(rgb(c)+' rg BT /F'+b+' '+n+' Tf '+x+' '+(842-t)+' Td <'+Buffer.from(s,'latin1').toString('hex')+'> Tj ET')
 }
 const right=(x,t,s,n,c,b,w)=>text(x,t,s,n,c,b,w,'right')
 const paragraph=(x,t,rows,n,lead,c=black,b=0)=>rows.forEach((s,i)=>text(x,t+i*lead,s,n,c,b))
 function start(title,section,subtitle=''){
  page={section,ops:[],images:new Set()};pages.push(page)
  rect(0,0,595,74,black);rect(0,0,595,5,accent)
  op('q .45 0 0 .45 25 776 cm '+logo+' Q')
  right(561,31,kind,12,white,1,315);right(561,49,plate+'   /   '+date,9,white,0,300)
  text(34,115,title,24,black,1);rect(34,126,40,2.5,accent)
  text(34,148,subtitle,10,gray);y=168
 }
 const marks=views.flatMap((v,j)=>v.marks.map((m,k)=>({...m,j,k})))
 const photoRefs=fn=>photos.flatMap(({target},i)=>fn(target)?['F'+num(i)]:[]).join('  ')
 function picture(v,x,t,w,h,pins=false){
  if(!images.has(v)){
   const data=(v.compressed||v.load()).toString('latin1')
   const ref=stream(data,'/Type /XObject /Subtype /Image /Width '+v.w+' /Height '+v.h+' /ColorSpace /DeviceRGB /BitsPerComponent 8 /Filter /'+(v.compressed?'FlateDecode':'DCTDecode'))
   images.set(v,{ref,box:bounds(v)})
  }
  const {ref,box:[l,top,bw,bh]}=images.get(v)
  page.images.add(ref)
  const s=Math.min(w/bw,h/bh),a=x+(w-bw*s)/2-l*s,b=t+(h-bh*s)/2-top*s
  op('q '+[x,842-t-h,w,h].join(' ')+' re W n '+[s*v.w,0,0,s*v.h,a,842-b-s*v.h].join(' ')+' cm /I'+ref+' Do Q')
  if(pins)marks.forEach((m,i)=>{
   if(views[m.j]!==v)return
   const p=m.points[0],u=a+p%v.w*s,z=b+Math.floor(p/v.w)*s
   rect(u-9,z-8,18,16,white);rect(u-8,z-7,16,14,ink.colors[m.color])
   text(u,z+2.5,num(i),7.5,black,1,15,'center')
  })
 }
 const statusColor=s=>/Reprovado/.test(s)?red:/Atenção|ressalvas/.test(s)?'#a64912':/^(OK|Aprovado)$/.test(s)?'#167455':gray
 const serviceName={express:'Vistoria Express',cautelar:'Vistoria cautelar',completa:'Vistoria mecânica completa'}[service]
 start(vehicle,'Resumo',serviceName+'  /  '+(internal?'Avulsa · Uso interno':purpose?'Veículo próprio · '+purpose:'Pré-compra'))
 ;[['PLACA',plate],['ODÔMETRO',/^\d[\d., ]*$/.test(km)?km+' km':km],['VISTORIA',date],['AVALIADOR',author]].forEach(([label,value],i)=>{
  const x=34+133*i;rect(x,167,127,50,light);text(x+8,184,label,8,gray,1);text(x+8,204,value,12,black,1,111)
 })
 const hero=photos[0]||views[0]
 if(hero){
  picture(hero,34,228,527,272)
  text(34,512,photos.length?'F01  /  Registro fotográfico do veículo':'Mapa de carroceria  /  '+hero.title,8.5,gray,0,526)
 }
 y=hero?527:244
 const color=statusColor(conclusion)
 rect(34,y,527,95,light);rect(34,y,4,95,color)
 text(47,y+23,'PARECER FINAL  /  '+conclusion.toUpperCase(),12,color,1)
 const summary=lines(notes,494,10)
 paragraph(47,y+42,summary.slice(0,3),10,13)
 if(summary.length>3)text(47,y+87,'Veja as observações completas na seção Parecer final.',8,gray)
 y+=109
 photos.slice(1,4).forEach((p,i)=>{
  const x=34+i*178
  rect(x,y,170,142,light);picture(p,x+5,y+5,160,93)
  text(x+6,y+111,'F'+num(i+1)+'  /  '+p.target.label.split(/\/|\|/).pop(),9,black,1,156)
  paragraph(x+6,y+124,lines(p.target.description,156,8).slice(0,2),8,10,gray)
 })
 if(client)text(34,797,'Cliente  /  '+client,9,gray,0,525)
 if(views.length){
  start('Mapa cautelar 2D','Mapa 2D','Os números ligam as áreas pintadas aos apontamentos. LE = esquerda. LD = direita.')
  const slots=[[34,169,170,141],[210,169,170,141],[34,315,346,154],[34,474,346,154],[34,633,346,154]]
  if(views.length===6)slots.splice(4,1,[34,633,170,154],[210,633,170,154])
  views.forEach((v,i)=>{
   const [x,t,w,h]=slots[i]
   text(x,t+9,(v.title||'Vista '+num(i)).toUpperCase(),8,gray,1,w-3)
   picture(v,x+6,t+18,w-12,h-24,true);rect(x,t+h,w,.7,'#ced2d5')
  })
  rect(394,168,167,620,light);text(404,189,'LEGENDA',10,black,1)
  if(!marks.length)text(404,210,'Sem marcações.',9,gray)
  y=201
  let next=false
  marks.forEach((m,i)=>{
   const refs=photoRefs(p=>p.view===m.j&&p.mark===m.k)
   const label=m.part,detail=m.note+(refs?'  /  '+refs:'')
   const height=()=>lines(label,next?475:120,9,1).length*11+lines(detail,next?475:120,8.5).length*10+12
   if(y+height()>782){start('Mapa cautelar 2D','Legenda','Continuação dos apontamentos do mapa.');next=true}
   const x=next?34:404,w=next?475:120,top=y
   const names=lines(label,w,9,1)
   rect(x,y,21,20,ink.colors[m.color]);text(x+10.5,y+13,num(i),8,black,1,19,'center')
   paragraph(x+26,y+8,names,9,11,black,1)
   paragraph(x+26,y+10+names.length*11,lines(detail,w,8.5),8.5,10,gray)
   y=top+height()
  })
  text(34,801,'As marcações indicam a localização aproximada de cada ocorrência.',8,gray)
 }
 const sections=service==='express'?['Vistoria Express']:['Análise estrutural','Pintura e carroceria','Pneus e rodas','Identificação e documentação','Avaliação mecânica']
 const groups=sections.map(()=>[])
 checklist.forEach((item,i)=>{
  const [category,...rest]=item.split('|')
  const group=service==='express'?0:/estrutur/i.test(category)?0:/pintura|carroceria/i.test(category)?1:/pneu|roda/i.test(category)?2:/identifica|document/i.test(category)?3:4
  groups[group].push({label:service==='express'||group===4||!rest.length?item:rest.join('|'),i,...answers[i]})
 })
 groups.forEach((items,g)=>{
  if(!items.length)return
  const title=sections[g]
  function heading(){
   start(title,'Checklist','Checklist v'+version+'   /   Os códigos F indicam fotos na seção de evidências.')
   rect(34,y,527,29,black)
   for(const [x,s] of [[41,'Nº'],[72,'ITEM E OBSERVAÇÕES'],[373,'RESULTADO'],[474,'FOTOS']])text(x,y+18,s,8,white,1)
   y+=29
  }
  heading()
  items.forEach(({label,i,status,note},k)=>{
   const titleLines=lines(label,286,10.5,1),detail=lines(note,286,10),refs=lines(photoRefs(p=>p.item===i),80,8)
   const h=Math.max(44,22+Math.max(13*(titleLines.length+detail.length),10*refs.length))
   if(y+h>795)heading()
   if(k%2===0)rect(34,y,527,h,light)
   text(41,y+19,num(i),9,accent,1)
   paragraph(72,y+19,titleLines,10.5,13,black,1)
   paragraph(72,y+21+titleLines.length*13,detail,10,13,gray)
   text(373,y+19,status,10,statusColor(status),1,95)
   paragraph(474,y+19,refs,8,10,gray)
   y+=h
  })
 })
 const annexPages=scanner?.files.reduce((sum,f)=>sum+f.pages,0)||0
 if(annexPages||scanner?.note){
  const diagnosticPage=()=>start('Diagnóstico eletrônico','Scanner',vehicle+'   /   '+plate)
  diagnosticPage()
  if(annexPages){
   rect(34,y,527,32,black)
   text(46,y+20,'RELATÓRIOS DO SCANNER',9,white,1)
   right(549,y+20,'ANEXOS NO FIM DO LAUDO',8,white,1,180)
   y+=32
   scanner.files.forEach(({name,pages},i)=>{
    const title=lines(name,385,10,1),h=24+title.length*14
    if(i%2===0)rect(34,y,527,h,light)
    text(46,y+22,num(i),10,accent,1)
    paragraph(77,y+22,title,10,14,black,1)
    right(549,y+22,pages+(pages===1?' página':' páginas'),10,gray,0,80)
    y+=h
   })
  }
  if(scanner.note){
   if(y>705)diagnosticPage()
   text(34,y+30,'Interpretação técnica',15,black,1)
   y+=56
   for(const para of scanner.note.split(/\r?\n/)){
    for(const line of lines(para,518,11)){
     if(y>783){diagnosticPage();y+=12}
     text(34,y,line,11);y+=16
    }
    y+=5
   }
  }
 }
 function finalPage(){start('Parecer final','Conclusão',vehicle+'   /   '+plate)}
 finalPage()
 rect(34,y,527,43,light);rect(34,y,4,43,color);text(48,y+27,conclusion.toUpperCase(),13,color,1);y+=72
 for(const line of lines(notes,520,11)){
  if(y>780)finalPage()
  text(34,y,line,11);y+=16
 }
 if(y>535)finalPage()
 y+=27;text(34,y,'Limitações da avaliação',15,black,1)
 paragraph(34,y+24,lines((purpose==='Pós-compra'?'Os achados não determinam, por si sós, se o defeito existia antes da compra. ':'')+(service==='express'?'A avaliação Express limita-se aos 25 itens visuais e funcionais do checklist. ':'')+'A vistoria registra as condições observadas na data da avaliação, nos componentes acessíveis e dentro do escopo contratado. Falhas intermitentes ou internas podem não se manifestar durante os testes. Consulte os itens não verificados e as justificativas no checklist.',510,10.5),10.5,15,gray)
 rect(34,717,246,1,gray);text(34,736,author,12,black,1,246);text(34,753,'Vistoriador responsável',9,gray)
 text(34,789,'Identificador do laudo   /   '+id,9,gray)
 for(let i=0;i<photos.length;i+=4){
  start('Registro fotográfico','Evidências','Fotos '+num(i)+' a '+num(Math.min(i+3,photos.length-1))+' de '+photos.length+'   /   '+vehicle)
  photos.slice(i,i+4).forEach((p,k)=>{
   const x=34+268*(k%2),t=166+317*Math.floor(k/2)
   const {item,view,mark,description}=p.target
   const label=item!==undefined?'Item '+num(item)+'  /  '+checklist[item].split('|').pop():'Mapa '+num(marks.findIndex(m=>m.j===view&&m.k===mark))+'  /  '+views[view].marks[mark].part
   const caption=lines(description,239,9),h=261-caption.length*11
   rect(x,t,259,307,light);rect(x+9,t+9,241,h,white);picture(p,x+9,t+9,241,h)
   rect(x+9,t+h+16,31,16,black);text(x+24,t+h+27,'F'+num(i+k),8,white,1,29,'center')
   text(x+46,t+h+27,label,9,black,1,202)
   paragraph(x+10,t+h+45,caption,9,11)
  })
 }
 const refs=pages.map((p,i)=>{
  page=p
  rect(34,807,527,1,'#d0d4d9')
  text(34,824,'INSPECAR   /   Segurança para decidir.   /   CNPJ 56.388.600/0001-23',8,gray)
  right(561,824,p.section+'   /   '+num(i)+' de '+(pages.length+annexPages),8,gray,1,170)
  const contents=stream(p.ops.join('\n'))
  const images=Array.from(p.images,n=>'/I'+n+' '+n+' 0 R').join(' ')
  return obj.push('<< /Type /Page /Parent 2 0 R /MediaBox [0 0 595 842] /Resources << /Font << /F0 3 0 R /F1 4 0 R >> /XObject << '+images+' >> >> /Contents '+contents+' 0 R >>')+' 0 R'
 })
 obj[1]='<< /Type /Pages /Kids ['+refs.join(' ')+'] /Count '+refs.length+' >>'
 const parts=['%PDF-1.4\n'],offsets=[]
 let offset=parts[0].length
 obj.forEach((o,i)=>{
  offsets.push(String(offset).padStart(10,'0')+' 00000 n \n')
  const chunk=(i+1)+' 0 obj\n'+o+'\nendobj\n'
  parts.push(chunk);offset+=chunk.length
 })
 parts.push('xref\n0 '+(obj.length+1)+'\n0000000000 65535 f \n'+offsets.join('')+'trailer\n<< /Size '+(obj.length+1)+' /Root 1 0 R >>\nstartxref\n'+offset+'\n%%EOF\n')
 return Buffer.from(parts.join(''),'latin1')
}
