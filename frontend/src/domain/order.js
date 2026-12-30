export const ORDER_STATUSES = ['Pending', 'In Progress', 'Completed']
export function validateOrder({ productName, quantity, dueDate }) {
  if (!productName?.trim()) return 'Product name is required'
  if (!Number.isInteger(quantity) || quantity <= 0) return 'Quantity must be a positive integer'
  if (!dueDate || Number.isNaN(Date.parse(dueDate))) return 'Due date must be a valid date'
  return null
}
export const nextStatus = s => ORDER_STATUSES[Math.min(ORDER_STATUSES.indexOf(s) + 1, ORDER_STATUSES.length - 1)]
