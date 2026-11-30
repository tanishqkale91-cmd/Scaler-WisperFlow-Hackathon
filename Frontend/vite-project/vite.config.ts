import react from '@vitejs/plugin-react'
import { defineConfig, type Plugin } from 'vite'
import { readdir, readFile, writeFile } from 'node:fs/promises'
import { resolve, dirname, relative, sep } from 'node:path'
import { fileURLToPath } from 'node:url'
import { deterministicBuildId } from './src/pwa/buildId.js'

const projectRoot = dirname(fileURLToPath(import.meta.url))

function handWrittenServiceWorkerPlugin(): Plugin {
  return {
    name: 'bhashini-hand-written-service-worker',
    apply: 'build',
    async closeBundle() {
      const outputDirectory = resolve(projectRoot, 'dist')
      const assetDirectory = resolve(outputDirectory, 'assets')
      const files = await collectFiles(assetDirectory)
      const assetUrls = [
        '/index.html', '/manifest.webmanifest', '/favicon.svg', '/icons/bhashini.svg',
        ...files.map((path) => `/${relative(outputDirectory, path).split(sep).join('/')}`),
      ].sort()
      const buildId = deterministicBuildId(assetUrls)
      const template = await readFile(resolve(projectRoot, 'sw/sw.template.js'), 'utf8')
      const output = template
        .replaceAll('__BUILD_ID__', buildId)
        .replace('__PRECACHE_URLS__', JSON.stringify(assetUrls))
        .replaceAll('__INDEX_URL__', '/index.html')
      await writeFile(resolve(outputDirectory, 'sw.js'), output, 'utf8')
    },
  }
}

async function collectFiles(directory: string): Promise<string[]> {
  const entries = await readdir(directory, { withFileTypes: true })
  const nested = await Promise.all(entries.map((entry) => {
    const path = resolve(directory, entry.name)
    return entry.isDirectory() ? collectFiles(path) : [path]
  }))
  return nested.flat()
}

// https://vite.dev/config/
export default defineConfig({
  base: '/',
  devtools: {
    // Remove this `apply` property to enable devtools for build as well
    apply: 'serve',
  },
  plugins: [react(), handWrittenServiceWorkerPlugin()],
  server: {
    proxy: {
      '/api': {
        target: process.env.VITE_API_PROXY_TARGET || 'http://localhost:8000',
        changeOrigin: true,
      },
    },
  },
  preview: {
    proxy: {
      '/api': {
        target: process.env.VITE_API_PROXY_TARGET || 'http://localhost:8000',
        changeOrigin: true,
      },
    },
  },
})
