export const META_PIXEL_ID = '1464091732348995';

export function isMetaPixelPage(pathname: string) {
  return pathname === '/' || /^\/conferencia\/?$/.test(pathname) || /^\/produto\/[^/]+\/?$/.test(pathname);
}

export const isMetaCheckoutPage = (pathname: string) => /^\/finalizar\/?$/.test(pathname);
export const isMetaAccountLanding = (pathname: string) => /^\/minha-conta\/?$/.test(pathname);
export const canSendMetaEvents = (pathname: string) => isMetaPixelPage(pathname) || isMetaCheckoutPage(pathname) || isMetaAccountLanding(pathname);
