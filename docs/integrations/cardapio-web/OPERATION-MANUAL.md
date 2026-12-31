# Manual da homologação

Para a validação final, consulte [FINAL-HOMOLOGATION](./FINAL-HOMOLOGATION.md), [matriz](./REAL-TEST-MATRIX.md) e [janela de webhooks](./WEBHOOK-VALIDATION.md). As melhorias adicionais só estarão no domínio principal após sua autorização própria. Na nova interface, selecione um ou mais itens vinculados, quantidades e adicionais permitidos. Pagamentos sem vínculo ficam indisponíveis e o servidor também os bloqueia.

Antes de retomar o pedido 17: selecione seu identificador exclusivo e use **Conferir pedido selecionado**, sem clicar em enviar. Confira método persistido, origem, totais, referência, jobs e identificador externo. Depois use **Simular payload final**: a nova verificação compara CEP, rua, bairro, município/UF e coerência regional das coordenadas, e não altera o endereço. Se houver divergência, preserve o pedido e revise os dados controlados. Não editar silenciosamente o snapshot nem criar substituto para contornar UNKNOWN. O centro do CEP não comprova o número ou ponto exato; o responsável deve verificá-los.

Webhooks reais continuam bloqueados pelo token exposto. O worker secret preparado está somente no arquivo local ignorado `.env.cw-worker-secret.local` deste worktree; não está ativo no servidor. Solicite a rotação oficial do webhook_token e cadastre cada variável individualmente na janela aprovada. Não remover a pausa geral: durante essa janela os eventos atualizam o estado externo, e a reconciliação selecionada atualiza o estado local de homologação.

1. Publicar o código na aplicação adequada somente após os gates e a autorização documentados no relatório. Não reconectar o OAuth já existente.
2. Abrir `/admin/integracoes/cardapio-web`, confirmar Conectado, Sandbox, TESTE - Passira, 13042 e testar a conexão existente.
3. Manter orders=false, queue=false, webhooks=false e sincronização pausada. Catálogo pode permanecer true.
4. Em Produtos, atualizar catálogo. Conferir Coca Zero 68223, código 2169207, ACTIVE, 850 centavos e sem complementos. Não fazer vinculação em massa. CASH deve estar vinculado a 24721 sem bandeira.
5. Abrir **Homologação**, validar configuração e salvar a regra San Martin/Recife/PE, taxa 500, prazo 45, mínimo zero, frete grátis vazio.
6. Preencher o formulário com contato e endereço controlados pelo responsável. Selecionar a variante price-2778747 e Dinheiro. Deixar troco vazio.
7. Simular orçamento e conferir 850 + 500 = 1350. Criar pedido de homologação. Isso não transmite nem imprime.
8. Selecionar o identificador exclusivo, simular o payload final e registrar número/ID/hash, itens, taxa e total sanitizados. Solicitar a aprovação explícita do responsável antes de usar **Confirmar envio do pedido selecionado**.
9. Confirmado o envio, guardar externalOrderId e resultado da tentativa. Consultar e reconciliar. Se UNKNOWN, não repetir o envio, não criar substituto para contornar a incerteza e não apagar o job.
10. Executar a matriz real de estados/cancelamento somente na janela acordada, com token de webhook renovado. Finalizar com flags operacionais novamente desligadas e evidências sem PII.

O painel não armazena dados de contato em localStorage. Logs e previews são sanitizados; confira os campos controlados do formulário antes da aprovação. Para um pedido retomado em outra sessão, confira seus dados pelo histórico administrativo autorizado antes de confirmar. Nunca compartilhe cookies, códigos OAuth, tokens ou chaves no relatório.

Os outros pagamentos identificados não são vinculados automaticamente. Se necessário em cenário posterior, o administrador deve conferir novamente o snapshot e salvar somente o vínculo autorizado na aba Pagamentos.
