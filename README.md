# Passira San Martin

Cardápio e sistema de pedidos da Passira San Martin, no Recife. Next.js App Router, React, TypeScript, Prisma, MySQL, PostgreSQL e Zustand. SQLite permanece disponível para desenvolvimento e testes locais.

O cliente abre cada produto em uma página própria, escolhe opções e confirma o pedido. O servidor valida preços e disponibilidade, grava um número sequencial e fornece um link privado de acompanhamento. O painel administrativo permite gerenciar a operação por formulários.

Na conclusão, o WhatsApp abre com o resumo preenchido para o cliente tocar em Enviar. Os dados do pedido incluem CPF com máscara e validação. A página inicial tem um botão Rastrear pedido: a consulta por número mostra somente as etapas e não expõe dados pessoais nem o link privado do pedido.

## Executar localmente

Requer Node.js 24.x e npm. No PowerShell, use `npm.cmd` se os scripts estiverem bloqueados.

```sh
npm ci
npm run db:migrate
npm run db:setup
npm run dev
```

- Loja: http://127.0.0.1:3000
- Administração: http://127.0.0.1:3000/admin/
- Banco local: `prisma/dev.db`
- Primeiro acesso: `admin-access.local.txt`, gerado localmente e ignorado pelo Git. Altere a senha pelo painel.

O setup importa o cardápio original uma única vez e não sobrescreve alterações posteriores. Banco, senhas e sessões não são enviados ao GitHub. Consulte [.env.example](.env.example) para configurar outro banco.

## Contas de clientes

O botão Entrar abre `/entrar/`, com cadastro em `/criar-conta/`. O cliente cria uma conta com nome, CPF, telefone, email e senha de pelo menos 8 caracteres. A conta de cliente é separada da administração.

O cardápio e o carrinho continuam acessíveis antes do login. Ao clicar em Continuar para meus dados, o servidor confere a sessão atual. Sem login, o cliente vai para entrar ou criar uma conta e retorna diretamente a Seus dados, com o carrinho preservado. Com login, nome, CPF e telefone são preenchidos a partir da conta. O acesso direto às etapas de dados e conferência também exige login no servidor. A API de criação define a conta a partir do cookie, sem aceitar o proprietário enviado pelo navegador.

Ao conferir o pedido, os dados de contato validados são salvos na conta para as próximas compras. Contas criadas antes do campo CPF informam esse dado uma vez no checkout. Alterações no rascunho da própria conta são preservadas; dados pessoais de rascunhos de outra conta não são reutilizados. A migration `20261117150000_customer_cpf` adiciona o campo opcional às contas existentes, sem preencher CPFs a partir de pedidos antigos.

Em `/minha-conta/`, o cliente vê os pedidos em andamento e os últimos pedidos, com atualização automática a cada 15 segundos, paginação e acesso aos detalhes em `/minha-conta/pedidos/NUMERO/`. Cada consulta valida a conta proprietária. Pedidos concluídos podem ser repetidos com preços e disponibilidade atuais.

As senhas são armazenadas com hash e salt. Sessões de clientes duram até 30 dias, usam cookie HttpOnly com Secure em produção e são revogadas ao sair. O logout limpa os dados pessoais do checkout e os resumos antigos do navegador, preservando os itens do carrinho. Pedidos novos ficam no banco e não são armazenados como histórico no localStorage. Pedidos anteriores à criação das contas mantêm seus links privados, sem associação automática por telefone ou email.

Antes de publicar esta versão, execute `npm run db:migrate` no banco de destino. A migration `20261117120000_customer_accounts` adiciona contas, sessões e um vínculo opcional nos pedidos existentes, sem apagar os dados. Há migrations para PostgreSQL, MySQL e SQLite.

## Painel sem código

- Visão geral com pedidos recebidos, concluídos, faturamento, lucro estimado e produtos mais pedidos por data.
- Pedidos com etapas Recebido, Aceito, Em preparo, Pronto, Saiu para entrega e Concluído; cancelamento nas etapas permitidas.
- Produtos com criação, edição, exclusão, disponibilidade, categoria, descrição, foto por link HTTPS, opções de preço e custos.
- Despesas do dia.
- Regiões de entrega e custos dos adicionais.
- Alteração de senha e encerramento de sessões.
- Registros persistentes de acessos, pedidos, alterações e falhas, com filtros e exportação CSV no painel.

Produtos excluídos saem da loja; pedidos anteriores preservam os dados da compra. Cada pedido usa um número global crescente, sem reinício diário. O endereço de acompanhamento usa um token privado e não permite consultas apenas pelo número.

## Faturamento e lucro

Faturamento e ranking consideram os pedidos concluídos na data selecionada, em America/Recife. Recebidos são os pedidos criados nessa data. A lista de pedidos em andamento também inclui dias anteriores.

**Lucro estimado = vendas de produtos − custos registrados na compra − despesas da data.**

Taxas de entrega são mostradas separadamente. Custos vazios ficam pendentes e impedem apresentar um lucro inventado. Custos cadastrados depois não alteram pedidos antigos. Registre taxas, impostos e outros gastos nas despesas para aproximar o resultado real. O sistema não faz conciliação bancária nem apuração contábil automática.

## Produção

Esta versão precisa de servidor Next.js e banco persistente. Não usa mais exportação estática em `out/`.

