# Fluxo atual de pedidos

Leitura estática em 15/12/2026, apoiada por testes de funções aprovados. Persistência, APIs autenticadas e jornada completa não foram executadas nesta etapa, pois as suítes correspondentes inicializam bancos e aplicam migrations.

## Etapas e evidências

| Etapa | Arquivos e funções | API e regra atual |
| --- | --- | --- |
| 1. Acesso ao cardápio | `app/layout.tsx`, `app/page.tsx`, `server/catalog.ts:getCatalog`, `components/storefront.tsx` | Catálogo do banco no SSR; atualização GET `/api/menu/` a cada 30 segundos. Busca, categorias, favoritos e prévia de 10 produtos |
| 2. Produto e adicionais | `app/produto/[id]/page.tsx`, `product-page.tsx`, `product-customizer.tsx`, `lib/menu.ts:createMenu` | Produto e categoria ativos; preço por retirada ou entrega. `requiredGroups`, `calculateItem`, limites min/max, repetição e adicionais ativos |
| 3. Sabores e disponibilidade | `lib/menu.ts:availability`, `inSchedule`, `calculateItem` | Categoria e produto possuem horários. Pizzas usam média dos sabores no mesmo tamanho; até dois sabores segundo o tamanho, Brotinho com um. Extras de sabor também divididos pelo número de sabores |
| 4. Carrinho | `lib/cart.ts:useCart`, `cart.tsx:CartRows`, `CartSummary`, `MethodChoice` | Zustand, IDs UUID, quantidade de 1 a 99, edição e remoção; cliente recalcula valores. Dados persistem entre páginas |
| 5. Identificação | `cart.tsx:continueToDetails`, `account-provider.tsx:refresh`, `customer-auth.ts` | GET `/api/account/session/`; sem conta, entrar ou cadastrar. `/finalizar/?etapa=dados` e conferência validam sessão no servidor |
| 6. Dados e endereço | `cart.tsx:Checkout`, `lib/account.ts:customerForAccount`, `lib/orders.ts:validateCustomer` | Nome, telefone e CPF; endereço obrigatório na entrega. Rascunho da mesma conta é preservado; de outra conta é descartado |
| 7. CEP | `server/postal-code.ts:lookupPostalCode`, efeito de `Checkout` | GET `/api/cep/[cep]/`; ViaCEP, debounce de 350 ms no cliente, timeout de 5 s no servidor, sugestões sem sobrescrever digitação recente, fallback manual |
| 8. Entrega | `lib/menu.ts:getDeliveryFee`, `cartTotals`, `admin-settings.tsx` | Correspondência normalizada de bairro na primeira região encontrada. Retirada zero; desconhecido ou taxa null bloqueia entrega; zero explícito é grátis |
| 9. Pagamento | `cart.tsx`, `lib/orders.ts:paymentLabels`, `server/order-service.ts:customerSchema` | Pix, débito ou crédito no recebimento. Sem dinheiro, troco, confirmação financeira ou gateway |
| 10. Conferência | `cart.tsx:validate`, `reviewOrder` | Valida contato, endereço, taxa, itens e horário. PATCH `/api/account/profile/` salva nome, CPF e telefone antes da confirmação |
| 11. Envio | `cart.tsx:confirm`, `app/api/orders/route.ts:POST` | Janela WhatsApp aberta no clique; UUID em sessionStorage vinculado à conta e ao payload; API exige cliente e limita 30 tentativas por 600 s |
| 12. Validação no backend | `order-service.ts:createOrder`, `orderSchema`, `validateCustomer`, `createMenu` | Não confia em preço enviado. Até 80 linhas, até 99 unidades por linha, grupos válidos, CPF e loja aberta. `expectedTotalCents` entre 0 e 100.000.000 deve coincidir com cálculo atual |
| 13. Idempotência | `createOrder`, `Order.requestKey`, `requestHash` | UUID único global e SHA-256 da conta mais payload. Reenvio idêntico retorna pedido anterior; conteúdo ou conta diferente resulta em 409. Recupera criação concorrente pela chave única |
| 14. Número e persistência | `Order.id`, `createOrder`, `presentOrder` | Int autoincremental global, sem reinício diário. Transação cria pedido, itens, evento received e log. Snapshot de cliente, opções, detalhes, preços e custos. Sequência crescente pode ter lacunas; não representa contador fiscal |
| 15. WhatsApp | `lib/orders.ts:orderText`, `whatsappLink`, `cart.tsx:confirm`, `OrderReceipt` | Após persistir, abre `wa.me` com texto. Cliente precisa tocar em Enviar. Pedido já existe mesmo sem envio da mensagem. Sem integração Business API ou callback de entrega |
| 16. Painel | `admin-panel.tsx:loadDashboard`, `server/admin-service.ts:dashboard` | GET `/api/admin/dashboard/?day=...`, a cada 15 s. Lista de ativos inclui dias anteriores. Som opcional com Web Audio para novos received após primeira carga |
| 17. Atualização | `admin-panel.tsx:change`, `api/admin/orders/[id]/route.ts`, `order-service.ts:changeStatus` | PATCH com expected e status. Sessão administrativa. Comparação de status no UPDATE impede sobrescrever ação concorrente; evento e log na mesma transação |
| 18. Cliente acompanha | `order-tracker.tsx`, `number-order-tracker.tsx`, `account-orders.tsx` | GET por token, por número ou por conta. Token retorna resumo pessoal completo; número retorna só status, modalidade, número e eventos; conta exige titularidade |
| 19. Finalização e cancelamento | `lib/order-status.ts:nextStatuses`, `changeStatus` | completed grava completedAt. cancelled não possui cancelledAt ou motivo próprio. Eventos mantêm data. Não há cancelamento solicitado pelo cliente |

