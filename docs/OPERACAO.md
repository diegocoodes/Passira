# Operação da Passira

## Iniciar em outra máquina

Requer Node.js 24.x. No PowerShell, use `npm.cmd` se a execução de scripts estiver bloqueada.

```sh
npm ci
npm run db:migrate
npm run db:setup
npm run dev
```

A loja abre em http://127.0.0.1:3000 e o painel em http://127.0.0.1:3000/admin/. O primeiro acesso local é gerado aleatoriamente e salvo em `admin-access.local.txt`, que não é enviado ao GitHub. Altere a senha em Configurações. Não compartilhe esse arquivo nem o banco.

O banco local fica em `prisma/dev.db`. Para usar outro arquivo, configure `DATABASE_URL` em `.env`. Faça backup do banco com a aplicação parada. Copie também arquivos WAL/SHM se fizer uma cópia enquanto houver conexões abertas; prefira o mecanismo de backup do SQLite para cópias online.

## Produtos

Em **Produtos**, use **Novo produto**, **Editar** ou **Excluir**. Nome, descrição, categoria, disponibilidade, foto por link HTTPS, preços por opção, modalidade e custos são editados por formulários. Produtos novos aparecem na loja sem recompilar. Para pizzas, selecione tamanhos da categoria e mantenha os grupos de sabores/adicionais apropriados. A edição preserva as regras existentes de tamanhos e adicionais.

Um produto excluído sai do cardápio. Pedidos já recebidos mantêm o nome, opções, preço e custo registrados na compra. Excluir um produto não apaga vendas anteriores. Itens que já estavam em carrinhos são revalidados antes da confirmação.

O cardápio inicial é importado uma única vez dos arquivos de `src/data/menu/`. Rodar `db:setup` novamente não substitui alterações do administrador. O importador histórico `menu:import` atualiza os arquivos de origem, não o banco já em operação.

## Pedidos

Cada confirmação grava um pedido no servidor, com número sequencial global: #1, #2, #3. A sequência não reinicia a cada dia. Repetir a mesma tentativa após uma falha de conexão devolve o mesmo pedido, evitando duplicatas.

O cliente recebe um endereço privado `/pedido/[token]/`. O número do pedido sozinho não permite consultar dados pessoais. Guardar e compartilhar o endereço permite acompanhar o pedido; trate-o como privado.

A página inicial também tem **Rastrear pedido**, que abre `/rastrear-pedido/`. A consulta usa o número, como #2, e retorna somente número, modalidade, data e etapas. Ela não devolve CPF, nome, telefone, endereço, observações, itens ou o token privado.

CPF é obrigatório para novos pedidos e é validado no navegador e no servidor. O valor fica nos dados do cliente do pedido e aparece na conferência, no recibo, no resumo do WhatsApp e no painel administrativo. Pedidos anteriores sem CPF continuam acessíveis. O cadastro atual usa JSON para os dados do cliente, sem necessidade de recriar tabelas para esse campo.

Ao tocar em **Concluir pedido**, o cliente registra o pedido e abre uma conversa do WhatsApp com o resumo preenchido. O envio é confirmado pelo cliente dentro do WhatsApp. Se a conversa não abrir, o recibo oferece **Enviar pelo WhatsApp**. A página de confirmação continua disponível para acompanhar o pedido ou voltar ao cardápio. Não há uso da API do WhatsApp Business nesta versão.

O administrador avança as etapas por botões:

1. Recebido.
2. Aceito.
3. Em preparo.
4. Pronto.
5. Saiu para entrega, quando houver entrega.
6. Concluído.

É possível cancelar antes da saída para entrega. Pedidos concluídos ou cancelados não voltam para etapas anteriores. Atualizações concorrentes do painel são verificadas no servidor.

Painel e acompanhamento consultam novas informações a cada 15 segundos. Eles precisam de conexão com o servidor. O sistema registra os pedidos e suas etapas, mas não processa pagamentos nem faz rastreamento de entregador por GPS.

## Indicadores e lucro

Todos os dias usam o fuso America/Recife. O seletor de data altera os relatórios. A lista **Em andamento** inclui também pedidos de dias anteriores que ainda não terminaram.

