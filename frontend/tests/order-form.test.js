import { describe, it, expect } from 'vitest'
import { mount } from '@vue/test-utils'
import OrderForm from '../src/presentation/components/OrderForm.vue'
describe('OrderForm', () => {
  it('emits a valid order and blocks invalid quantity', async () => {
    const wrapper = mount(OrderForm)
    await wrapper.get('[data-testid=product-name]').setValue('Widget A')
    await wrapper.get('[data-testid=quantity]').setValue(0)
    await wrapper.get('[data-testid=due-date]').setValue('2027-01-20')
    await wrapper.get('form').trigger('submit')
    expect(wrapper.emitted('submit')).toBeUndefined()
    expect(wrapper.text()).toMatch(/quantity/i)
    await wrapper.get('[data-testid=quantity]').setValue(25)
    await wrapper.get('form').trigger('submit')
    expect(wrapper.emitted('submit')[0][0]).toEqual({ productName: 'Widget A', quantity: 25, dueDate: '2027-01-20' })
  })
})
