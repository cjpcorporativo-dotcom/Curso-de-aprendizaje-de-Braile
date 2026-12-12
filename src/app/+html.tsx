import { ScrollViewStyleReset, useServerDocumentContext } from 'expo-router/html';
import type { PropsWithChildren } from 'react';

/** Documento HTML raíz para web/PWA/escritorio (solo se usa en el renderizado estático). */
export default function Root({ children }: PropsWithChildren) {
  // SDK 58: Expo inyecta los scripts y estilos del bundle a través de headNodes/bodyNodes.
  const { bodyAttributes, bodyNodes, htmlAttributes, headNodes } = useServerDocumentContext();
  return (
    <html {...htmlAttributes} lang="es">
      <head>
        <meta charSet="utf-8" />
        <meta httpEquiv="X-UA-Compatible" content="IE=edge" />
        <meta name="viewport" content="width=device-width, initial-scale=1, viewport-fit=cover" />
        <meta name="description" content="Aprende braille en español paso a paso: cajetín interactivo, teclado Perkins, traductor y diccionario accesibles." />
        <title>Braille Universal · Aprende braille en español</title>
        <meta name="theme-color" content="#0B3D91" />
        <meta name="mobile-web-app-capable" content="yes" />
        <meta name="apple-mobile-web-app-capable" content="yes" />
        <meta name="apple-mobile-web-app-title" content="Braille" />
        <link rel="manifest" href="/manifest.json" />
        <link rel="apple-touch-icon" href="/icons/apple-touch-icon.png" />
        <ScrollViewStyleReset />
        <style dangerouslySetInnerHTML={{ __html: css }} />
        <script dangerouslySetInnerHTML={{ __html: swRegister }} />
        {headNodes}
      </head>
      <body {...bodyAttributes}>
        <a className="skip-link" href="#main-content">
          Saltar al contenido principal
        </a>
        {children}
        {bodyNodes}
      </body>
    </html>
  );
}

const css = `
body { background-color: #fff; }
@media (prefers-color-scheme: dark) { body { background-color: #000; } }
.skip-link { position: absolute; left: -9999px; top: 8px; z-index: 1000; padding: 12px 16px;
  background: #0B3D91; color: #fff; font: 700 17px system-ui, sans-serif; border-radius: 8px; }
.skip-link:focus { left: 8px; outline: 3px solid #C2410C; outline-offset: 2px; }
:focus-visible { outline: 3px solid #C2410C; outline-offset: 2px; }
@media (prefers-reduced-motion: reduce) { * { animation: none !important; transition: none !important; } }
`;

// No se registra dentro de la app de escritorio (Tauri), que ya sirve los archivos localmente.
const swRegister = `
document.addEventListener('click', function (e) {
  var link = e.target && e.target.closest && e.target.closest('.skip-link');
  if (!link) return;
  e.preventDefault();
  var mains = Array.prototype.slice.call(document.querySelectorAll('[id="main-content"]'));
  var target = mains.reverse().find(function (m) { return m.getClientRects().length && m.getBoundingClientRect().width > 0; });
  if (target) { target.setAttribute('tabindex', '-1'); target.focus(); }
});
if ('serviceWorker' in navigator && !window.__TAURI_INTERNALS__ && location.protocol === 'https:') {
  window.addEventListener('load', function () {
    navigator.serviceWorker.register('/sw.js').catch(function () {});
  });
}
`;
