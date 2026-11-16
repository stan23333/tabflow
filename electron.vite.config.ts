import { resolve } from 'node:path'
import { defineConfig, externalizeDepsPlugin } from 'electron-vite'
import react from '@vitejs/plugin-react'
import tailwindcss from '@tailwindcss/vite'
import { viteStaticCopy } from 'vite-plugin-static-copy'

export default defineConfig({
  main: {
    plugins: [externalizeDepsPlugin()],
    build: {
      rollupOptions: {
        input: { index: resolve(__dirname, 'electron/main.ts') }
      }
    }
  },
  preload: {
    plugins: [externalizeDepsPlugin()],
    build: {
      rollupOptions: {
        input: { index: resolve(__dirname, 'electron/preload.ts') }
      }
    }
  },
  renderer: {
    base: './',
    root: '.',
    resolve: {
      alias: { '@': resolve(__dirname, 'src') }
    },
    plugins: [
      react(),
      tailwindcss(),
      viteStaticCopy({
        targets: [
          {
            src: 'node_modules/pdfjs-dist/cmaps/*',
            dest: 'pdfjs/cmaps',
            rename: { stripBase: 3 }
          },
          {
            src: 'node_modules/pdfjs-dist/standard_fonts/*',
            dest: 'pdfjs/standard_fonts',
            rename: { stripBase: 3 }
          }
        ]
      })
    ],
    server: {
      port: 5174,
      strictPort: true
    },
    build: {
      rollupOptions: {
        input: resolve(__dirname, 'index.html')
      }
    }
  }
})
