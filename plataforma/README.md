# INSPECAR • plataforma para VPS

O site antigo continua na raiz do repositório. Esta aplicação roda em Node.js 24 e SQLite. O diretório público contém arquivos que o servidor prepara dinamicamente. Não publique a pasta como um site estático.

## Testar no Windows

Extraia a pasta inteira, instale Node.js 24 LTS e abra INICIAR.cmd. Veja também LEIA-ME.txt. Use apenas dados fictícios no modo de teste. O modo de catálogo da VPS compartilha a base de produção, mas não gera cobranças. O modo de teste usa outra base.

## Instalação na Hostinger

Use o terminal da VPS escolhida. Os scripts são para Debian ou Ubuntu com systemd, Nginx instalado no host, Node.js 24 ou superior acessível ao usuário de serviço, ss, curl, openssl e certbot. Não substitua o proxy ou runtime dos outros sistemas. Se houver Docker com outro proxy, adapte a integração antes de rodar nginx.sh. Não rode o instalador a partir de código não revisado.

Na pasta plataforma, execute primeiro

```bash
sudo bash deploy/verificar.sh
node test.mjs
node deploy/test-origin.mjs
```

Confirme o IP público e a VPS no hPanel. Verifique se a porta local 3491 está livre e se o domínio ainda não tem virtual host nesta máquina. Faça um snapshot antes da primeira instalação. O instalador cria o usuário dedicado inspecar-web, versões em /opt/inspecar-web/releases, banco e uploads em /var/lib/inspecar-web e o arquivo /etc/inspecar-web/site.env com acesso restrito.

```bash
sudo bash deploy/instalar.sh
curl -fsS -H 'Host: vistoriasinspecar.com.br' http://127.0.0.1:3491/healthz
sudo systemctl status inspecar-web --no-pager
```

Mantenha a porta 3491 privada e proteja o arquivo de ambiente.

## Entrar com Google

Crie um cliente Web no Google Auth Platform. Cadastre https://vistoriasinspecar.com.br como origem JavaScript autorizada. O botão usa popup e recebe uma credencial no navegador. Não exige segredo de cliente nem URI de redirecionamento. Em modo de teste, inclua o proprietário nos usuários de teste. Para login público, configure a audiência externa e publique o aplicativo.

Em /etc/inspecar-web/site.env, configure GOOGLE_CLIENT_ID e ADMIN_GOOGLE_EMAIL com o ID público e o único Gmail autorizado. Reinicie inspecar-web. O painel permanece fechado sem essas variáveis. Acesse a página inicial e escolha Minha conta e Continuar com o Google. O primeiro acesso verificado do proprietário vincula o identificador Google permanente ao registro administrativo. Esse vínculo impede trocar de administrador apenas alterando o e-mail na configuração. A plataforma aceita exclusivamente autenticação Google, inclusive para clientes e vendedores. O endpoint local de e-mail e senha não existe mais. Clientes cadastrados pelo método antigo podem vincular a conta pelo mesmo e-mail verificado se o Google for autoridade desse endereço (Gmail ou Workspace). Endereços de terceiros não são vinculados automaticamente: é necessária conferência de titularidade pelo suporte. Vínculos Google já existentes nunca são substituídos por outro identificador. Os registros e IDs existentes permanecem intactos.

Execute node test.mjs e node deploy/test-origin.mjs para os testes isolados. As chaves temporárias de teste existem somente nos processos de teste.

## Domínio e HTTPS

