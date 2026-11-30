import { StrictMode } from "react";
import { createRoot } from "react-dom/client";
import { BrowserRouter } from "react-router-dom";
import "./app/globals.css";
import App from "./App.tsx";
import { AuthProvider } from "./lib/auth";
import { instalarPolyfillFlexGap, suportaFlexGap } from "./lib/polyfill-flex-gap";
import { aplicarZoom, lerZoom } from "./lib/zoom";

// Antes do primeiro render, pra a página já abrir no zoom salvo (sem piscar em 100%).
aplicarZoom(lerZoom());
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
