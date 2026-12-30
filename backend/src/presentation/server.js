import { createApp } from './app.js'
import { SqliteOrderRepository } from '../infrastructure/SqliteOrderRepository.js'
const port = process.env.PORT || 3000
createApp(new SqliteOrderRepository()).listen(port, () => console.log(`API listening on http://localhost:${port}`))
