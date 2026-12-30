export const ORDER_STATUSES = ['Pending', 'In Progress', 'Completed']
export class ValidationError extends Error { constructor(m){ super(m); this.name='ValidationError' } }
export function validateOrderInput({ productName, quantity, dueDate } = {}) {
  if (typeof productName !== 'string' || !productName.trim()) throw new ValidationError('Product name is required')
  if (!Number.isInteger(quantity) || quantity <= 0) throw new ValidationError('Quantity must be a positive integer')
  if (typeof dueDate !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(dueDate) || Number.isNaN(Date.parse(dueDate)))
    throw new ValidationError('Due date must be a valid date (YYYY-MM-DD)')
  return { productName: productName.trim(), quantity, dueDate }
}
export function validateStatus(status) {
  if (!ORDER_STATUSES.includes(status)) throw new ValidationError(`Status must be one of: ${ORDER_STATUSES.join(', ')}`)
  return status
}
