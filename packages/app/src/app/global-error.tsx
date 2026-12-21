"use client";

/** Shows the error that reached the root and the browser's user agent, for a screenshot to name */
export default function GlobalError({ error }: { error: Error & { digest?: string } }) {
  const stack = error.stack?.split("\n").slice(0, 8).join("\n");
  const userAgent = typeof navigator === "undefined" ? "(server)" : navigator.userAgent;

  return (
    <html lang="en">
      <body style={{ margin: 0, padding: 24, background: "#fff", color: "#000" }}>
        <pre style={{ fontSize: 18, lineHeight: 1.4, whiteSpace: "pre-wrap", margin: 0 }}>
          {`Caught at: root layout\n\n${error.name}: ${error.message}\n`}
          {error.digest && `digest: ${error.digest}\n`}
          {`\n${userAgent}\n\n${stack ?? "(no stack)"}`}
        </pre>
      </body>
    </html>
  );
}
