import { DatabaseSync } from 'node:sqlite'
export class SqliteOrderRepository {
  constructor(path = process.env.DATABASE_PATH || 'orders.db') {
    this.db = new DatabaseSync(path)
    this.db.exec(`CREATE TABLE IF NOT EXISTS orders (
      id TEXT PRIMARY KEY, product_name TEXT NOT NULL, quantity INTEGER NOT NULL,
      status TEXT NOT NULL, due_date TEXT NOT NULL)`)
  }
  #row(r) { return r && { id: r.id, productName: r.product_name, quantity: r.quantity, status: r.status, dueDate: r.due_date } }
  list({ status, search, sort = 'dueDate', order = 'asc', page = 1, pageSize = 10 } = {}) {
    const where = [], params = []
    if (status) { where.push('status = ?'); params.push(status) }
    if (search) { where.push('(product_name LIKE ? OR id LIKE ?)'); params.push(`%${search}%`, `%${search}%`) }
    const clause = where.length ? `WHERE ${where.join(' AND ')}` : ''
    const column = sort === 'quantity' ? 'quantity' : 'due_date'
    const direction = order === 'desc' ? 'DESC' : 'ASC'
    const size = Math.min(Math.max(parseInt(pageSize) || 10, 1), 100)
    const current = Math.max(parseInt(page) || 1, 1)
    const total = this.db.prepare(`SELECT COUNT(*) AS c FROM orders ${clause}`).get(...params).c
    const items = this.db.prepare(`SELECT * FROM orders ${clause} ORDER BY ${column} ${direction} LIMIT ? OFFSET ?`)
      .all(...params, size, (current - 1) * size).map(r => this.#row(r))
    return { items, total, page: current, pageSize: size }
  }
  insert(order) {
    this.db.prepare('INSERT INTO orders VALUES (?, ?, ?, ?, ?)').run(order.id, order.productName, order.quantity, order.status, order.dueDate)
    return order
  }
  update(id, fields) {
    const current = this.#row(this.db.prepare('SELECT * FROM orders WHERE id = ?').get(id))
    if (!current) return null
    const next = { ...current, ...fields }
    this.db.prepare('UPDATE orders SET product_name=?, quantity=?, status=?, due_date=? WHERE id=?')
      .run(next.productName, next.quantity, next.status, next.dueDate, id)
    return next
  }
  remove(id) { return this.db.prepare('DELETE FROM orders WHERE id = ?').run(id).changes > 0 }
}
