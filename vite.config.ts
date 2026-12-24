import { fileURLToPath, URL } from 'node:url'
import react from '@vitejs/plugin-react'
import { defineConfig, type Connect, type Plugin } from 'vite'
import news from './api/news'

/** Vercel serves api/news.ts in production. This does the same for `npm run dev` and `npm run preview`. */
function localApi(): Plugin {
  const serve: Connect.NextHandleFunction = async (_req, res) => {
    const answer = await news()
    res.statusCode = answer.status
    res.setHeader('content-type', 'application/json')
    res.end(await answer.text())
  }
  return {
    name: 'local-api',
    configureServer: (server) => { server.middlewares.use('/api/news', serve) },
    configurePreviewServer: (server) => { server.middlewares.use('/api/news', serve) },
  }
}

export default defineConfig({
  plugins: [react(), localApi()],
  resolve: { alias: { '@': fileURLToPath(new URL('./src', import.meta.url)) } },
})
