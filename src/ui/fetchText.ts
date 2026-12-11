/** Downloads a text file, turning network and HTTP failures into readable French messages. */
export async function fetchText(url: URL, signal?: AbortSignal): Promise<string> {
  let res: Response;
  try {
    res = await fetch(url, { signal });
  } catch (err) {
    if (err instanceof DOMException && err.name === 'AbortError') throw err;
    // The browser does not say why: offline, unknown host, or a server that forbids
    // cross-site reads (CORS) all look the same from here.
    throw new Error(
      `impossible de joindre ${url.host} (réseau indisponible, ou site qui n'autorise pas la lecture depuis une autre page : CORS).`,
      { cause: err },
    );
  }
  if (!res.ok) {
    throw new Error(`le serveur a répondu ${String(res.status)}${res.statusText ? ` ${res.statusText}` : ''}.`);
  }
  return res.text();
}
