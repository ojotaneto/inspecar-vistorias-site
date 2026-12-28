# Dados da INSPECAR · revisão de 27/12/2026

## Alcance e resultado

Revisão do código de persistência e dos fluxos de cadastro, login, acesso administrativo, fotos, laudos, documentos e pagamentos vinculados. Validação local com dados fictícios, API, navegador e simulação do instalador. Não houve acesso à instância de produção, aos dados de clientes reais nem às chaves da VPS. Esta revisão não certifica a segurança da infraestrutura ou a conformidade legal.

## Proteção dos dados

- O cofre de `vault.mjs` utiliza SQLite em memória. Grava o banco e os anexos privados com AES-256-GCM e substituição atômica por arquivo. A chave da VPS é entregue pelo mecanismo de credenciais do systemd. O instalador verifica permissões e tamanho da chave sem imprimir o conteúdo.
- O acesso administrativo exige sessão do proprietário vinculada ao Google. Contatos avulsos ficam em uma tabela separada das contas de login. Informar um e-mail nunca concede acesso ou vincula a conta Google por coincidência de endereço. Os dados da vistoria refletem o cadastro no momento da seleção.
- As rotas de busca e inclusão do cadastro exigem autorização no servidor. A busca usa parâmetros SQL e não devolve CPF. A listagem de contatos avulsos para uma nova vistoria não devolve e-mail. Os dados da vistoria interna ficam restritos ao proprietário. A primeira página administrativa não traz a lista inteira de clientes.
- O administrador pode publicar fotos da loja. Essas fotos devem ser tratadas como conteúdo público. Fotos de laudos e arquivos de documentos passam por verificações distintas de acesso. A versão ampliada exige a mesma autorização da prévia.
- Antes de instalar, manter uma cópia protegida e separada da chave do banco. Perder essa chave impede restaurar os arquivos. O backup automático contém o banco cifrado anterior e os anexos privados em arquivos UUID. A chave, o ambiente e o conteúdo comercial externo não fazem parte desse backup. Uma cópia no mesmo disco não protege contra a perda da VPS. A cópia anterior contém os registros de teste até sua remoção conforme a política de retenção.
- A criptografia em repouso não protege contra comprometimento do processo autenticado ou de uma conta administrativa. Verificar no servidor as permissões de diretórios, atualizações do sistema, recuperação de backups em ambiente separado, acesso ao painel e proteção da conta Google. Não enviar chaves, dados, cookies ou arquivos de configuração em conversas.

## Arquivos e resolução

`anexos.mjs` move os BLOBs antigos de anúncios e documentos para o cofre e compara os bytes após a leitura. Guarda a referência em storage. A instalação faz essa migração numa cópia e usa VACUUM após mover os binários. O volume liberado no SQLite continua ocupado pelos anexos externos. As fotos de laudos já eram externas na versão anterior.

No Linux o processamento requer Python 3 com Pillow, JPEG e WebP em /usr/bin/python3. O instalador usa o pacote python3-pil da distribuição caso necessário. No Windows de desenvolvimento, usar Python com Pillow. O processo de imagem tem limites de tempo e memória no Linux. Só o fluxo de novas fotos de vistoria cria a versão integral e a derivada para o PDF. A galeria abre a cópia integral, sujeita às mesmas regras de acesso. Formatos que o navegador precisa converter dependem dos decodificadores do aparelho.

- Entrada de até 32 MiB, 50 milhões de pixels e 16 mil pixels por lado. A versão integral convertida precisa caber em 32 MiB. São aceitas até 150 fotos por laudo e 1,5 GiB de versões integrais por vistoria, incluindo rascunhos.
- A versão integral preserva as dimensões, respeitando a orientação. Em JPEG a imagem é mantida sem nova quantização, com retirada de metadados comuns. PNG pode usar WebP sem perdas. WebP sem rotação mantém os blocos comprimidos. A versão integral processada não é uma cópia forense byte a byte do arquivo de entrada.
- O PDF usa a prévia JPEG com lado maior de até 1440 px. Fotos previamente reduzidas não recuperam detalhes perdidos. Cópias adicionais e o backup consomem disco. Monitorar espaço e definir retenção antes de ampliar o volume de fotos.

## Escala e limites

Foram adicionados índices de chaves de consulta, pagamentos, contatos, visitas, convites e contratos. A página Clientes busca 30 linhas por vez e calcula totais para a página selecionada. A visão geral agrega os indicadores no servidor e consulta os oito pedidos mais recentes. Pesquisa parcial ainda pode exigir varredura. Outras páginas legadas ainda usam a resposta completa de /admin/data.

O limite de 128 MiB sobre o banco serializado pertence à implementação do cofre. Cada persistência ainda regrava o banco, com custo proporcional ao tamanho. Não executar várias instâncias gravadoras sobre o mesmo diretório. Priorizar a migração para PostgreSQL antes de precisar de múltiplos processos ou quando o crescimento de metadados e a latência de escrita começarem a comprometer a operação. A versão atual não instala PostgreSQL. Uma migração exigirá reescrever as transações síncronas, rever consultas SQLite e testar concorrência, isolamento, criptografia e restauração. Manter as imagens fora do banco relacional.

## Testes

Executar `npm test` em plataforma com Node.js 24 compatível com serialização do SQLite, Python e Pillow. Os fluxos usam autenticação simulada e bases temporárias. Incluem testes de cadastros sem CPF e e-mail, rejeição de dados inválidos, autorização, persistência, documentos, fotos, pagamentos, contratos e geração de PDF.

Em simulação com uma foto de 4 MiB dentro do banco antigo, o banco cifrado passou de 4.587.565 para 499.757 bytes. A imagem migrada foi lida e comparada com a entrada. A simulação também verificou a restauração após falha, a preservação de registros não selecionados e o bloqueio de uma segunda execução. Em outra medição local com 40 mil contatos fictícios, a mediana de 30 leituras da primeira página foi de cerca de 8 ms, sem rede nem escrita. São medições de ensaio, não previsões de desempenho na VPS.

## Referências

- [SQLite e concorrência de gravações](https://www.sqlite.org/whentouse.html)
- [OWASP e separação de chaves e dados](https://cheatsheetseries.owasp.org/cheatsheets/Cryptographic_Storage_Cheat_Sheet.html)
