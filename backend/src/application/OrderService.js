import { randomUUID } from 'node:crypto'
import { validateOrderInput, validateStatus } from '../domain/Order.js'
export class NotFoundError extends Error { constructor(m='Order not found'){ super(m); this.name='NotFoundError' } }
// Use cases depend only on the repository port (list/getById/insert/update/remove), never on SQLite or Express.
export class OrderService {
  constructor(repository) { this.repository = repository }
  list(query) { return this.repository.list(query) }
  create(input) {
    const data = validateOrderInput(input)
    return this.repository.insert({ id: randomUUID(), ...data, status: 'Pending' })
  }
  updateStatus(id, status) {
    validateStatus(status)
    const updated = this.repository.update(id, { status })
    if (!updated) throw new NotFoundError()
    return updated
  }
  edit(id, input) {
    const data = validateOrderInput(input)
    const updated = this.repository.update(id, data)
    if (!updated) throw new NotFoundError()
    return updated
  }
  remove(id) { if (!this.repository.remove(id)) throw new NotFoundError() }
}
