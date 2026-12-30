// Executar somente na sessao administrativa existente do dominio principal.
// Faz apenas GETs locais de metadados. Nao chama a CW nem le/exibe tokens.
(async () => {
  if (location.origin !== 'https://restaurantepassira.com.br') throw new Error('WRONG_ORIGIN');
  const read = async path => {
    const response = await fetch(path, {
      method: 'GET', credentials: 'same-origin', redirect: 'error', cache: 'no-store',
      signal: AbortSignal.timeout(15000),
    });
    if (!response.ok) throw new Error(`HTTP_${response.status}`);
    return response.json();
  };
  const status = await read('/api/admin/integrations/cardapio-web/status/');
  const workspace = await read('/api/admin/integrations/cardapio-web/workspace/?section=overview');
  const scopes = Array.isArray(status.scopes) ? status.scopes.filter(value => typeof value === 'string') : [];
  const gates = workspace.gates || {};
  console.log(JSON.stringify({
    status: status.status,
    environment: status.environment,
    storeId: status.storeId,
    scopes,
    identityMatches: status.status === 'CONNECTED' && status.environment === 'sandbox' && status.storeId === '13042',
    catalogAndStoreScopesPresent: scopes.includes('catalog') && scopes.includes('store'),
    catalogGateEnabled: gates.catalog === true,
    orderGateDisabled: gates.orders === false,
    queueGateDisabled: gates.queue === false,
    webhookGateDisabled: gates.webhooks === false,
    thisDiagnosticMutatesTokens: false,
    publishedCatalogFlowMayRefreshTokens: true,
  }, null, 2));
})().catch(error => {
  console.log(JSON.stringify({
    diagnostic: 'blocked',
    code: /^HTTP_\d{3}$/.test(error?.message || '') || error?.message === 'WRONG_ORIGIN'
      ? error.message : 'READINESS_UNAVAILABLE',
  }));
});
