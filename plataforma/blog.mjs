// Conteúdo editorial público. Nenhum dado de sessão ou de laudo é usado nestas páginas.
const origin='https://vistoriasinspecar.com.br'
const org={ '@type':'Organization', '@id':origin+'/#inspecar', name:'Inspecar', url:origin+'/', logo:origin+'/logo-light.svg', areaServed:'Recife e região metropolitana, PE' }
const posts=[
 {
 slug:'como-nao-comprar-carro-maquiado',tag:'Antes da compra',photo:'24',alt:'Veículo com o capô e a porta abertos durante uma avaliação',
 title:'Como não comprar um carro maquiado',description:'Veja o que perguntar antes da visita, como comparar a pintura e quando investigar um reparo antes de fechar negócio.',
 lead:'Um carro maquiado é um usado preparado para esconder um problema. Uma pintura nova, por si só, não prova que alguém tentou enganar você. O que merece atenção é a diferença entre o que o vendedor conta e o que você encontra.',
 sections:[
 ['Comece pela conversa','Em vez de perguntar apenas se o carro já bateu, pergunte quais peças foram pintadas ou trocadas e por quê. Peça fotos do reparo ou notas da oficina, se houver. Guarde o anúncio para comparar as informações durante a visita.'],
 ['Olhe o carro seco e à luz do dia','Observe a lateral de frente e depois de lado. Compare o reflexo nas portas, nos para-lamas e na tampa traseira. Procure diferenças de textura, tinta nas borrachas e espaços desiguais entre peças. Compare o mesmo ponto dos dois lados do carro.'],
 ['Uma porta repintada muda a compra?','Imagine duas situações. Na primeira, o vendedor mostra fotos de um risco na porta e explica a repintura. Na segunda, ele afirma que a pintura é original, mas há tinta na borracha e a porta fecha com dificuldade. No segundo caso, peça ao avaliador que examine também o vão da porta, a coluna e a caixa de ar.'],
 ['O que fazer antes de dar um sinal','Anote as divergências e peça uma avaliação independente. A vistoria cautelar examina pintura, estrutura e identificação. Se a dúvida envolver motor, câmbio ou funcionamento, escolha uma avaliação que inclua a parte mecânica. Se o vendedor recusar a inspeção, considere adiar a decisão.']
 ],action:['servicos','Comparar as vistorias'],related:2
 },
 {
 slug:'vistoria-pre-compra-recife',tag:'Vistoria pré-compra',photo:'08',alt:'SUV cinza em uma avaliação externa',
 title:'Vistoria pré-compra em Recife: qual escolher?',description:'Compare Express, Cautelar e Mecânica Completa de acordo com o que você precisa descobrir sobre o usado.',
 lead:'Se a sua dúvida é se o carro já passou por um reparo estrutural, comece pela cautelar. Se também quer avaliar como o motor e o câmbio se comportam, a mecânica completa inclui as duas etapas.',
 sections:[
 ['Quando uma avaliação rápida ajuda','A Express cobre 25 itens. É uma primeira avaliação visual da carroceria, das longarinas acessíveis, dos pneus e de outros pontos, além dos níveis de óleo e líquido de arrefecimento, alertas no painel e funcionamento básico. Ela tem alcance limitado para identificar reparos ocultos.'],
 ['Quando escolher a cautelar','Imagine um carro anunciado como nunca batido, mas com uma diferença de tom entre a porta e o paralama. A cautelar aprofunda a inspeção da pintura, da estrutura e dos sinais de identificação. Não inclui diagnóstico mecânico ou análise de quilometragem.'],
 ['Quando ir direto à mecânica completa','Se você quer avaliar um automático que dá trancos ou entender uma luz de alerta, a completa acrescenta verificações mecânicas, leitura dos módulos compatíveis com scanner e teste de rodagem quando autorizado e seguro. Uma falha intermitente pode não aparecer na visita.'],
 ['Como combinar a visita em Recife','Confirme com o vendedor o endereço, a disponibilidade do carro e se ele autoriza os testes. Informe o modelo, o ano e a sua principal dúvida ao agendar. Antes de fechar a compra, confira no laudo quais itens puderam ser examinados.']
 ],action:['servicos','Ver modalidades e preços'],related:0
 },
 {
 slug:'vistoria-cautelar-o-que-avalia',tag:'Estrutura e pintura',photo:'15',alt:'Hatch vermelho visto de frente e de lado',
 title:'O que a vistoria cautelar avalia em um carro usado?',description:'Entenda o que o laudo diz sobre repintura, estrutura e identificação, e quais dúvidas ficam para a avaliação mecânica.',
 lead:'A vistoria cautelar da Inspecar examina as partes acessíveis da estrutura, a pintura, a carroceria, os pneus, as rodas e a identificação do veículo. Para entender o resultado, procure onde fica cada apontamento e o que foi possível verificar.',
 sections:[
 ['Por que a localização importa','Uma intervenção na porta e uma intervenção na coluna ao lado dela pedem análises diferentes. A coluna faz parte da estrutura da carroceria. Peça ao avaliador que mostre no laudo a região afetada, os sinais encontrados e se foi possível examinar as áreas próximas.'],
 ['Como interpretar o mapa de pintura','Leia a legenda antes de tirar conclusões sobre uma cor no desenho. Identifique a peça, confira a descrição e compare com as fotos. Uma medição de espessura ajuda a investigar a pintura, mas sozinha não explica a causa de um reparo.'],
 ['Identificação e histórico são a mesma coisa?','Não. A equipe confere sinais físicos como chassi, etiquetas e gravações dos vidros com os documentos apresentados. Na cautelar, a consulta do histórico pela placa é opcional e cobrada à parte.'],
 ['O que ainda falta saber','Mesmo com resultado favorável, a cautelar não responde se o câmbio patina ou se a quilometragem apresenta divergências. Se essas dúvidas pesam na compra, peça a modalidade mecânica completa. Em qualquer modalidade, um item não verificado permanece uma dúvida.']
 ],action:['cautelar','Conhecer a vistoria cautelar'],related:4
 },
 {
 slug:'compra-de-veiculos-usados-recife',tag:'Recife e região',photo:'01',alt:'Carro azul estacionado em área externa',
 title:'Compra de veículos usados em Recife: do anúncio à visita',description:'Organize a busca, compare anúncios e faça perguntas que ajudam a decidir se vale atravessar a cidade para ver o carro.',
 lead:'Antes de sair de Recife para visitar um carro em outra cidade da região metropolitana, confirme três pontos com o vendedor. O veículo ainda está disponível? A versão é a anunciada? Ele aceita uma vistoria independente antes da compra?',
 sections:[
 ['Compare carros equivalentes','Separe dois ou três anúncios com a mesma versão, ano-modelo e câmbio. Ao lado do preço, anote quilometragem, revisões comprovadas, estado dos pneus e reparos informados. Um anúncio mais barato pode exigir despesas logo na primeira semana.'],
 ['Peça imagens que ajudem na decisão','Solicite fotos atuais do painel, dos bancos, dos pneus e das laterais em luz natural. Se o vendedor mencionar um reparo, peça uma foto da região por inteiro e outra de perto. Assim você consegue localizar o ponto na visita.'],
 ['Combine um local adequado','Em uma garagem apertada ou escura, pode ser difícil comparar os dois lados do carro. Pergunte se é possível posicioná-lo em um local claro, seco e com espaço ao redor. Confirme o bairro e o horário com a loja ou o particular antes de agendar.'],
 ['Escolha o próximo passo','Já encontrou uma unidade? Combine a vistoria antes de fechar negócio. Se ainda está comparando modelos, o CarHunter da Inspecar ajuda a definir o perfil, pesquisar opções e avaliar os veículos selecionados.']
 ],action:['carhunter','Conhecer o CarHunter'],related:1
 },
 {
 slug:'consulta-de-placa-ou-vistoria',tag:'Histórico veicular',photo:'21',alt:'Sedã branco em uma rua durante o dia',
 title:'Consulta de placa ou vistoria? Quando fazer cada uma',description:'Entenda o que pode aparecer no histórico do carro e o que depende de uma avaliação presencial antes da compra.',
 lead:'A consulta de placa ajuda a filtrar anúncios antes da visita. A vistoria presencial examina o estado do carro que você pretende comprar. As duas respondem a perguntas diferentes.',
 sections:[
 ['O que procurar na consulta','Primeiro, veja se os dados do veículo correspondem ao anúncio. Depois, leia quais bases foram consultadas e quais informações estavam disponíveis sobre restrições, leilão e sinistro. Um registro ausente não comprova que o carro nunca passou por reparos.'],
 ['E se houver uma divergência?','Se a versão ou o ano parecer diferente, confira se o anúncio usa ano de fabricação ou ano-modelo. Peça ao vendedor que esclareça o ponto com documentação. Se a dúvida persistir, resolva a divergência antes de gastar com a visita.'],
 ['Quando olhar o veículo pessoalmente','Um histórico sem apontamentos ainda pode acompanhar um carro com repintura, pneus desgastados ou vazamento de óleo. A escolha da vistoria depende de você querer examinar apenas a estrutura e a identificação ou também a parte mecânica.'],
 ['Como funciona na Inspecar','Na cautelar, a consulta de placa é opcional e paga à parte. Na mecânica completa, a Inspecar realiza a consulta sem custo adicional se você ainda não a fez. Se já pagou a consulta antecipada do mesmo veículo, informe a equipe para o abatimento na mecânica completa.']
 ],action:['consulta','Ver a consulta de placa'],related:2
 }
]
const pathOf=p=>'/blog/'+p.slug
const photo=p=>'/vistoriados/vistoria-'+p.photo+'.webp'
const image=p=>`<img width="420" height="280" src="${photo(p)}" alt="${p.alt}" ${p===posts[0]?'fetchpriority="high"':'loading="lazy"'}>`
const card=p=>`<a class="story" href="${pathOf(p)}">${image(p)}<div><span>${p.tag}</span><h2>${p.title}</h2><p>${p.description}</p><b>Ler guia →</b></div></a>`
const home=`<span>Blog Inspecar</span><h1>Antes de comprar</h1><p class="intro">Guias para escolher e avaliar um carro usado em Recife e região.</p>
<section class="stories" aria-label="Guias de compra">${posts.map(card).join('')}</section>`
function article(p){
 const next=posts[p.related]
 return `<article><a class="back" href="/blog">← Blog Inspecar</a><span>${p.tag}</span><h1>${p.title}</h1>
 <p class="intro">${p.lead}</p><small>Por Inspecar · Recife, PE</small>
 ${p.sections.map(([h,t])=>`<h2>${h}</h2><p>${t}</p>`).join('')}
 <a class="action" href="/#${p.action[0]}">${p.action[1]} →</a>
 <aside><span>Leia também</span><a href="${pathOf(next)}">${next.title} →</a></aside></article>`
}
function page(p){
 const url=origin+(p?pathOf(p):'/blog')
 const title=p?p.title+' | Inspecar':'Blog Inspecar | Compra e vistoria de carros usados em Recife'
 const description=p?p.description:'Guias da Inspecar sobre carro maquiado, vistoria pré-compra, consulta de placa e compra de veículos usados em Recife e região.'
 const schema={'@context':'https://schema.org', '@type':p?'BlogPosting':'Blog',url,inLanguage:'pt-BR',description,publisher:org,...(p?{headline:p.title,author:org,mainEntityOfPage:url}:{name:title,blogPost:posts.map(x=>({'@type':'BlogPosting',url:origin+pathOf(x),headline:x.title}))})}
 return `<!doctype html><html lang="pt-BR"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
 <title>${title}</title><meta name="description" content="${description}"><link rel="canonical" href="${url}">
 <link rel="icon" href="/brand-symbol.svg"><link rel="stylesheet" href="/brand.css"><link rel="stylesheet" href="/blog.css">
 <script type="application/ld+json">${JSON.stringify(schema)}</script></head>
 <body><header><a href="/"><img src="/logo-dark.svg" width="134" height="40" alt="Inspecar"></a><a href="/#servicos">Ver serviços →</a></header>
 <main>${p?article(p):home}</main><footer><a href="/">Inspecar</a><a href="/blog">Blog</a><a href="/politica-de-privacidade.html">Política de privacidade</a></footer></body></html>`
}
const pages=new Map([['/blog',page()],...posts.map(p=>[pathOf(p),page(p)])])
const sitemap='<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">'+['/',...pages.keys()].map(path=>'<url><loc>'+origin+path+'</loc></url>').join('\n')+'</urlset>'
const robots='User-agent: *\nAllow: /\nDisallow: /api/\n\nSitemap: '+origin+'/sitemap.xml\n'
export function blogResponse(path,res){
 if(path.endsWith('/')&&pages.has(path.slice(0,-1))){
  res.writeHead(301,{Location:path.slice(0,-1)});res.end();return true
 }
 const [type,body]=path==='/robots.txt'?['text/plain',robots]:path==='/sitemap.xml'?['application/xml',sitemap]:['text/html',pages.get(path)]
 if(!body)return false
 res.setHeader('Content-Type',type+'; charset=utf-8')
 res.end(body);return true
}
