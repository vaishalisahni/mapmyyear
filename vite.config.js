import { defineConfig, loadEnv } from 'vite'
import react from '@vitejs/plugin-react'

/** Runs the Pro serverless function on the dev server too, using the values in .env. */
const proApi = () => ({
  name: 'pro-api',
  apply: 'serve',
  configureServer(server) {
    const env = loadEnv(server.config.mode, server.config.root, ['GOOGLE_', 'RAZORPAY_', 'SESSION_', 'MONGODB_'])
    Object.assign(process.env, env)
    server.middlewares.use('/api/pro', async (req, res) => {
      const chunks = []
      for await (const chunk of req) chunks.push(chunk)
      req.body = chunks.length ? JSON.parse(Buffer.concat(chunks).toString()) : undefined
      res.status = (code) => ((res.statusCode = code), res)
      res.json = (data) => {
        res.setHeader('Content-Type', 'application/json')
        res.end(JSON.stringify(data))
      }
      const { default: handler } = await server.ssrLoadModule('/api/pro.js')
      await handler(req, res)
    })
  },
})

export default defineConfig({ plugins: [react(), proApi()] })
