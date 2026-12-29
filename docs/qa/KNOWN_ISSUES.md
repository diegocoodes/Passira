# Pendências conhecidas

- Credenciais e aprovação CW ainda não liberadas. OAuth, catálogo, pedido, eventos e cancelamento precisam de homologação real.
- Não há confirmação documental de idempotência da criação externa. UNKNOWN bloqueia retry automático; polling limitado sem correspondência mantém contingência.
- Entrega exige coordenadas reais ausentes no checkout atual. Administrador precisa conferir contexto antes do envio; não há geocodificador.
- Combos, promoções/horários externos, cálculo não SUM e opções fracionadas por sabor são bloqueados por segurança. Validar representação comercial com o fornecedor.
- Catálogos muito grandes usam seletor externo completo do snapshot; avaliar busca remota/virtualização na homologação.
- PostgreSQL 16/MySQL 8.4: migrations e 24 testes de sistema por conector aprovados no CI descartável. Não equivale à homologação completa do pipeline CW ou das versões finais da hospedagem.
- Scheduler da hospedagem não instalado. Endpoint autenticado e comando Node estão prontos, exigem configuração posterior.
- Retenção proposta documentada, sem limpeza automática ou exclusão executada.
- Dados históricos sem pagamento/data/categoria não são reconstruídos. Métricas mostram desconhecidos ou ficam fora do recorte correspondente.
- Impressão automática e 3LM dependem de contrato/equipamento e não integram esta entrega. Alterações locais anteriores de impressão foram preservadas.
- CI aprovado no [run 52630356822](https://github.com/diegocoodes/Passira/actions/runs/52630356822). Publicação remota/TLS do novo código depende de deploy autorizado.

- Windows/Node24/libsql: encerramento nativo intermitente 0xC0000005 após asserções aprovadas. npm test serial reduz concorrência, mas não corrige a dependência; preservar falha de processo e avaliar atualização estável/homologada separadamente. [Relato semelhante](https://github.com/tursodatabase/libsql-js/issues/231). Suíte serial de 190 testes teve rodada completa aprovada; outras rodadas falharam no encerramento. CI Linux aprovado no run 52630356822; isso não corrige o problema nativo do Windows.
