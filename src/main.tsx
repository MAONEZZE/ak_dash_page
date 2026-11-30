import { StrictMode } from "react";
import { createRoot } from "react-dom/client";
import { BrowserRouter } from "react-router-dom";
import "./app/globals.css";
import App from "./App.tsx";
import { AuthProvider } from "./lib/auth";
import { instalarPolyfillFlexGap, suportaFlexGap } from "./lib/polyfill-flex-gap";
import { acompanharLargura, aplicarZoom, lerZoom } from "./lib/zoom";

// Antes do primeiro render: a página já abre no zoom salvo (sem piscar em 100%)
// e com as classes bp-* que fazem o papel dos breakpoints (ver lib/zoom).
aplicarZoom(lerZoom());
acompanharLargura();
instalarPolyfillFlexGap(document.body, { suporta: suportaFlexGap() });
createRoot(document.getElementById("root")!).render(
  <StrictMode>
    <BrowserRouter>
      <AuthProvider>
        <App />
      </AuthProvider>
    </BrowserRouter>
  </StrictMode>,
);