1. Salve os registros DNS atuais de raiz e www, inclusive valores e TTL. Verifique quem hospeda o DNS. Não exclua a zona, os registros de e-mail ou o projeto Netlify. Se o DNS estiver na Netlify, mantenha a zona ativa até migrar todos os registros necessários.
2. Prefira emitir o certificado antes da mudança com DNS-01. Se o provedor já gerencia certificados, use o procedimento dele. Para validação manual com Certbot, a renovação também exige ação manual ou uma integração DNS. Configure a renovação e a recarga do Nginx.
3. Com certificado válido para os dois nomes, valide primeiro com o IP da VPS. Revise se Nginx inclui /etc/nginx/conf.d/*.conf e confira portas 80 e 443. O script cria um virtual host exclusivo. Não muda outros sites.

```bash
sudo certbot certonly --manual --preferred-challenges dns -d vistoriasinspecar.com.br -d www.vistoriasinspecar.com.br
sudo bash deploy/nginx.sh https
read -rp 'IPv4 da VPS: ' IPV4
curl -fsS --resolve "vistoriasinspecar.com.br:443:$IPV4" https://vistoriasinspecar.com.br/healthz
curl -fsS --resolve "vistoriasinspecar.com.br:443:$IPV4" https://vistoriasinspecar.com.br/ >/dev/null
```

Se preferir HTTP-01, prepare com sudo bash deploy/nginx.sh http, aponte DNS para a VPS, aguarde a resolução dos dois nomes e emita com sudo certbot certonly --webroot -w /var/www/inspecar-acme -d vistoriasinspecar.com.br -d www.vistoriasinspecar.com.br. Em seguida rode sudo bash deploy/nginx.sh https. Haverá uma janela sem HTTPS válido nessa opção.

4. Configure o A do domínio raiz para o IPv4 da VPS e www como CNAME para vistoriasinspecar.com.br. Remova somente apontamentos web conflitantes da Netlify. O modelo atende IPv4. Não mantenha AAAA antigo apontando para outro host. Preserve MX, TXT, SPF, DKIM, DMARC e demais subdomínios.
5. Confirme HTTPS nos dois nomes, redirecionamento de www, login, preço, painel, envio de arquivo e acesso por outra rede. Só então desconecte o domínio da Netlify e pause o deploy antigo. A remoção do projeto antigo não é necessária.

## Operação e retorno

Em produção, use MODE=catalog até homologar a Woovi e a INSPEC. O catálogo direciona a consulta ao WhatsApp. Cadastros e uploads de administradores são persistentes. Ativar MODE=live com as duas chaves reais em /etc/inspecar-web/site.env e reiniciar inspecar-web habilita transações reais. Teste antes de vender. Mantenha plano de backup, proteção dos dados, suporte e monitoramento. Leia LEIA-ME.txt para as limitações das integrações.

Faça backups consistentes da pasta /var/lib/inspecar-web com o serviço parado antes de atualizações. Para retornar à versão anterior sem mudanças de esquema, confira o link /opt/inspecar-web/previous, aponte current para a versão anterior e reinicie o serviço. Em caso de problema no corte, restaure o DNS salvo e o domínio da Netlify antes de desligar a VPS. Não apague o banco.

## Atualizar o GitHub pelo Windows

Para enviar alterações futuras, use node enviar-github.mjs dentro da pasta plataforma, com Git instalado e acesso autenticado ao GitHub. A rotina clona a branch de migração, usa somente a lista de arquivos permitidos, executa os testes, publica em uma branch nova e informa o endereço de comparação. Não faz merge nem altera DNS. Depois de integrar a migração, use node enviar-github.mjs main.

## Contratos e proteção dos dados (versão de 23/12/2026)

- Área do proprietário: **/contratos-admin**. Modelos aprovados congelados por documento, contrato da cautelar, completa, CarHunter e autorização do vendedor separada. Convites pessoais, vinculados à conta Google autorizada, expiram em sete dias e podem ser reemitidos; o convite anterior é revogado. O cadastro novo por convite do vendedor recebe a função `seller`. Clientes existentes mantêm seu perfil e recebem apenas o vínculo de vendedor ao documento específico.
- Assinatura: Gov.br, conta prata/ouro, e verificação manual no VALIDAR/ITI. Google autentica, não assina. Comprador envia o PDF assinado; a INSPECAR assina o mesmo PDF; vendedor assina autorização independente. Proprietário confere as identidades, autoria, integridade e poderes de representação e anexa o relatório. Não há integração Gov.br privada nem aprovação criptográfica automática. O PDF contém espaços para posicionar a assinatura no Gov.br.
- Contratos e laudos: controle servidor por conta, vínculo e função. Vistoria nova só inicia com contrato e autorização conferidos; laudo só é disponibilizado após conclusão, quitação e liberação no painel. O CarHunter requer contrato principal e autorização de cada veículo. Pagamentos por Woovi continuam sujeitos ao modo de produção e chaves configuradas. Endoscopia opcional está na minuta; cobrança e restituição automática do adicional não foram alteradas.
- Dados: SQLite roda em memória, com persistência de cada transação em snapshot AES-256-GCM autenticado, gravado atomicamente e sincronizado em disco (`db.enc`). PDFs privados novos e laudos legados também são cifrados com autenticação e contexto do identificador; contratos existentes no banco ficam protegidos pelo snapshot integral. Chave de 32 bytes em credencial systemd, separada do backup. A base não pode ser aberta por ferramentas SQLite comuns nem por instaladores anteriores. Não copiar chave para GitHub, não incluir no backup comum. Guardar uma cópia da chave em cofre externo; perder a chave torna os dados irrecuperáveis.
- Limites operacionais: banco único de até 128 MiB, documentos novos fora do snapshot e até 10 MB por PDF. O instalador recusa bases grandes ou memória/espaço insuficiente. É uma implementação de pequeno porte em processo único; monitorar crescimento e atualizar para mecanismo de banco cifrado escalável antes de atingir a capacidade. Conteúdo público de cursos/anúncios que não contenha dados do cliente permanece nos arquivos próprios; metadados e fotos da vitrine no banco ficam cifrados. A proteção não impede acesso por um invasor com controle do servidor, nem substitui backups externos, gestão de acesso e segurança do dispositivo.
- Migração: use somente o instalador desta atualização. O backup integral já cifrado fica em /opt/inspecar-web/backups/vault-*. Mantém o site em manutenção durante a troca e restaura os dados legados somente se a validação falhar antes de reabrir o serviço. Após reabertura, não há reversão automática para código incompatível; é necessário um procedimento de recuperação de dados com chave e validação. Backups históricos anteriores não são modificados por esta migração.
- Testes: `npm test` usa dados fictícios, Google simulado e arquivos de assinatura simulados; a validação real de assinatura é realizada no ITI, nunca simulada em produção.