`saveOrder` limpa o carrinho e o rascunho após resposta positiva; o histórico passa a vir do banco. Falha do WhatsApp não desfaz o pedido salvo. A validação do formulário não substitui o backend, que executa novamente as regras.

## Fluxograma do comportamento atual

```mermaid
flowchart TD
    A[Cardápio com catálogo persistido] --> B[Produto, tamanho, sabores e adicionais]
    B --> C[Carrinho persistido no navegador]
    C --> D{Sessão de cliente válida?}
    D -->|Não| E[Entrar ou criar conta]
    E --> D
    D -->|Sim| F[Contato, CPF, modalidade e endereço]
    F --> G[CEP opcional e cálculo da taxa por bairro]
    G --> H[Pix, débito ou crédito no recebimento]
    H --> I[Validar e salvar contato na conta]
    I --> J[Conferir e confirmar com requestKey]
    J --> K[POST api orders com sessão]
    K --> L{Chave já usada?}
    L -->|Mesmo conteúdo e conta| P[Retornar pedido persistido]
    L -->|Conteúdo diferente| X[409 e revisão pelo cliente]
    L -->|Nova| M{Horário, itens, frete e total válidos?}
    M -->|Não| N[Erro e revisão do pedido]
    N --> C
    M -->|Sim| O[Transação com pedido, itens, evento e log]
    O --> P
    P --> Q[Limpar carrinho e mostrar comprovante]
    Q --> R[Abrir WhatsApp com resumo]
    R --> S[Cliente confirma envio na conversa]
    O --> T[Painel consulta a cada 15 segundos]
    T --> U[Aceitação e preparo manuais]
    U --> V[Pronto, saída quando entrega e conclusão]
    U --> W[Cancelamento nas etapas permitidas]
    P --> Y[Acompanhamento por conta ou token]
    V --> Y
    W --> Y
```

O ramo WhatsApp não é pré requisito para o recebimento no painel. O fluxograma omite o transporte detalhado do nonce e dos cookies para priorizar regras de pedido.

## Máquina de estados existente

```mermaid
stateDiagram-v2
    [*] --> received
    received --> accepted
    received --> cancelled
    accepted --> preparing
    accepted --> cancelled
    preparing --> ready
    preparing --> cancelled
    ready --> completed: retirada
    ready --> out_for_delivery: entrega
    ready --> cancelled
    out_for_delivery --> completed
    completed --> [*]
    cancelled --> [*]
```

Não há retorno a etapas anteriores nem cancelamento após saída para entrega. Uma mudança dessas regras depende de definição operacional e testes próprios.

## Centralização proposta

Preservar `createMenu`, `validateCustomer`, snapshots, requestKey, `nextStatuses` e transações. Extrair de `order-service.ts` um orçamento puro com catálogo, data, modalidade, cliente e itens, seguido por serviço de criação com contexto autorizado. O contexto deve conter origem (`ecommerce`, `whatsapp`, `phone`, `counter`) e ator administrativo quando houver.

A API pública continua obtendo `accountId` do cookie. A API administrativa obtém funcionário e permissão no servidor e admite cliente operacional sem credenciais. `createOrder(input, accountId)` não serve diretamente a esse caso porque hoje exige conta. Não tornar accountId opcional sem introduzir uma política explícita de origem e autorização.

A política de atendimento deve combinar horários persistidos, pausas, região, capacidade e situação de pagamento. Exceções para pedido manual fora do horário somente com decisão comercial, permissão específica, justificativa e log. Valor, adicionais e taxa continuam revalidados em todos os canais.

Histórico, evento de aceitação automática e enqueue de impressão devem participar da mesma transação de negócio. A impressão física e o WhatsApp ficam fora dela. O polling deve consumir eventos ou versão, sem depender somente de status received: aceitação rápida pode fazer o som atual deixar de detectar um pedido novo.
