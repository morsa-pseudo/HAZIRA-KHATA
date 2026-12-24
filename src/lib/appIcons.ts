import appIconSrc from '../assets/images/icon_geometric_navy_1798109420318.jpg';

export function applyBrowserFavicon(): void {
  if (typeof document === 'undefined') return;

  const upsertLink = (rel: string, type?: string) => {
    let link = document.querySelector<HTMLLinkElement>(`link[rel="${rel}"]`);
    if (!link) {
      link = document.createElement('link');
      link.rel = rel;
      document.head.appendChild(link);
    }
    if (type) link.type = type;
    link.href = appIconSrc;
  };

  upsertLink('icon', 'image/jpeg');
  upsertLink('apple-touch-icon');
}
