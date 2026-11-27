# Auditoria de consumo de recursos da Passira

O principal desperdício identificado é a repetição de requisições de sessão, cardápio e destaques, acompanhada de consultas completas ao banco. Uma aba pública pode executar aproximadamente 240 chamadas periódicas por hora somente nesses três endpoints, além das chamadas por carregamento, navegação e retorno de foco.

A auditoria corresponde ao código do commit `81002b9b726961511533a5780c0cdeb08d9653a9`, conferido em 26/11/2026, e a uma inspeção do site https://restaurantepassira.com.br/. As correções abaixo são propostas e não foram aplicadas ao aplicativo. Autenticação, dados e comportamento visual permanecem preservados nesta entrega de documentação.

## Evidências no site publicado

O teste de navegador usou uma sessão nova, sem login. Nenhum formulário de alteração ou criação de pedido foi enviado. As requisições com métodos diferentes de GET, HEAD e OPTIONS foram bloqueadas no contexto de teste.

| Situação | Cardápio | Destaques | Sessão |
| --- | ---: | ---: | ---: |
| Carregamento inicial | 1 | 1 | 1 |
| Aproximadamente 66 segundos, incluindo o carregamento inicial | 3 | 2 | 2 |
| Três eventos de foco simulados | +3 | +3 | +3 |
| Navegação para um produto | +1 | +1 | +1 |
| Abertura de outra aba | +1 | +1 | +1 |

Os eventos simulados demonstram a execução dos listeners de foco, sem representar uma medição de alternância de abas feita por uma pessoa. A abertura da segunda aba confirmou um novo conjunto de chamadas iniciais.

As três APIs responderam com `Cache-Control: no-store`. O JSON de `/api/menu/` retornou 157.497 bytes descomprimidos, aproximadamente 157 KB. A página inicial respondeu com HTTP 200 e cache privado desabilitado, coerente com sua personalização por sessão.

As estimativas por hora pressupõem uma aba que continue executando os timers nos intervalos configurados. Navegadores podem reduzir a frequência em segundo plano.

## Problemas e correções mais seguras

### Sessão consultada sem necessidade em páginas públicas

