# INSPECAR • plataforma para VPS

A versão 11 usa Node.js 24, PostgreSQL e arquivos locais privados. O servidor prepara o conteúdo de public dinamicamente. A raiz do repositório é o site antigo.

## Atualização da VPS existente

Use o instalador privado INSPECAR_PostgreSQL_v11.sh entregue ao responsável. Ele inclui os dados de seleção dos quatro cadastros autorizados para limpeza. Esses dados ficam fora do Git. Os instaladores anteriores, INICIAR.cmd, LEIA-ME.txt e as rotinas de implantação e reversão para SQLite são históricos e incompatíveis com a nova base. Leia [DADOS.md](DADOS.md) antes da troca.

## Testes locais

Use Linux, Node.js 24, npm, openssl, Python 3 com Pillow, cliente PostgreSQL e uma instância descartável. Configure PGHOST, PGPORT e PGUSER para um papel com permissão de criar bancos nessa instância. Remova PUBLIC_ORIGIN no ambiente de teste. Nunca use as credenciais ou a instância de produção para testar.

    npm ci --ignore-scripts
    npm test

A suíte cria e remove bancos com nomes aleatórios. O teste do cofre legado cobre a origem da migração.

## Entrar com Google

Crie um cliente Web no Google Auth Platform. Cadastre https://vistoriasinspecar.com.br como origem JavaScript autorizada. O botão usa popup e recebe uma credencial no navegador. Não exige segredo de cliente nem URI de redirecionamento. Em modo de teste, inclua o proprietário nos usuários de teste. Para login público, configure a audiência externa e publique o aplicativo.

Em /etc/inspecar-web/site.env, configure GOOGLE_CLIENT_ID e ADMIN_GOOGLE_EMAIL com o ID público e o único Gmail autorizado. Reinicie inspecar-web. O painel permanece fechado sem essas variáveis. Acesse a página inicial e escolha Minha conta e Continuar com o Google. O primeiro acesso verificado do proprietário vincula o identificador Google permanente ao registro administrativo. Esse vínculo impede trocar de administrador apenas alterando o e-mail na configuração. A plataforma aceita exclusivamente autenticação Google, inclusive para clientes e vendedores. O endpoint local de e-mail e senha não existe mais. Clientes cadastrados pelo método antigo podem vincular a conta pelo mesmo e-mail verificado se o Google for autoridade desse endereço (Gmail ou Workspace). Endereços de terceiros não são vinculados automaticamente: é necessária conferência de titularidade pelo suporte. Vínculos Google já existentes nunca são substituídos por outro identificador. Os registros e IDs existentes permanecem intactos.

Use npm test em um PostgreSQL de teste isolado. As chaves temporárias de teste existem somente nos processos de teste.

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

