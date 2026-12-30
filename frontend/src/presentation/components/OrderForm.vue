<script setup>
import { reactive, ref, watch } from 'vue'
import { validateOrder } from '../../domain/order.js'
const props = defineProps({ initial: { type: Object, default: null }, submitLabel: { type: String, default: 'Add order' } })
const emit = defineEmits(['submit', 'cancel'])
const form = reactive({ productName: '', quantity: 1, dueDate: '' })
const error = ref('')
watch(() => props.initial, v => Object.assign(form, v ?? { productName: '', quantity: 1, dueDate: '' }), { immediate: true })
function onSubmit() {
  const data = { productName: form.productName.trim(), quantity: Number(form.quantity), dueDate: form.dueDate }
  error.value = validateOrder(data) ?? ''
  if (!error.value) emit('submit', data)
}
</script>
<template>
  <form class="grid gap-3 sm:grid-cols-4" @submit.prevent="onSubmit" aria-label="Production order form">
    <label class="grid gap-1 text-sm">Product name
      <input data-testid="product-name" v-model="form.productName" required class="rounded border px-3 py-2" placeholder="Widget A" /></label>
    <label class="grid gap-1 text-sm">Quantity
      <input data-testid="quantity" v-model.number="form.quantity" type="number" min="1" required class="rounded border px-3 py-2" /></label>
    <label class="grid gap-1 text-sm">Due date
      <input data-testid="due-date" v-model="form.dueDate" type="date" required class="rounded border px-3 py-2" /></label>
    <div class="flex items-end gap-2">
      <button type="submit" class="rounded bg-blue-600 px-4 py-2 font-medium text-white hover:bg-blue-700 focus:outline-2">{{ submitLabel }}</button>
      <button v-if="initial" type="button" class="rounded border px-4 py-2" @click="emit('cancel')">Cancel</button>
    </div>
    <p v-if="error" role="alert" class="text-sm text-red-600 sm:col-span-4">{{ error }}</p>
  </form>
</template>
