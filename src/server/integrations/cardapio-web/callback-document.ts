// Static HTML only. Never interpolate OAuth parameters or provider responses.
export const callbackDocument = `<!doctype html>
<html lang="pt-BR"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
<meta name="robots" content="noindex,nofollow"><title>Confirmar conexão | Passira</title>
<style>
@font-face{font-family:Source Sans 3;src:url('/fonts/source-sans-3-400-700.woff2') format('woff2');font-weight:400 700;font-display:swap}
@font-face{font-family:Barlow Condensed;src:url('/fonts/barlow-condensed-700.woff2') format('woff2');font-weight:700;font-display:swap}
*{box-sizing:border-box}body{margin:0;background:#f5f5f5;color:#171717;font:18px/1.5 'Source Sans 3',sans-serif;display:grid;min-height:100dvh;place-items:center;padding:24px}
main{max-width:560px;padding:32px;background:white;border:1px solid #dedede;border-radius:8px}h1{font:700 36px/1.1 'Barlow Condensed',sans-serif;margin-top:0}
button{font:700 18px 'Source Sans 3',sans-serif;min-height:48px;padding:12px 20px;background:#b71920;border:0;border-radius:4px;color:white;cursor:pointer}
a{color:#171717}button:focus-visible,a:focus-visible{outline:3px solid #166534;outline-offset:4px}
</style></head><body><main><h1>Confirmar conexão Cardápio Web</h1>
<p>Continue com a mesma sessão administrativa que iniciou a autorização.</p>
<form method="post" action="/api/integrations/cardapio-web/oauth/complete/"><button type="submit">Concluir conexão</button></form>
<p><a href="/admin/entrar/">Entrar no painel</a></p></main></body></html>`;
