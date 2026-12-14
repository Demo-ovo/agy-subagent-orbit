import { readFileSync } from 'node:fs'
import { fileURLToPath } from 'node:url'
import react from '@vitejs/plugin-react'
import { defineConfig } from 'vite'
import { viteSingleFile } from 'vite-plugin-singlefile'

export default defineConfig({
  root: fileURLToPath(new URL('.', import.meta.url)),
  plugins: [
    react(),
    {
      name: 'inline-plugin-icon',
      transformIndexHtml() {
        const svg = readFileSync(new URL('../assets/logo.svg', import.meta.url), 'utf8').replaceAll('\r\n', '\n')
        const href = 'data:image/svg+xml;base64,' + Buffer.from(svg, 'utf8').toString('base64')
        return [{ tag: 'link', attrs: { rel: 'icon', href }, injectTo: 'head' }]
      },
    },
    viteSingleFile({ outputFileName: 'app.html' }),
  ],
  server: { fs: { allow: [fileURLToPath(new URL('../', import.meta.url))] } },
  esbuild: { pure: ['console.debug'] },
  build: {
    outDir: fileURLToPath(new URL('../dist/', import.meta.url)),
    emptyOutDir: true,
    target: 'es2022',
    modulePreload: false,
    reportCompressedSize: true,
  },
})
