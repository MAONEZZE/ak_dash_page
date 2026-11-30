import tailwindcss from '@tailwindcss/vite'
import legacy from '@vitejs/plugin-legacy'
import react from '@vitejs/plugin-react'
import { defineConfig } from 'vite'
import { pluginAchatarCamadasCss } from './build/achatar-camadas-css.ts'

/*
 * Piso de compatibilidade: Chrome 66, de um aparelho que exibe o dashboard.
 * Também cobre a TV Samsung 2023 (Tizen 7 / Chromium 94). Sem `target`
 * explícito o Vite usa o default moderno e emite sintaxe que esses browsers
 * não parseiam. Ver docs/plans/compat-navegador-antigo.md.
 */
const ALVO_LEGADO = 'chrome66'

export default defineConfig({
  plugins: [
    react(),
    tailwindcss(),
    pluginAchatarCamadasCss(),
    legacy({
      modernTargets: ['chrome >= 66'],
      modernPolyfills: true,
      renderLegacyChunks: false,
    }),
  ],
  build: {
    target: ALVO_LEGADO,
    cssTarget: ALVO_LEGADO,
  },
})
