/** Every JSON-LD object rendered in `container`, parsed, in document order. */
export function readJsonLd(container: HTMLElement): unknown[] {
  return [...container.querySelectorAll('script[type="application/ld+json"]')].map(
    (script) => JSON.parse(script.textContent ?? "") as unknown,
  );
}
