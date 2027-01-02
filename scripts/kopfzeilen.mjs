// Sicherheits-Kopfzeilen für alle Installationsarten. Die Werte stehen auch in
// docker/nginx.conf, vercel.json und public/_headers, weil jeder Hoster sein eigenes Format
// hat; kopfzeilen.test.ts prüft, dass alle gleich sind. Der lokale Server (serve-out.mjs)
// setzt sie ebenfalls, damit die E2E-Tests mit ihnen laufen.

const CSP = {
  "default-src": "'self'",
  // Der statische Export von Next.js bringt Skripte direkt in der Seite mit; eine Nonce
  // bräuchte einen Server, der jede Seite einzeln erzeugt.
  "script-src": "'self' 'unsafe-inline'",
  "style-src": "'self' 'unsafe-inline'",
  // blob: und data: für Vorschau, QR-Code und Kartensymbole, OpenStreetMap für die Karte.
  "img-src": "'self' blob: data: https://tile.openstreetmap.org",
  // Adressdienst, Kurzcode- und Feedback-Dienst; die Adressen der Dienste sind einstellbar.
  "connect-src": "'self' https:",
  // Vorschau von Videos, Ton und PDF aus verknüpften Ordnern.
  "media-src": "'self' blob:",
  "frame-src": "'self' blob:",
  "object-src": "'self' blob:",
  "worker-src": "'self'",
  "base-uri": "'self'",
  "form-action": "'self'",
  "frame-ancestors": "'none'",
};

export const SICHERHEITS_KOPFZEILEN = {
  "Content-Security-Policy": Object.entries(CSP)
    .map(([name, wert]) => `${name} ${wert}`)
    .join("; "),
  "X-Frame-Options": "DENY",
  "X-Content-Type-Options": "nosniff",
  // Kacheln und Adressdienst von OpenStreetMap verlangen einen Referer; es geht nur die
  // Domain mit, nie die aufgerufene Seite.
  "Referrer-Policy": "strict-origin-when-cross-origin",
  // Kamera für den QR-Code, Standort für den Einsatzort. Alles andere braucht die App nicht.
  "Permissions-Policy": "camera=(self), geolocation=(self), microphone=(), payment=(), usb=()",
};
