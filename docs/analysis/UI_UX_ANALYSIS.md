# Interface e experiência do usuário

Inspeção de componentes e CSS em 15/12/2026. Não foram produzidas capturas novas nem medições de layout em um navegador executando a aplicação. As avaliações por resolução abaixo são previsões estáticas, não resultados visuais aprovados.

## Identidade e padrões existentes

| Elemento | Implementação encontrada |
| --- | --- |
| Paleta | `brand.css`: vermelho do logo #f9141d, verde #02984f, vermelho de controles #df101b/#bb0d16, verde de controles #007d40/#006b36, branco #ffffff e preto #171717. Cinzas #606060, #f6f6f6 e #e2e2e2; fundos suaves derivados de vermelho/verde |
| Tipografia | `fonts.css`: Barlow Condensed 600/700 para títulos; Source Sans 3 variável 400 a 700 para texto, em WOFF2 local com font-display swap |
| Botões | Classes button, primary, secondary, icon-button, text-button. Controles principais com cerca de 48 px; há ações menores de 34, 36 e 38 px |
| Formulários | field, form-grid, admin-form-grid; labels, validação nativa e mensagens de API. CPF/telefone/CEP mascarados, selects e radio groups |
| Modais | `Dialog` usa dialog nativo, showModal, Escape, backdrop e bloqueio de scroll; edição de produto também usa página e estado próprios |
| Cards | Produtos com imagens, favoritos e estado de conferência; pedido administrativo em details/summary; indicadores e ranking em cards |
| Tabelas | Não foi encontrada tabela operacional reutilizável. Registros em `admin-logs.tsx` usam lista ordenada, details e paginação; produtos/pedidos também usam listas/cards próprios |
| Espaçamento | Múltiplos valores locais: 12, 16, 18, 20, 24, 26, 28, 32 e 40 px. Não há escala única formalizada de tokens de espaçamento |
| Ícones | lucide-react, com labels em diversas ações que mostram só ícone |
| Navegação | Loja com âncoras de categoria, busca, favoritos e carrinho; produto em rota própria; checkout em três etapas; painel com abas locais e sidebar |
| Movimento | Hooks próprios, animação de abertura, transições CSS e prefers-reduced-motion; não há biblioteca de animação instalada |
| Biblioteca visual | CSS próprio e Tailwind configurado; não há kit externo de componentes comprovado |

Algumas variáveis antigas, como wine e olive, são aliases das cores da marca em `brand.css`, não evidência de uso atual de outra paleta. A cascata importa diversas folhas no layout raiz; avaliar sempre o estilo final, pois valores de globals.css são sobrescritos por folhas posteriores.

## Resoluções solicitadas

| Resolução | Evidência estática | Risco a validar em navegador |
| --- | --- | --- |
| 375 × 812 | Painel entra nas regras <=760 e <=390. Sidebar vira faixa superior; formulários em coluna; botão de atualizar do cabeçalho fica oculto | Cabeçalho com título e data, alcance das abas horizontais, duas colunas de indicadores, foco com teclado virtual, ações fora da primeira dobra |
| 390 × 844 | Mesmas regras, incluindo max-width 390. Campos administrativos usam 15 px e os de login 16 px | Zoom de campos no Safari iOS, texto de nome/bairro longo, altura do checkout e barra de ações, atualização manual acessível fora do ícone oculto |
| 768 × 1024 | Regra <=1180 mantém sidebar de 205 px; regra móvel de 760 não entra. Área útil fica estreita e formulário administrativo mantém duas colunas | É a faixa prioritária de teste: sidebar mais padding e superfície reduzem espaço para formulário, data e detalhes do pedido. Não foi comprovado overflow |
| 1366 × 768 | Sidebar de 238 px, dashboard com quatro indicadores e duas colunas de visão geral | Alta densidade vertical, cabeçalho e ferramentas consomem espaço; lista pode exigir rolagem frequente para atender vários pedidos |
| 1920 × 1080 | admin-content tem max-width 1480; sidebar persistente e grids amplos. Loja limita contêineres e usa imagens adaptativas | Aproveitamento do espaço para a futura central, distância entre ações, legibilidade de notas pequenas e consistência das colunas |

Outros breakpoints relevantes: 1180, 1000, 760, 540, 390 e 360 px conforme a folha. Há regras adicionais por seção; não existe um único sistema de breakpoints compartilhado. O teste existente `tests/browser/storefront.spec.ts` verifica larguras 320, 390, 768, 1024, 1440 e 1860 com altura 900, portanto não cobre exatamente os cinco pares solicitados. Não foi reexecutado.

