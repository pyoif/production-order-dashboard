import express from 'express'
import cors from 'cors'
import { OrderService, NotFoundError } from '../application/OrderService.js'
import { ValidationError } from '../domain/Order.js'
export function createApp(repository) {
  const service = new OrderService(repository)
  const app = express()
  app.use(cors()); app.use(express.json())
  const handle = fn => (req, res) => {
    try { fn(req, res) } catch (e) {
      if (e instanceof ValidationError) return res.status(400).json({ error: e.message })
      if (e instanceof NotFoundError) return res.status(404).json({ error: e.message })
      console.error(e); return res.status(500).json({ error: 'Internal server error' })
    }
  }
  app.get('/api/health', (req, res) => res.json({ ok: true }))
  app.get('/api/orders', handle((req, res) => res.json(service.list(req.query))))
  app.post('/api/orders', handle((req, res) => res.status(201).json(service.create(req.body))))
  app.patch('/api/orders/:id', handle((req, res) => res.json(service.updateStatus(req.params.id, req.body?.status))))
  app.put('/api/orders/:id', handle((req, res) => res.json(service.edit(req.params.id, req.body))))
  app.delete('/api/orders/:id', handle((req, res) => { service.remove(req.params.id); res.status(204).end() }))
  app.use((req, res) => res.status(404).json({ error: 'Not found' }))
  return app
}