- **Recebidos:** pedidos criados na data selecionada.
- **Concluídos:** pedidos concluídos nessa data, mesmo que tenham sido criados antes.
- **Faturamento de produtos:** subtotal dos pedidos concluídos nessa data, sem taxas de entrega.
- **Mais pedidos:** quantidade de unidades do produto principal em pedidos concluídos. Uma pizza de dois sabores conta como uma pizza do produto principal escolhido, não como duas pizzas.
- **Lucro estimado:** faturamento de produtos menos custos de produção registrados na compra e despesas da data.

Os custos são cadastrados por opção de preço e por adicional. Nas pizzas de dois sabores, o custo segue a média dos sabores, assim como o preço. Os custos dos adicionais por sabor também seguem essa média.

Custos vazios são desconhecidos. Nesse caso o painel mostra **Pendente**, sem inventar lucro. Informe zero somente quando o custo for realmente zero. Cadastrar custos depois não altera retroativamente os pedidos anteriores. Lance taxas de cartão, impostos e gastos operacionais em **Despesas**, evitando repetir custos já cadastrados no produto. O resultado não representa lucro líquido contábil sem o cadastro completo dos gastos.

## Entrega

Em **Configurações**, cadastre regiões, bairros e taxas confirmadas. Bairros não cadastrados ou com taxa vazia não permitem finalizar entrega. Retirada tem taxa zero. Não há preenchimento automático de endereço por CEP nesta versão.

## Hospedar na Hostinger

No aplicativo Node.js, selecione Next.js, branch `main`, Node.js 24.x, diretório raiz `./`, gerenciador npm, comando `npm run build:hostinger` e diretório de saída `.next`.

O build usa Webpack para permitir o fallback WebAssembly do compilador SWC quando o servidor não oferece a versão de GLIBC exigida pelo binário nativo. A configuração fica em `next.config.mjs`, que o Node.js carrega sem transformar TypeScript. Mantenha esses dois ajustes juntos.

Crie o banco MySQL e o usuário em Bancos de dados, Gerenciamento. Nos campos de conexão, use os nomes completos com o prefixo da conta. Cadastre as variáveis na aplicação Node.js, sem aspas no valor de cada campo:

```dotenv
NODE_ENV=production
NPM_CONFIG_INCLUDE=dev
DATABASE_URL=mysql://USUARIO:SENHA@127.0.0.1:3306/BANCO
ADMIN_EMAIL=seu-email@example.com
ADMIN_PASSWORD=senha-inicial-com-pelo-menos-12-caracteres
```