## Acessibilidade e legibilidade

Pontos positivos: dialog nativo; labels; estados aria-pressed e aria-current em escolhas; mensagens role=alert/status; foco explícito ao mudar etapa do checkout; legendas nos grupos de opções; links de salto em telas da conta; observância de redução de movimento. O HTML de impressão usa textContent, evitando interpretar observações como marcação.

Pontos a validar ou corrigir em etapa posterior:

| Prioridade | Evidência | Impacto e recomendação |
| --- | --- | --- |
| Média | `admin.css`: vários textos de 10 a 12 px; fonte 15 px em campos administrativos | Leitura cansativa e possível zoom em dispositivos móveis. Priorizar 14 a 16 px em informações operacionais e testar com equipe |
| Média | Ações menores que 44 px em navegação, segmentos e controles de categoria | Não declarar falha de norma apenas por esse valor. Testar tamanho, distância e uso por toque; adotar alvo confortável para ambiente de cozinha |
| Média | `admin-panel.tsx`: navegação por estado, details para todos os pedidos | Falta de contexto na URL e pouca visão simultânea. Criar central dedicada e preservar filtros ao voltar |
| Média | `use-order-alerts.ts`: som depende de gesto e só detecta novos received após primeira carga | Funcionário pode assumir cobertura maior que a existente. Exibir estado do som e conexão e separar aviso de novo pedido de etapa atual |
| Média | `AdminSettings` tem muitos custos de adicionais em uma única página | Rolagem longa e mistura de tarefas. Separar operação de entrega e custos sem eliminar funções atuais |
| Baixa | `admin.css` oculta o ícone de atualizar em <=390 | Polling existe, mas falta uma ação manual evidente nessa posição. Validar alternativa na central |
| Média | Estilos distribuídos e imports globais no layout raiz | Regressões por cascata. Consolidar tokens e escopo de módulos sem reescrever a marca |

Não foi calculado contraste de todas as combinações finais, realizada navegação completa por teclado, leitor de tela ou auditoria WCAG. Não afirmar conformidade. Um inventário de aria e CSS não comprova comportamento do foco, anúncio de atualização ou ordem de leitura no DOM final.

## Operação em alta demanda

O fluxo atual permite atender pedidos, mas exige atenção constante à lista. A recomendação é tornar número, idade, modalidade, status e ação principal visíveis sem abrir detalhes; destacar observações sem depender apenas de cor. Cancelamento e reimpressão devem pedir motivo quando necessário e registrar o ator. A cozinha deve receber visão limitada a itens e preparo, enquanto endereço/CPF ficam restritos às tarefas que precisam deles.

A atualização deve manter a posição da lista e o foco, informar quando a conexão estiver atrasada e reconciliar ações concorrentes. Cronômetros devem usar timestamps do servidor e uma atualização compartilhada por tela, sem iniciar uma requisição por card. Sons precisam de ativação explícita, opção de teste e recuperação após suspensão da aba.

## Verificação visual e limites do ambiente

Playwright está instalado e há suíte própria. Entretanto `playwright.config.ts` executa db:migrate e db:setup antes do servidor e os testes autenticados criam contas, sessões, produtos e pedidos. A proibição de migrations e alterações de banco impede executar essa suíte nesta etapa. Também não foi iniciado servidor ligado ao banco local: log de falha e rate limiting podem escrever mesmo em requisições GET, e não existe modo de aplicação somente leitura configurado.

Uma revisão auxiliar pelo 21st foi executada sobre `admin-panel.tsx` e retornou zero achados, mas informou que **seis linhas com mais de 1.000 caracteres não foram verificadas**. Isso limita fortemente a cobertura e não substitui a inspeção manual descrita acima.

Para validar as cinco resoluções depois, preparar ambiente descartável autorizado, fixtures com nomes e endereços longos, vários pedidos simultâneos e papéis distintos. Testar loja, produto, carrinho, login, checkout, central, formulários e falha de conexão. Medir overflow, foco, contraste, zoom 200%, teclado, redução de movimento e uso com toque. Instalação de browsers, se necessária, deve ocorrer apenas na etapa apropriada.

Manter vermelho, verde, branco e preto Passira, cinzas neutros, Barlow Condensed e Source Sans 3 em qualquer recomendação futura. Não há proposta de trocar a identidade visual.
