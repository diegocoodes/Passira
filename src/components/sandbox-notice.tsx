import { sandboxEnabled } from '@/server/sandbox';

export function SandboxNotice() {
  if (!sandboxEnabled()) return null;
  return <aside className="sandbox-notice" aria-label="Ambiente Sandbox">
    <strong>Sandbox</strong><span>Homologação restrita. Pedidos e impressão desativados.</span>
  </aside>;
}
