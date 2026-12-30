const { loadEnvConfig } = require('@next/env');

// Match Next.js precedence, including shell overrides and test isolation.
// Never log the returned object: it contains the environment values.
loadEnvConfig(process.cwd(), process.env.NODE_ENV !== 'production', {
  info() {},
  error() { console.error('Não foi possível carregar um arquivo de ambiente.'); },
});
