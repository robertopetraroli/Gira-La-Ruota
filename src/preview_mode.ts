export function shouldShowPreviewTools(
  isDev: boolean,
  hostname: string,
  search = '',
): boolean {
  const params = new URLSearchParams(search);
  if (params.get('final') === '1') return false;
  if (params.get('preview') === '1') return true;
  const host = hostname.toLowerCase();
  if (host.startsWith('ais-pre-')) return false;
  return isDev || host.startsWith('ais-dev-');
}
