'use strict';

/* ============================================================
   MASIR DEPLOYMENT CONFIG

   On the Vercel build (https://masir-konkour.vercel.app) the SQL API and
   WebSocket endpoint live on the Render Web Service, not on the frontend
   origin. Replace the placeholder below with that service URL, e.g.

       https://masir-sync-server.onrender.com

   Use no trailing slash. The legacy https://masir.ir deployment keeps its
   same-origin /api setup and is intentionally unaffected by this file.
   ============================================================ */
(function () {
  if (typeof window === 'undefined' || !window) return;
  const host = String((window.location && window.location.hostname) || '').toLowerCase();
  if (!/masir-konkour\.vercel\.app$/i.test(host)) return;
  if (window.MASIR_SQL_API_URL) return;
  window.MASIR_SQL_API_URL = 'https://REPLACE-WITH-RENDER-WEB-SERVICE.onrender.com';
})();
