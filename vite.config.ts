import { defineConfig } from 'vite'
import pyodideAssets from 'crypto-lab-hidden-bit/vite-pyodide'
import pythonKit from 'crypto-lab-hidden-bit/vite-python-kit'
export default defineConfig({
  base: '/crypto-lab-patron-shield/',
  plugins: [
    pyodideAssets(),
    pythonKit({ fileName: 'patron-shield-python-kit.zip', prefix: 'patron-shield-python-kit' }),
  ],
  build: {
    outDir: 'dist',
    sourcemap: true,
    rollupOptions: { input: { index: 'index.html' } },
  },
})
