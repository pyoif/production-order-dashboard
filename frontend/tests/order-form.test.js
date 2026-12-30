import { describe, it, expect } from 'vitest'
import { mount } from '@vue/test-utils'
import OrderForm from '../src/presentation/components/OrderForm.vue'
import { validateOrder, nextStatus, ORDER_STATUSES } from '../src/domain/order.js'

async function fill(wrapper, { productName = 'Widget A', quantity = 25, dueDate = '2027-01-20' } = {}) {
  await wrapper.get('[data-testid=product-name]').setValue(productName)
  await wrapper.get('[data-testid=quantity]').setValue(quantity)
  await wrapper.get('[data-testid=due-date]').setValue(dueDate)
}

describe('OrderForm', () => {
  it('emits a valid order', async () => {
    const wrapper = mount(OrderForm)
    await fill(wrapper)
    await wrapper.get('form').trigger('submit')
    expect(wrapper.emitted('submit')[0][0]).toEqual({ productName: 'Widget A', quantity: 25, dueDate: '2027-01-20' })
    expect(wrapper.find('[role=alert]').exists()).toBe(false)
  })
  it('trims the product name before emitting', async () => {
    const wrapper = mount(OrderForm)
    await fill(wrapper, { productName: '  Widget A  ' })
    await wrapper.get('form').trigger('submit')
    expect(wrapper.emitted('submit')[0][0].productName).toBe('Widget A')
  })
  it.each([
    ['quantity zero', { quantity: 0 }, /quantity/i],
    ['quantity negative', { quantity: -2 }, /quantity/i],
    ['blank product name', { productName: '   ' }, /product name/i],
    ['missing due date', { dueDate: '' }, /due date/i]
  ])('blocks %s and shows an alert', async (_label, patch, pattern) => {
    const wrapper = mount(OrderForm)
    await fill(wrapper, patch)
    await wrapper.get('form').trigger('submit')
    expect(wrapper.emitted('submit')).toBeUndefined()
    expect(wrapper.get('[role=alert]').text()).toMatch(pattern)
  })
  it('clears the error once the input is fixed', async () => {
    const wrapper = mount(OrderForm)
    await fill(wrapper, { quantity: 0 })
    await wrapper.get('form').trigger('submit')
    expect(wrapper.find('[role=alert]').exists()).toBe(true)
    await wrapper.get('[data-testid=quantity]').setValue(10)
    await wrapper.get('form').trigger('submit')
    expect(wrapper.find('[role=alert]').exists()).toBe(false)
    expect(wrapper.emitted('submit')).toHaveLength(1)
  })
  it('prefills from initial, uses the custom submit label and emits cancel', async () => {
    const initial = { id: 'x1', productName: 'Gear', quantity: 7, dueDate: '2027-02-01', status: 'Pending' }
    const wrapper = mount(OrderForm, { props: { initial, submitLabel: 'Save changes' } })
    expect(wrapper.get('[data-testid=product-name]').element.value).toBe('Gear')
    expect(wrapper.get('[data-testid=quantity]').element.value).toBe('7')
    expect(wrapper.get('[data-testid=due-date]').element.value).toBe('2027-02-01')
    expect(wrapper.get('button[type=submit]').text()).toBe('Save changes')
    const cancel = wrapper.findAll('button').find(b => b.text() === 'Cancel')
    await cancel.trigger('click')
    expect(wrapper.emitted('cancel')).toHaveLength(1)
  })
  it('hides cancel and defaults the label without initial', () => {
    const wrapper = mount(OrderForm)
    expect(wrapper.findAll('button').some(b => b.text() === 'Cancel')).toBe(false)
    expect(wrapper.get('button[type=submit]').text()).toBe('Add order')
  })
  it('resets to blank when initial becomes null', async () => {
    const initial = { productName: 'Gear', quantity: 7, dueDate: '2027-02-01' }
    const wrapper = mount(OrderForm, { props: { initial } })
    await wrapper.setProps({ initial: null })
    expect(wrapper.get('[data-testid=product-name]').element.value).toBe('')
    expect(wrapper.get('[data-testid=quantity]').element.value).toBe('1')
    expect(wrapper.get('[data-testid=due-date]').element.value).toBe('')
  })
})

describe('domain order rules', () => {
  it('validates each field', () => {
    expect(validateOrder({ productName: 'A', quantity: 1, dueDate: '2027-01-01' })).toBeNull()
    expect(validateOrder({ productName: '', quantity: 1, dueDate: '2027-01-01' })).toMatch(/product name/i)
    expect(validateOrder({ productName: 'A', quantity: 1.5, dueDate: '2027-01-01' })).toMatch(/quantity/i)
    expect(validateOrder({ productName: 'A', quantity: 1, dueDate: 'junk' })).toMatch(/due date/i)
  })
  it('advances status and stops at Completed', () => {
    expect(nextStatus('Pending')).toBe('In Progress')
    expect(nextStatus('In Progress')).toBe('Completed')
    expect(nextStatus('Completed')).toBe('Completed')
    expect(ORDER_STATUSES).toEqual(['Pending', 'In Progress', 'Completed'])
  })
})
