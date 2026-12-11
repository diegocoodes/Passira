export const META_PIXEL_ID = '1464091732348995';

export function isMetaPixelPage(pathname: string) {
  return pathname === '/' || /^\/conferencia\/?$/.test(pathname) || /^\/produto\/[^/]+\/?$/.test(pathname);
}
