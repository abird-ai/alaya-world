export function loopback(origin: string, minPort = 1) {
  const match = /^http:\/\/127\.0\.0\.1:([1-9]\d{0,4})$/.exec(origin);
  return !!match && Number(match[1]) >= minPort && URL.parse(origin)?.origin === origin;
}

export function buildViewer(origin: string, previewPath: string) {
  const url = URL.parse(origin);
  // URL also accepts wildcards and punctuation that must never enter a CSP host-source.
  const https = url?.protocol === 'https:' && url.origin === origin && url.port !== '0' &&
    url.hostname.length <= 253 && url.hostname.split('.').every(label => /^[a-z0-9](?:[a-z0-9-]{0,61}[a-z0-9])?$/.test(label));
  if (!https && !loopback(origin)) throw Error('--build requires a canonical HTTPS or http://127.0.0.1:<port> origin');
  if (!/^\/build\/preview\/[a-f0-9]{64}\/index\.html$/.test(previewPath))
    throw Error('--build requires /build/preview/<64 lowercase hex>/index.html');
  return origin + previewPath;
}

export function buildEntry(origin: string, href: string, controller: {scriptURL: string} | null | undefined) {
  return (href === origin + '/build' || href === origin + '/build/index.html') &&
    (!controller || controller.scriptURL === origin + '/sw.js');
}