`NPM_CONFIG_INCLUDE=dev` mantém as ferramentas de migrations, setup e compilação disponíveis durante a instalação. Codifique caracteres especiais do usuário e da senha com percent encoding na URL. A senha do administrador é independente da senha do MySQL. A Hostinger recomenda `127.0.0.1` para a conexão interna do aplicativo Node.js ao MySQL, evitando a resolução IPv6 de `localhost`: [guia oficial](https://www.hostinger.com/support/connecting-a-hostinger-mysql-database-to-a-node-js-application/).

`npm run build:hostinger` executa migrations MySQL, importa o cardápio, cria o primeiro administrador e compila o site. Uma nova execução preserva os produtos editados, pedidos e contas existentes. As credenciais iniciais só são utilizadas se ainda não houver administrador. O comando convencional `npm run build` continua apenas compilando. Não use `db push` ou `migrate reset` para preparar o banco da loja.

Se o ambiente de compilação não alcançar o MySQL interno, execute `npm run db:prepare` via SSH na hospedagem, com as mesmas variáveis, e utilize `npm run build` no painel. Não habilite acesso público ao MySQL para contornar uma falha na conexão interna.

Após a implantação, verifique `/api/health/`: a resposta esperada é `{"status":"ok","database":"connected"}`. Abra `/admin/`, entre com `ADMIN_EMAIL` e `ADMIN_PASSWORD` e altere a senha inicial. O diagnóstico não retorna credenciais.

Se aparecer `GLIBC_2.29 not found`, confira se a implantação está usando o commit com `next.config.mjs` e `next build --webpack`. O fallback WASM pode permitir a compilação mesmo com o aviso sobre o binário nativo. Confirme o resultado final do build no log.

## Hospedar na Vercel

O sistema agora precisa de um servidor Next.js e de um banco persistente. Exportar `out/` ou manter um arquivo SQLite dentro de uma função Vercel não atende a esses requisitos.

1. Use um banco PostgreSQL persistente, como Prisma Postgres.
2. Em um ambiente confiável, configure `DATABASE_URL=postgresql://...`, `ADMIN_EMAIL` e uma `ADMIN_PASSWORD` inicial forte, com no mínimo 12 caracteres. Não coloque segredos no repositório. A conexão deve usar TLS.
3. Execute `npm run db:migrate` e `npm run db:setup` com essas variáveis. Para o primeiro administrador de produção, execute o setup com `NODE_ENV=production`; não gera arquivo de senha local nesse modo.
4. Cadastre `DATABASE_URL` nas variáveis do projeto Vercel, para o ambiente correto. Separe os bancos de preview e produção.
5. Publique usando Node.js 24.x, `npm ci`, `npm run build` e a saída padrão do Next.js.
6. Acesse `/admin/`, altere a senha inicial, cadastre custos e entrega e confira o fluxo antes de receber clientes.

O build convencional gera os clientes Prisma para PostgreSQL, MySQL e SQLite a partir dos mesmos modelos, mas não executa migrations nem cria administradores automaticamente. Rode as migrations antes de publicar versões que alterem o schema. O comando `db:migrate` usa Prisma Migrate e seleciona o schema e as migrations pelo protocolo de `DATABASE_URL`. Os modelos canônicos ficam em `prisma/schema.prisma`; as versões em `prisma/mysql/schema.prisma` e `prisma/sqlite/schema.prisma` são geradas por `npm run db:generate`. Não misture migrations dos conectores. Faça backups antes de futuras alterações de schema.

Uma conexão remota configurada no computador não é enviada à Vercel pelo GitHub. Cadastre a variável privada também no ambiente da hospedagem. O repositório não inclui credenciais nem cria contas no provedor automaticamente.

## Verificação

```sh
npm test
npm run typecheck
npm run build
npx playwright install chromium
npm run test:e2e
```

Os testes de serviço usam um banco temporário separado. O teste de navegador inicia uma instância de produção na porta 3100, com banco e usuário exclusivos de teste em `test-results/`. Ele não envia pedidos ao WhatsApp nem altera o banco da loja local. O teste completo da compra respeita o horário real da loja, das 10h às 23h15 em America/Recife.

Para validar os serviços no PostgreSQL, forneça `TEST_POSTGRES_URL` apenas ao processo de teste e execute `npm run test:system`. A suíte cria um schema aleatório exclusivo, verifica o isolamento antes de inserir dados e remove esse schema ao terminar. Ela não usa as tabelas operacionais de `public`. Não use os comandos de reset do Prisma no banco da loja.

Para validar os serviços no MySQL/MariaDB, forneça `TEST_MYSQL_URL` apenas ao processo de teste e execute `npm run test:system`. Use uma instância de teste cujo usuário possa criar e remover bancos. A suíte cria um banco aleatório `passira_test_...`, verifica o isolamento e remove somente esse banco ao terminar. Não configure `TEST_MYSQL_URL` e `TEST_POSTGRES_URL` na mesma execução.

As senhas são armazenadas como hashes scrypt com salt. As sessões duram 24 horas e usam cookies HttpOnly, SameSite estrito e Secure em produção. Alterar a senha encerra todas as sessões. As APIs administrativas verificam autenticação e origem das alterações; tentativas de login e criação de pedidos têm limitação de frequência.
## Recursos da loja e do painel

### Meta Pixel

O Pixel `1464091732348995` envia `PageView` no cardápio, nos produtos e na página de conferência. A integração acompanha a navegação do Next.js sem reinicializar o SDK nem duplicar o evento. O carregamento acontece depois da hidratação, com o nonce da CSP. Sem JavaScript, a imagem `noscript` faz o registro nas mesmas páginas públicas.

As visualizações usam `trackSingle` para direcionar os eventos ao Pixel e permitir novos PageViews durante a navegação interna. A biblioteca da Meta aplica seus próprios filtros de robôs e tratamento de URLs; em testes com o SDK real, as URLs de produtos foram reduzidas ao domínio pela Meta.

Além do PageView, os eventos seguem as ações reais da loja:

| Métrica na Meta | Evento | Quando é enviado |
| --- | --- | --- |
| Ver conteúdo | `ViewContent` | Ao abrir os detalhes de um produto |
| Adicionar ao carrinho | `AddToCart` | Ao adicionar itens válidos, aumentar quantidades ou repetir um pedido |
| Iniciar finalização da compra | `InitiateCheckout` | Ao solicitar a finalização ou abrir o checkout com itens válidos, uma vez por jornada de compra, incluindo visitantes que precisam entrar na conta |
| Adicionar informações de pagamento | `AddPaymentInfo` | Ao confirmar dados válidos e a forma de pagamento na conferência |
| Compra | `Purchase` | Depois que a API grava o pedido com sucesso |
| Lead | `Lead` | Depois do cadastro de cliente concluído, preservado durante o redirecionamento |

As informações comerciais incluem identificadores de produtos, quantidades, preços e moeda `BRL`. O valor de Compra vem do pedido devolvido pelo servidor, incluindo a entrega. Como a loja recebe o pagamento na retirada ou entrega, Compra representa um pedido confirmado no site, sem indicar uma cobrança online. Falhas no cadastro ou no envio do pedido não geram Lead ou Compra.

PageView continua restrito às páginas públicas. No checkout, o SDK pode carregar para os eventos do funil, sem PageView adicional. A página inicial da conta pode carregar o SDK para entregar um Lead pendente de cadastro; visitas comuns à conta, administração e links privados de pedidos não iniciam o Pixel. A configuração automática de interações da Meta e o rastreamento automático do histórico continuam desativados.

Os parâmetros dos eventos não incluem CPF, nome do cliente, email, telefone, endereço, observações ou tokens privados dos pedidos. Eventos aguardando o SDK ficam em uma fila limitada de sessão por até 30 minutos. Eventos únicos usam `eventID`; a compra utiliza o número do pedido para evitar reenvio em tentativas repetidas. Os marcadores locais ficam limitados às últimas 200 conversões, por até sete dias.

A CSP permite os scripts de `connect.facebook.net` e as conexões da Meta em `connect.facebook.net` e `www.facebook.com` nas páginas públicas, no checkout e na página inicial da conta para a entrega do Lead pendente. Scripts continuam sujeitos à autorização por nonce, e a proteção contra inclusão do site em frames permanece ativa.

Para conferir, abra **Testar eventos** no Gerenciador de Eventos da Meta, selecione o Pixel e visite `https://restaurantepassira.com.br/`. Confira `PageView` e, ao abrir um produto, uma nova visualização. Extensões que bloqueiam anúncios, configurações de privacidade e restrições de cookies do navegador podem impedir a comunicação com a Meta. A loja continua funcionando quando o SDK é bloqueado.

Os testes `tests/browser/meta-pixel.spec.ts` e `tests/browser/meta-events.spec.ts` usam um SDK simulado e interceptam os eventos, sem gerar conversões fictícias na Meta. O fluxo de compra de teste usa um banco isolado, sem criar pedidos na loja publicada. No Gerenciador de Eventos, cada métrica passa a aparecer conforme a ação correspondente ocorre.

### Registros do sistema

Abra **Registros** no painel para consultar eventos por período, área, nível, responsável, referência ou código de solicitação. Os horários seguem America/Recife. A lista mostra até 50 eventos por página; **Exportar CSV** baixa os primeiros 5.000 eventos dos filtros aplicados, com acentos e separador ponto e vírgula. Para volumes maiores, consulte períodos menores. A exportação também gera um evento.

O histórico inclui entradas e saídas do painel, tentativas de login recusadas, alterações de senha, criação e edição de produtos, exclusões, despesas, configurações, conteúdo da loja, pedidos recebidos e suas mudanças de etapa. As operações de negócio e seus registros são gravados na mesma transação. Repetir a confirmação de um pedido não duplica o evento de recebimento. Os campos de alterações são identificados, mas textos livres e fotos não são copiados para o histórico.

Falhas internas das APIs e erros de renderização no servidor geram diagnósticos com nível Erro. Solicitações bloqueadas por origem inválida ou limitação de frequência geram Atenção. As respostas de erro interno das APIs incluem um código de solicitação que pode ser buscado no painel. Requisições normais de consulta e atualização automática não geram eventos, evitando preencher o banco com verificações periódicas.

Os registros ficam na tabela `SystemLog` do mesmo banco persistente da loja e entram no backup desse banco. A nova migration cria somente essa tabela e seus índices, preservando os dados existentes. Na Hostinger, `npm run build:hostinger` aplica a migration antes da publicação.

O acesso à consulta e à exportação exige sessão administrativa. Não há ação de edição ou exclusão de registros no painel, nem remoção automática por prazo. O recurso começa a registrar a partir da sua ativação e não reconstrói eventos anteriores. Isso é um histórico operacional, sem garantia criptográfica contra alterações feitas diretamente por quem administra o banco.

Senhas, hashes de senha, cookies, tokens privados de pedidos, endereços IP, CPF, nome, telefone, endereço e observações dos clientes não são registrados. A identificação administrativa usa o email e o ID interno do administrador. As rotas são guardadas como modelos, sem parâmetros privados nem query strings. Metadados passam por uma lista de campos permitidos. Se o próprio banco estiver indisponível, o diagnóstico não poderá ser persistido; nesse caso há um aviso estruturado `LOG_STORAGE_UNAVAILABLE` no console do servidor, sem o conteúdo da solicitação.

### Páginas de erro

Endereços inexistentes e produtos não encontrados exibem a página 404 temática. Falhas inesperadas de renderização usam a tela 500, com **Tentar novamente** para buscar e renderizar a página de novo. Falhas no layout principal também têm uma tela independente, com fontes e estilos próprios e sem consultar o banco. As telas não exibem mensagens internas de exceções nem alteram os dados locais do carrinho.

Para visualizar os demais modelos, acesse `/erro/400/`, `/erro/401/`, `/erro/403/`, `/erro/404/`, `/erro/405/`, `/erro/408/`, `/erro/410/`, `/erro/413/`, `/erro/415/`, `/erro/422/`, `/erro/429/`, `/erro/500/`, `/erro/501/`, `/erro/502/`, `/erro/503/`, `/erro/504/` ou `/erro/505/`. Outros códigos entre 400 e 599 usam uma mensagem genérica. Essas rotas de apresentação respondem com HTTP 200 e não são indexadas; elas não simulam uma falha de infraestrutura. Códigos inválidos exibem a página não encontrada.

As APIs preservam respostas JSON e os códigos HTTP existentes para formulários, login e pedidos. Erros de protocolo, proxy, CDN, conexão ou hospedagem que ocorram antes de a aplicação ser executada precisam de configuração no respectivo serviço para mostrar este mesmo tema. Uma falha depois do início do streaming pode manter o status HTTP já enviado, mesmo exibindo a tela de erro.

### Conteúdo da loja

Em **Conteúdo da loja**, edite o banner principal, os textos do cardápio e dos destaques, a apresentação da marca, a seção sobre a Passira e a descrição do rodapé. Os campos de imagem aceitam links HTTPS ou caminhos de imagens existentes dentro de `/images/`. Informe uma descrição para a imagem principal e a foto do restaurante. As prévias ajudam a conferir as imagens antes de salvar. As fotos dos produtos continuam sendo editadas em **Produtos**.

Selecione até seis produtos em destaque e use as setas para ordenar. Produtos pausados, bloqueados, excluídos ou de categorias desativadas ficam ocultos na vitrine. É possível manter ou remover uma seleção antiga enquanto se editam os textos. Remover todos os destaques oculta a seção e seu atalho na página inicial.

Clique em **Salvar conteúdo da loja** para publicar as alterações no banco. Elas aparecem ao abrir ou atualizar a página inicial, sem recompilar. **Desfazer edição** recupera a última versão carregada ou salva. Salve antes de trocar de área do painel. O conteúdo usa um registro próprio na tabela de configurações, sem alterar o cardápio, os pedidos ou os custos e sem exigir uma nova migration. Antes da primeira edição, a loja mantém o conteúdo original. Ao substituir a foto do restaurante, o crédito da foto original deixa de ser exibido.

### Seleção de produtos e finalização

O bloco do cardápio da página inicial começa com até dez produtos, na ordem das categorias e dos itens. **Ver mais** revela os produtos ativos de todas as categorias ativas na mesma página, com um título para cada categoria. **Ver menos** retorna à prévia e às categorias. A busca e os favoritos também começam com até dez resultados e permitem expandir a lista.

Selecionar uma categoria revela o cardápio completo, limpa a busca e os favoritos e rola até a seção escolhida. O foco acompanha a navegação por teclado, e a rolagem respeita a preferência por menos movimento. Os endereços `/?categoria=ID#cardapio` e `/#categoria-ID` também abrem a categoria diretamente. Itens e categorias desativados continuam ocultos; as informações de preços em conferência e horários permanecem no cardápio.

A página do produto reúne foto, opções de tamanho, sabores, adicionais e observações. A barra inferior mantém quantidade e total do item visíveis durante a montagem. Grupos obrigatórios continuam sendo validados antes de adicionar ou salvar alterações.

Após adicionar, a confirmação mostra o item escolhido, as opções, a quantidade e o subtotal do carrinho. **Finalizar meu pedido** abre diretamente os dados do cliente, preservando o carrinho e os dados já preenchidos. **Ver carrinho** abre a revisão dos itens; **Adicionar mais produtos** retorna à categoria do produto. Se houver itens inválidos no carrinho, o acesso direto aos dados volta à revisão. O pedido só é registrado depois da conferência e da ação **Concluir pedido**.

### Favoritos e repetição de pedidos

O coração de cada produto salva o favorito neste navegador. O filtro Favoritos reúne os produtos ativos salvos. Os favoritos continuam disponíveis após recarregar a página e não exigem cadastro.

Em Meus pedidos, abra um resumo e use Pedir novamente. O sistema confere as opções no cardápio atual, recalcula os valores e acrescenta os itens válidos ao carrinho existente. Itens removidos, opções inválidas e promoções fora do horário são informados ao cliente. Os dados já preenchidos no checkout são preservados.

### Produtos mais pedidos e combos

O selo Mais pedidos usa os três produtos ativos com mais unidades vendidas em pedidos concluídos nos últimos 30 dias. Pedidos recebidos, cancelados e vendas antigas não entram no cálculo. Sem vendas concluídas, nenhum selo é inventado. O endpoint público `/api/menu/highlights/` retorna somente os identificadores dos produtos e o período do ranking.

Pizza em dobro está disponível na categoria correspondente do cardápio. Ao abrir o produto, o cliente escolhe os sabores e confere os acréscimos e o total antes de adicionar ao pedido.

### Endereço pelo CEP

Ao informar oito dígitos no checkout de entrega, a aplicação consulta o ViaCEP pelo endpoint `/api/cep/[cep]/`. A consulta sugere rua e bairro e informa a cidade e o estado. Número e complemento continuam sendo preenchidos pelo cliente. Alterações feitas durante a consulta são preservadas.

Se a consulta falhar ou o CEP não for encontrado, o cliente pode preencher o endereço manualmente. A taxa de entrega continua dependendo dos bairros cadastrados no painel. A consulta tem tempo limite de cinco segundos e cache das respostas por 24 horas.

### Avisos de novos pedidos

Use Ativar avisos sonoros no painel para permitir o áudio nesta sessão. A ativação toca um aviso de teste. Novos pedidos recebidos geram um aviso visual e, se o áudio estiver ativo, um sinal sonoro. Pedidos já presentes quando o painel foi aberto não disparam alertas antigos. A verificação acompanha a atualização do painel a cada 15 segundos. O botão Desativar avisos sonoros silencia os próximos avisos.

### Impressão de comandas

Abra um pedido no painel e clique em Imprimir comanda. O navegador abre sua janela de impressão, permitindo escolher a impressora ou salvar um PDF. A comanda inclui produtos, quantidades, opções, observações, contato, modalidade de entrega e valores. CPF e link privado de acompanhamento não são impressos. O layout usa uma coluna de 72 mm, adequada para revisão em uma impressora de recibos de 80 mm; selecione o papel correto no driver.

### Movimento e acessibilidade

A primeira visita à página inicial mostra uma abertura temática de cerca de 2,6 segundos: a pizza se monta e os painéis vermelhos se abrem para revelar a loja. **Pular abertura** ou a tecla Escape permitem entrar imediatamente. A abertura aparece uma vez por sessão da aba, não aparece em links diretos para categorias ou seções e é ignorada quando o sistema prefere menos movimento. Alterar essa preferência durante a abertura também a encerra. O conteúdo do cardápio já é carregado durante a animação e permanece acessível se o JavaScript estiver desativado.

As animações de entrada, categorias e novos itens usam transições curtas. O conteúdo já é visível antes de qualquer animação. A preferência do sistema por menos movimento desativa os efeitos decorativos, preservando a navegação, os botões e o acesso a todos os produtos.