Na Hostinger, use o aplicativo Node.js com Next.js e saída `.next`. Cadastre `DATABASE_URL=mysql://USUARIO:SENHA@127.0.0.1:3306/BANCO`, usando os nomes completos do usuário e do banco com o prefixo da conta. Defina também `NODE_ENV=production`, `NPM_CONFIG_INCLUDE=dev`, `ADMIN_EMAIL` e `ADMIN_PASSWORD` inicial com pelo menos 12 caracteres. Use `npm run build:hostinger` para criar as tabelas, importar o cardápio, criar o primeiro administrador e compilar. Nas próximas implantações, esse comando preserva os dados e a senha cadastrada. Consulte os detalhes em [Operação](docs/OPERACAO.md#hospedar-na-hostinger).

Na Vercel, configure `DATABASE_URL` com a conexão PostgreSQL privada. Antes da publicação, execute as migrations e o setup em um ambiente confiável, com `ADMIN_EMAIL`, `ADMIN_PASSWORD` e `NODE_ENV=production` para o primeiro administrador. As credenciais são fornecidas pelo ambiente e ficam fora do Git.

O build gera o Prisma Client, sem executar migrations ou criar contas automaticamente. Arquivos SQLite locais não são aceitos como banco de uma função Vercel. Em um servidor próprio, SQLite precisa ficar em disco persistente e ter backup.

O schema principal em `prisma/schema.prisma` usa PostgreSQL. `npm run db:generate` também gera versões MySQL e SQLite com os mesmos modelos. As migrations ficam separadas por conector e são selecionadas pelo protocolo de `DATABASE_URL`.

```sh
npm run build
npm start
```

A configuração completa, indicadores, segurança, backup e publicação estão em [docs/OPERACAO.md](docs/OPERACAO.md).

As correções de segurança, verificações de produção e comandos de auditoria estão em [docs/SEGURANCA.md](docs/SEGURANCA.md).

## Entrega e pagamento

As regiões de entrega começam vazias. Cadastre somente bairros atendidos e taxas confirmadas pelo painel. Taxa vazia ou bairro desconhecido bloqueia a entrega. Retirada tem taxa zero.

Pix, débito e crédito são escolhas de pagamento no recebimento. Não há gateway nem cobrança online. A conclusão registra o pedido no servidor antes de abrir o WhatsApp. A mensagem é preenchida automaticamente; o cliente confirma o envio na conversa. O rastreio por número funciona em `/rastrear-pedido/`, e o link privado continua disponível com o resumo completo.

## Cardápio original e auditoria

A fonte original é [o cardápio público da loja](https://loja.neemo.com.br/passira-sanmartin), conferido em 10/11/2026. O inventário inicial possui 18 categorias, 130 pratos/bebidas, 62 sabores/opções de pizza e 289 registros de preço.

- [Inventário completo](audit/CARDAPIO.md)
- [Identidade visual](audit/BRAND-ASSETS.md)
- [Fotos e créditos](audit/IMAGE-CREDITS.md)
- [Restaurante e avaliações](audit/GOOGLE-CONTENT.md)
- [Auditoria de consumo de recursos e plano de otimização](docs/AUDITORIA_RECURSOS.md)
- Rota `/conferencia/`: registro histórico dos dados de origem.

As pendências originais de Guaraná Lata, Frango Empanado, Filet à Moda da casa e HAPPY PIZZA são importadas com bloqueio de compra. O administrador deve conferir os dados antes de liberar cada produto. Descrições incompletas não são preenchidas automaticamente.

Grande e Média permitem até dois sabores; Brotinho permite um. O preço e os custos de uma pizza de dois sabores seguem a média. Pizza em Dobro preserva a escolha obrigatória de duas pizzas inteiras e seus adicionais. Regras de horários e grupos são revalidadas pelo servidor.

Os arquivos em `src/data/menu/` e o comando `menu:import` preservam a origem e servem à importação inicial; a operação cotidiana usa o banco.

## Verificação

```sh
npm test
npm run typecheck
npm run build
npx playwright install chromium
npm run test:e2e
```

Os testes cobrem regras do cardápio, persistência, sequência, tentativas duplicadas, etapas, lucro, exclusão com histórico preservado, autenticação e o fluxo completo no navegador. Usam bancos isolados, sem enviar mensagens à loja. O teste de compra no navegador respeita o horário real de atendimento.

Mais detalhes em [docs/OPERACAO.md](docs/OPERACAO.md).

## Aceitação automática e atendimento manual

O painel inclui regras de aceite automático, pausa emergencial e pedidos manuais de WhatsApp, telefone e balcão, com CPF opcional e dinheiro/troco. Valores entram nos indicadores desde o registro, mantendo pagamentos pendentes separados de recebimentos confirmados. O pagamento online aparece indisponível até a integração futura do Mercado Pago; nenhuma compra antecipada é criada sem pagamento confirmado. Consulte [operação das etapas 08 a 10](docs/AUTOMATION-PAUSES-MANUAL-ORDERS.md).

## Continuação Cardápio Web e operação V1

[Arquitetura e banco](docs/integrations/cardapio-web/ARCHITECTURE.md), [fila e execução](docs/integrations/cardapio-web/QUEUE.md), [guia administrativo](docs/operations/ADMIN-GUIDE.md), [QA](docs/qa/QA_REPORT.md) e [homologação futura](docs/integrations/cardapio-web/HOMOLOGATION.md). Recursos externos começam desativados; esta entrega não autoriza publicação ou envio comercial.
