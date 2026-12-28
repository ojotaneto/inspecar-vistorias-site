# Dados da INSPECAR • versão 11

## Migração em produção

Reserve uma janela sem atendimentos. Antes da troca, faça um snapshot da VPS se disponível. Guarde uma cópia segura das chaves fora do servidor. Execute o instalador privado com bash na VPS de origem. Não use scripts das versões anteriores depois da troca.

O instalador valida o host, a versão dos arquivos, a chave, o espaço livre e a saúde do serviço. Instala dependências de sistema se necessário e prepara um cluster dedicado. Durante a parada, copia a origem para /opt/inspecar-web/backups/pg11-* e trabalha em outra cópia. A limpeza exige correspondência de perfil, nome, data e e-mail dos testes. Ausências são aceitas. Vínculos operacionais impedem a exclusão. O histórico e o faturamento restantes são comparados antes da importação.

A importação das 41 tabelas ocorre em transação em um banco novo. Confere contagens e valores, verifica anexos referenciados, aplica estatísticas e só libera o site após o teste de saúde e o backup inicial. Se o instalador detectar erro durante a troca, tenta reativar o serviço anterior. Queda de energia ou encerramento abrupto podem exigir recuperação manual. O banco antigo permanece congelado, inclusive com dados de teste no backup. Uma reversão manual depois de novas gravações perderia essas alterações.

## Conferência após a instalação

    systemctl is-active inspecar-web inspecar-postgres11 inspecar-backup11.timer
    curl -fsS -H 'Host: vistoriasinspecar.com.br' http://127.0.0.1:3491/healthz
    systemctl list-timers inspecar-backup11.timer
    journalctl -u inspecar-backup11.service -n 30 --no-pager

Espere ready verdadeiro, storage postgresql e schema 11. Entre novamente pelo Google. Confira o registro avulso preservado, o recebimento, os clientes e a abertura dos documentos. O backup inicial é executado pelo instalador. Os logs do timer aparecem após a primeira execução agendada.

## Acesso e armazenamento

O cluster em /var/lib/inspecar-pg11/data escuta somente no socket /run/inspecar-pg11, porta lógica 55431, com autenticação peer. O serviço inspecar-web usa um papel sem privilégios de criação, com escrita nas tabelas de negócio. Gatilhos registram operações administrativas, data, tabela e ator em admin_log. O papel do site não pode alterar esse histórico. A auditoria não registra o conteúdo completo dos cadastros.

A aplicação cifra com AES-256-GCM os campos listados em pg-fields.mjs, entre eles CPF avulso, ficha de cliente da vistoria interna, termos digitais, evidências e respostas dos laudos. Nome, e-mail, telefone, placas e parte dos dados operacionais são consultáveis em claro. Não há criptografia integral do volume por este instalador. Restrinja o acesso ao host e às chaves. Um administrador do host ou um processo do site comprometido pode ter acesso aos dados. A revisão local não certifica a infraestrutura de produção.

Os contatos avulsos exigem nome e telefone. CPF e e-mail são opcionais. Esses contatos não dão acesso pelo Google. O servidor restringe o cadastro ao administrador. A pesquisa é paginada e parametrizada.

Anexos ficam em /var/lib/inspecar-web/pg11/real. Os privados usam o cofre criptografado. Imagens publicadas nos anúncios são públicas. A nova foto de laudo mantém a resolução enviada, com tratamento de metadados e reaproveitamento de imagens idênticas na mesma vistoria. O PDF usa prévias otimizadas. O tamanho economizado varia. Não é possível recuperar detalhes descartados por versões anteriores.

## Backup local e recuperação

O timer dispara às 03h10 de Recife. O pgBackRest arquiva WAL e mantém dois ciclos de backup completo, com completo aos domingos e diferenciais nos demais dias. O Restic conserva até 21 pontos diários e quatro semanais para a mídia. Banco e arquivos são copiados em sequência. As cópias diárias com o site em uso podem exigir reconciliação dos anexos. Monitore espaço livre, execução do timer e arquivamento de WAL.

- Banco em /var/backups/inspecar-pg11. A configuração com a senha está em /etc/inspecar-pg11/backrest.conf.
- Mídias em /var/backups/inspecar-media11. A chave do repositório está em /etc/inspecar-pg11/restic.key.
- A chave da aplicação está em /etc/inspecar-web/inspecar-db-key. Proteja também site.env, app.env, a versão do código e arquivos comerciais externos. As cópias automáticas não abrangem toda a VPS.

Não envie segredos pelo chat nem os publique no Git. Sem outra cópia fora da VPS, perder a máquina pode inutilizar todos os backups.

Para ensaiar restauração, use uma máquina isolada com a mesma versão principal do PostgreSQL. Trabalhe com cópias dos repositórios. Consulte pgBackRest info e restic snapshots. Restaure o conjunto escolhido com pgBackRest restore em diretório vazio, com o arquivo de configuração correspondente. Limite a recuperação ao ponto desejado do WAL. Use restic restore com o snapshot de arquivos correspondente e um destino vazio. Reponha a chave da aplicação com permissões restritas e execute verify-postgres.mjs apontando ao diretório de mídia restaurado e ao banco isolado, como proprietário do banco. Confira contagens, recebimentos, leitura de fotos e PDFs antes de qualquer troca. Nunca restaure por cima do banco em uso.

## Escala e validação

O servidor deixou de abrir o banco inteiro em memória e de regravar a base em cada operação. A importação ainda precisa ler o antigo cofre em memória uma vez. O PostgreSQL possui índices, chaves estrangeiras e transações. Leituras paginadas usam pool de até quatro conexões. O fluxo legado de vistorias usa uma conexão por worker e ainda bloqueia a thread principal ao aguardar consultas. Sessões ficam no processo. Antes de distribuir o serviço entre instâncias, externalize sessões, coordene tarefas e armazenamento e meça latência e concorrência com carga representativa.

Validação local com dados fictícios e PostgreSQL 17. Foram exercitados testes de aplicação, migração, permissões, backup, restauração e falha de instalação. O ensaio de troca simulou systemd e usuários do sistema e usou transporte local TCP. Não houve acesso ao ambiente real da VPS.