Arquivo: [account-provider.tsx](../src/components/account-provider.tsx#L15).

```tsx
const data = await requestJson('/api/account/session/', { signal });
// No efeito dependente de pathname e refresh:
check();
const interval = window.setInterval(check, 60000);
window.addEventListener('focus', check);
```

O provider pode executar uma chamada inicial, aproximadamente 60 chamadas por hora por aba, uma chamada por mudança de página e outra por retorno de foco. O layout já fornece `initialUser`, repetindo no carregamento a verificação feita no servidor. Sem cookie válido, `customerFromToken()` evita a consulta ao banco, mas a requisição ainda utiliza o servidor HTTP.

`version.current` evita que uma resposta antiga substitua uma nova, mas não impede o envio simultâneo das requisições.

Correção: aproveitar `initialUser`, remover a atualização periódica global e compartilhar a promessa da requisição em andamento. Confirmar a sessão nas ações que exigem autenticação, como o avanço do checkout. Manter `requireCustomer()` nas APIs protegidas e sincronizar invalidações de login e logout entre abas, sem transmitir dados pessoais.

### Cardápio inteiro recarregado a cada 30 segundos

Arquivo: [menu-provider.tsx](../src/components/menu-provider.tsx#L14).

```tsx
fetch('/api/menu/', { cache: 'no-store', signal: controller.signal });
refresh();
const interval = window.setInterval(refresh, 30000);
window.addEventListener('focus', refresh);
```

O efeito depende de `pathname` e também funciona nas páginas administrativas. Pode gerar 120 chamadas por hora por aba, além de carregamento, navegação e foco. No tamanho observado, são aproximadamente 18,9 MB de JSON descomprimido por hora somente nesse endpoint. O catálogo já recebido no HTML é buscado outra vez imediatamente.

Correção: aproveitar o catálogo inicial, remover a dependência de navegação, impedir sobreposição, suspender atualizações públicas em abas ocultas e evitar o polling nas páginas administrativas que já carregam o próprio catálogo. Introduzir cache dos dados públicos no servidor.

Pode-se manter inicialmente os atuais 30 segundos. Aumentar para 60 segundos é uma opção posterior que altera o prazo de atualização visual de preços e disponibilidade.

### Destaques carregados em páginas que não os utilizam

Arquivo: [menu-provider.tsx](../src/components/menu-provider.tsx#L22).

```tsx
fetch('/api/menu/highlights/', { cache: 'no-store', signal: controller.signal });
const interval = window.setInterval(refresh, 60000);
window.addEventListener('focus', refresh);
```

São aproximadamente 60 chamadas por hora por aba pública, mais navegação e foco. O provider carrega destaques também nas páginas de login e acompanhamento.

Correção: carregar os dados somente nas telas que exibem os selos, compartilhar o resultado e usar cache. Um intervalo de cinco minutos reduz o trabalho do ranking, aceitando uma atualização menos imediata dos selos.

### APIs públicas repetem consultas completas ao banco

Arquivos: [catalog.ts](../src/server/catalog.ts#L24), [storefront-insights.ts](../src/server/storefront-insights.ts#L4) e [http.ts](../src/server/http.ts#L35).

```ts
// getCatalog(): quatro consultas dentro de uma transação.
db().category.findMany();
db().product.findMany(/* filtros */);
db().variant.findMany(/* filtros */);
db().catalogSetting.findUnique(/* catálogo */);

// salesHighlights(): agregação e nova leitura do catálogo.
const [sales, catalog] = await Promise.all([
  db().orderItem.groupBy(/* vendas concluídas dos últimos 30 dias */),
  getCatalog(),
]);
```

| Origem | Consultas por hora por aba |
| --- | ---: |
| Cardápio: 120 chamadas multiplicadas por quatro consultas | 480 |
| Destaques: 60 chamadas multiplicadas por cinco consultas | 300 |
| Total de catálogo e ranking | 780 |

A estimativa exclui comandos de controle de transação, consultas de sessão e outras funcionalidades. Operações Prisma com relações também podem executar mais de uma instrução SQL.

O helper `api()` define `Cache-Control: no-store` nas respostas normais. Preservar essa política para sessão, pedidos, administração e erros. A primeira mudança mais conservadora é cachear os dados públicos no servidor, sem habilitar cache HTTP compartilhado nas APIs privadas. Cache HTTP e cache de dados do servidor são mecanismos diferentes.

Invalidar o catálogo após alterações de produtos e entrega. Invalidar o ranking após a conclusão de pedidos e após mudanças que afetem a disponibilidade dos produtos. Preservar leituras atuais do banco na validação de preços e criação de pedidos.

### Leituras duplicadas durante a renderização

Arquivos: [layout.tsx](../src/app/layout.tsx#L21), [página do produto](../src/app/produto/[id]/page.tsx#L11), [finalização](../src/app/finalizar/page.tsx#L9) e [conta](../src/app/minha-conta/page.tsx#L7).

`getCatalog()` aparece no layout, em `generateMetadata()` e na página do produto. Um carregamento que execute os três pontos pode realizar três leituras do catálogo, totalizando 12 consultas, antes das chamadas do navegador. A autenticação também é consultada no layout e nas páginas protegidas.

Correção: compartilhar a leitura pública em cache e usar `React.cache()` para deduplicar leituras durante a mesma renderização. Essa deduplicação não cria um cache público de sessões. Evitar guardar dados de usuários em cache compartilhado entre requisições.

### Acompanhamento continua após o encerramento do pedido

Arquivos: [order-tracker.tsx](../src/components/order-tracker.tsx#L15) e [number-order-tracker.tsx](../src/components/number-order-tracker.tsx#L19).

```tsx
refresh();
const interval = window.setInterval(refresh, 15000);
```

Cada acompanhamento pode produzir 240 chamadas por hora, inclusive após conclusão ou cancelamento. Uma resposta demorada pode coincidir com o próximo intervalo porque não existe bloqueio de requisição em andamento.

Correção: manter atualização rápida durante pedidos ativos, impedir sobreposição e encerrar o polling ao receber um estado terminal. Suspender consultas das telas de clientes enquanto a aba estiver oculta. Atualizar o texto de atualização automática quando o acompanhamento terminar.

O rastreamento público por número também executa operações de limitação de frequência no banco a cada chamada. Preservar essa proteção.

### Histórico inteiro recarregado a cada atualização

Arquivo: [account-orders.tsx](../src/components/account-orders.tsx#L23).

```tsx
for (let page = 0; page < pagesLoaded.current; page++) {
  const data = await requestJson<OrderPage>(/* página do histórico */);
}
const interval = window.setInterval(refresh, 15000);
window.addEventListener('focus', refresh);
```

O laço recarrega todas as páginas abertas. Com cinco páginas, são aproximadamente 1.200 chamadas por hora somente ao histórico, além do carregamento e foco. Já existe uma proteção contra sobreposição das atualizações periódicas.

Correção: manter páginas antigas carregadas e atualizar principalmente pedidos ativos e a primeira página. Preservar uma atualização completa pelo botão manual. Coordenar também a busca de páginas adicionais para evitar concorrência com uma atualização em andamento.

### Painel recalcula relatórios completos a cada 15 segundos

Arquivos: [admin-panel.tsx](../src/components/admin-panel.tsx#L31) e [admin-service.ts](../src/server/admin-service.ts#L49).

O painel executa `setInterval(refresh, 15000)`. O serviço carrega pedidos do período com itens e eventos, despesas e pedidos ativos. Depois calcula indicadores em memória. São aproximadamente 240 chamadas por hora por painel aberto. Pedidos ativos do dia podem aparecer nas duas consultas e nas duas partes da resposta.

Correção: separar uma atualização leve dos pedidos ativos dos relatórios e do histórico. Evitar consultas administrativas sobrepostas. Carregar detalhes e dados extensos sob demanda, preservando as informações acessíveis na interface.

Manter os avisos de novos pedidos funcionando em todas as áreas do painel. Suspender indiscriminadamente o painel em segundo plano pode interromper os avisos sonoros esperados.

### Erro no checkout dispara atualizações globais

Arquivo: [cart.tsx](../src/components/cart.tsx#L166).

```tsx
window.dispatchEvent(new Event('focus'));
```

O evento aciona os listeners globais de sessão, cardápio e destaques, produzindo até três chamadas adicionais por erro.

Correção: atualizar somente o recurso relacionado à falha. Um conflito de preço pode atualizar o catálogo; uma sessão expirada deve seguir o tratamento de `401`. Não atualizar o ranking de vendas por um erro de envio do pedido.

### Estado e serialização repetem trabalho no navegador

Arquivo: [menu-provider.tsx](../src/components/menu-provider.tsx#L16).

```tsx
JSON.stringify(previous) === JSON.stringify(data);
setBestSellerIds(data.productIds);
```

A comparação serializa duas vezes o catálogo inteiro. Os destaques recebem um novo array mesmo quando os identificadores são iguais. Isso invalida a memoização, reconstrói índices e atualiza consumidores do contexto.

Correção: comparar os identificadores antes de atualizar o estado e, posteriormente, adotar uma revisão ou ETag para evitar comparar todo o catálogo. Esse ganho é principalmente de CPU e alocações no navegador. As renderizações, isoladamente, não demonstram reiniciar os efeitos de rede: os principais gatilhos encontrados são timers, foco e `pathname`.

### Hash administrativo bloqueia o event loop

Arquivo: [auth.ts](../src/server/auth.ts#L7).

```ts
scryptSync(password, salt, 64);
```

Cada verificação administrativa realiza trabalho criptográfico síncrono, podendo atrasar outras solicitações durante tentativas de login. Não é uma tarefa periódica.

Correção: adotar `scrypt` assíncrono, como nas contas de clientes, preservando o formato do hash, parâmetros, comparação segura e limitação de tentativas. A mudança utiliza o mecanismo assíncrono do Node.js e não exige iniciar workers permanentes próprios.

## Processos e conexões

| Item | Resultado da inspeção |
| --- | --- |
| PM2 e configuração de cluster | Não encontrados no repositório |
| `instances: max`, `cluster.fork()` e `worker_threads` próprios | Não encontrados |
| Filas e cron interno permanente | Não encontrados |
| `setInterval` no código servidor da aplicação | Não encontrado |
| `child_process` | Usado temporariamente em geração Prisma e migrations |
| Produção | Um comando `next start` no script `start` |
| Cliente de banco | Singleton em `globalThis` |
| Pool de banco | Limite de cinco conexões por processo para MySQL ou PostgreSQL |

Referências: [package.json](../package.json), [db.ts](../src/server/db.ts#L10), [connection.ts](../src/server/connection.ts#L8), [generate-prisma.mjs](../scripts/generate-prisma.mjs) e [migrate-database.mjs](../scripts/migrate-database.mjs).

Os três adaptadores importados não significam três pools ativos. O código instancia o adaptador correspondente ao banco configurado. Havendo várias instâncias da aplicação na hospedagem, cada processo terá seu próprio cliente e limite de conexões.

Os efeitos React inspecionados geralmente removem listeners e cancelam timers ao desmontar. Timers pontuais de CEP, abertura, mensagens e impressão têm finalidade funcional. O CEP já utiliza debounce de 350 ms e cache de 24 horas na consulta externa. Não há SWR, React Query ou Axios no projeto; as requisições usam `fetch`.

A quantidade real de processos, threads, RSS e CPU depende da configuração e da execução na hospedagem, que não são determinadas por HTTP. Conferir no servidor se existe apenas uma instância da aplicação e se a produção executa `next start`. Não iniciar PM2 em cluster nem acrescentar workers permanentes. Uma instância Node.js utiliza threads internas normalmente; cada requisição HTTP não corresponde à criação de um novo processo Node.js.

## Plano por prioridade

| Prioridade | Alteração | Preservação funcional |
| --- | --- | --- |
| 1 | Cache público de catálogo e destaques no servidor | Invalidar após alterações administrativas |
| 1 | Remover consulta inicial redundante e polling global da sessão | Manter validação nas APIs e no checkout |
| 1 | Deduplicar requisições e remover atualizações por navegação sem necessidade | Aproveitar dados iniciais |
| 1 | Substituir o evento global de foco do checkout | Atualizar o recurso que falhou |
| 2 | Carregar destaques sob demanda | Preservar selos nas telas que os exibem |
| 2 | Parar acompanhamento de pedidos encerrados | Manter atualização rápida dos pedidos ativos |
| 2 | Atualizar somente partes recentes do histórico | Preservar paginação e atualização manual |
| 2 | Separar pedidos ativos de relatórios administrativos | Preservar avisos visuais e sonoros |
| 3 | Coordenar atualizações públicas entre abas | Transmitir invalidações sem dados pessoais |
| 3 | Reduzir serialização e reconstrução dos índices | Preservar preços e disponibilidade |
| 3 | Migrar hash administrativo para execução assíncrona | Manter compatibilidade com senhas existentes |

Não tornar o layout inteiro estático: ele contém informação de autenticação. Cachear primeiro os dados públicos é uma mudança menor. Uma futura adoção de ISR nas páginas públicas exige separar corretamente a parte personalizada. A chamada `connection()` controla a renderização por requisição e não representa um processo permanente nem uma conexão adicional de banco.

## Trechos propostos para implementação

Os trechos a seguir mostram as alterações centrais e seus pontos de integração. Não constituem um patch completo validado. Antes de aplicar, completar a gestão de polling, invalidação entre abas e tratamento de falhas descritos acima.

### Cache exclusivo para leitura pública

A versão instalada é Next.js 16.4.6 e `cacheComponents` não está habilitado. Os guias locais de `node_modules/next/dist/docs/` foram consultados. Nesse modelo, `unstable_cache` permite introduzir cache de consultas sem uma migração global para Cache Components. A documentação recomenda `use cache` para a adoção do novo modelo.

Novo módulo sugerido em `src/server/public-menu.ts`:

```ts
import { cache } from 'react';
import { unstable_cache } from 'next/cache';
import { getCatalog } from './catalog';
import { salesHighlights } from './storefront-insights';

export const getPublicCatalog = cache(
  unstable_cache(
    () => getCatalog(),
    ['passira-public-catalog-v1'],
    { revalidate: 30, tags: ['passira-menu'] },
  ),
);

export const getPublicHighlights = unstable_cache(
  () => salesHighlights(),
  ['passira-public-highlights-v1'],
  {
    revalidate: 300,
    tags: ['passira-menu', 'passira-highlights'],
  },
);
```

Em `src/app/api/menu/route.ts`:

```ts
import { api } from '@/server/http';
import { getPublicCatalog } from '@/server/public-menu';

export async function GET(request: Request) {
  return api(getPublicCatalog, request);
}
```

Em `src/app/api/menu/highlights/route.ts`:

```ts
import { api } from '@/server/http';
import { getPublicHighlights } from '@/server/public-menu';

export async function GET(request: Request) {
  return api(getPublicHighlights, request);
}
```

Layout e páginas públicas também passariam a utilizar `getPublicCatalog()`. Criação de pedidos e validações administrativas continuariam usando o catálogo atual do banco. Não envolver `api()` ou funções que leem cookies no cache público. Validar concorrência em cache vazio, pois o cache persistente não deve ser tratado como garantia universal de uma única consulta em andamento em todos os contextos.

Após confirmar a transação de alteração de produto, exclusão ou configuração de entrega, executar no Route Handler:

```ts
import { revalidateTag } from 'next/cache';

revalidateTag('passira-menu', { expire: 0 });
```

Após confirmar uma transição para pedido concluído:

```ts
revalidateTag('passira-highlights', { expire: 0 });
```

`{ expire: 0 }` expira os dados para que a próxima leitura aguarde a atualização. A invalidação não atualiza sozinha o estado das abas abertas. A revalidação por tempo pode servir dados antigos enquanto atualiza; ela não garante um limite rígido de defasagem visual. O comportamento completo depende também do intervalo do navegador e deve ser verificado nos testes.

### Sessão sob demanda com requisição compartilhada

No `AccountProvider`, remover o efeito de intervalo, foco e navegação e substituir a função de atualização pelo seguinte padrão:

```tsx
const pending = useRef<Promise<AccountUser | null> | null>(null);

const refresh = useCallback((): Promise<AccountUser | null> => {
  if (pending.current) return pending.current;

  setLoading(true);
  pending.current = requestJson<{ user: AccountUser | null }>(
    '/api/account/session/',
    { signal: AbortSignal.timeout(10000) },
  )
    .then(({ user }) => {
      setUser(user);
      return user;
    })
    .finally(() => {
      pending.current = null;
      setLoading(false);
    });

  return pending.current;
}, []);
```

O estado continua começando em `initialUser`. A chamada de `continueToDetails()` confirma a sessão antes de avançar no checkout. Ajustar o tipo do contexto, que deixaria de receber sinal externo por consumidor, e remover imports e referências sem uso.

A implementação completa deve tratar a invalidação quando houver login, logout ou alteração de conta em outra aba, inclusive durante uma requisição anterior em andamento. Não compartilhar dados pessoais pelo canal entre abas. Verificar a compatibilidade do timeout com os navegadores suportados.

### Estado dos destaques sem atualização redundante

Após validar a resposta como array de strings:

```tsx
setBestSellerIds(previous => {
  const next = data.productIds as string[];

  return previous.length === next.length &&
    previous.every((id, index) => id === next[index])
    ? previous
    : next;
});
```

### Autenticação deduplicada durante uma renderização

Em `customer-auth.ts`, preservar as funções existentes e substituir apenas a definição de `currentCustomer`:

```ts
import { cache } from 'react';

export const currentCustomer = cache(async () => {
  const token = (await cookies()).get(COOKIE)?.value;
  return customerFromToken(token);
});
```

O compartilhamento ocorre na renderização React e não cria cache público de sessões. A validação nas rotas de API permanece obrigatória.

## Impacto esperado

| Endpoint | Configuração atual | Cenário proposto |
| --- | ---: | ---: |
| Cardápio | 120 chamadas por hora | 60 chamadas por hora |
| Destaques | 60 chamadas por hora | 12 chamadas por hora |
| Sessão | 60 chamadas periódicas por hora | Nenhuma chamada periódica |
| Total | 240 chamadas por hora | 72 chamadas por hora |

O cenário proposto considera cardápio a cada 60 segundos, destaques a cada cinco minutos e sessão sob demanda, em uma aba ativa que exiba ambos os dados públicos. Corresponde a aproximadamente 70% menos chamadas periódicas nesses três endpoints, excluindo carregamento e ações do usuário. Os intervalos maiores alteram o prazo de atualização visual. Cache e coordenação entre abas produzem ganhos adicionais, que dependem da implementação e da carga.

| Recurso | Expectativa |
| --- | --- |
| CPU | Menos consultas, agregações, serialização e renderizações |
| Memória | Menos alocações temporárias e respostas simultâneas |
| Banco | Menos leituras repetidas com o pool atual |
| Processos | Nenhum novo processo exigido pelas correções |
| Threads | Menor trabalho; a contagem interna pode permanecer igual |

A redução de chamadas não equivale diretamente à mesma redução percentual de CPU ou RSS. O consumo base do Node.js e as threads internas continuam existindo. Medir a hospedagem antes e depois sob condições equivalentes.

## Validação atual e testes das correções

Após sincronizar as dependências com `npm ci`, a versão auditada passou em 49 testes automatizados com `npm test` e na verificação `npm run typecheck`. Os testes de serviço usaram o banco temporário de teste. Os trechos propostos não foram aplicados nem validados como alterações. A navegação observada em produção cobriu a vitrine, um produto e a abertura de outra aba, sem fluxo autenticado de compra.

Checklist para a implementação:

1. Medir chamadas no carregamento, navegação, retorno de foco e múltiplas abas.
2. Simular rede lenta e confirmar uma única requisição em andamento por recurso no navegador.
3. Testar cache vazio, expiração, falha de banco e acessos concorrentes no servidor.
4. Validar login, cadastro, logout, sessão expirada e troca de conta entre abas, inclusive com consultas em andamento.
5. Confirmar que um cliente nunca recebe dados de outro e que respostas privadas e erros continuam sem cache compartilhado.
6. Editar preço, disponibilidade, produto e taxa de entrega e verificar invalidação e atualização visual.
7. Confirmar que pedidos usam preços atuais e continuam recusando valores desatualizados.
8. Testar pizzas, sabores, adicionais, promoções, favoritos e repetição de pedidos.
9. Conferir checkout, CEP, rascunho, WhatsApp e proteção contra pedido duplicado.
10. Acompanhar todos os estados do pedido e confirmar o encerramento do polling.
11. Carregar várias páginas do histórico e verificar paginação, concorrência e atualização manual.
12. Confirmar avisos administrativos em todas as áreas do painel e em segundo plano.
13. Comparar o visual em celular e desktop, navegação por teclado e redução de movimento.
14. Executar testes automatizados, TypeScript, build e os testes de navegador pertinentes após a implementação.
15. Medir processos, threads, RSS, CPU, conexões e consultas por minuto na hospedagem, com carga equivalente antes e depois.

## Referências técnicas

- [Cache no modelo sem Cache Components](https://nextjs.org/docs/app/guides/caching-without-cache-components)
- [Cache de consultas com unstable_cache](https://nextjs.org/docs/app/api-reference/functions/unstable_cache)
- [Invalidação com revalidateTag](https://nextjs.org/docs/app/api-reference/functions/revalidateTag)
- Guias locais da versão instalada em `node_modules/next/dist/docs/01-app/` sobre Route Handlers, cache, `unstable_cache`, `revalidateTag` e `connection`.
