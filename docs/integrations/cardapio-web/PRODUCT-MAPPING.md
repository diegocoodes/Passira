# Mapeamento de produtos e opções

Administrador com settings.manage acessa /admin/integracoes/cardapio-web e Produtos. Atualiza catálogo, pesquisa por nome/variante, filtra categoria ou situação, escolhe item externo e confirma explicitamente. Salvar sem destino remove o vínculo. Sugestões por nome normalizado/código nunca são salvas automaticamente. Revisões impedem sobrescrever edição concorrente. Auditoria registra ator sem tokens.

Variantes locais mapeiam itens externos. IntegrationOptionMapping usa ADDITION, SIZE ou FLAVOR e exige contexto do item externo. Sabores e tamanho precisam produzir exatamente o preço histórico. Adicionais de grupos SUM, quantidades inteiras e observações individuais são suportados; opções não viram texto silenciosamente.

Combos, promoções externas, janelas externas de horário, cálculos MEAN/MAX/MIN e adicionais fracionados por meio sabor permanecem bloqueados para revisão. Pizzas de múltiplos sabores precisam apontar para o mesmo item/tamanho e ter opções compatíveis. Isto é preparação conservadora, não homologação de todas as composições. Pedido local permanece salvo.

Estados: vinculado, sem vínculo, preço divergente, indisponível, externo removido e revisão. Opções incompatíveis são explicadas por códigos de validação no pedido. A validação administrativa confere até 50 pedidos em revisão e informa tamanho da amostra.
