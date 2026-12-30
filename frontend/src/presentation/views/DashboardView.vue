<script setup>
import { onMounted, ref } from 'vue'
import { useOrdersStore } from '../stores/orders.js'
import { ORDER_STATUSES, nextStatus } from '../../domain/order.js'
import OrderForm from '../components/OrderForm.vue'
const store = useOrdersStore()
const editing = ref(null)
onMounted(() => store.fetch())
const pages = () => Math.max(1, Math.ceil(store.total / store.pageSize))
function applyFilters() { store.page = 1; store.fetch() }
async function remove(order) { if (confirm(`Delete order for ${order.productName}?`)) await store.remove(order.id) }
async function saveEdit(data) { await store.edit(editing.value.id, data); editing.value = null }
</script>
<template>
  <main class="mx-auto max-w-6xl p-4 sm:p-8">
    <h1 class="text-2xl font-bold sm:text-3xl">Production Order Dashboard</h1>
    <p class="mt-1 text-slate-600">Manage production orders for the ERP workflow.</p>
    <section class="mt-6 rounded-xl border bg-white p-4 shadow-sm" aria-label="Create order">
      <h2 class="mb-3 font-semibold">{{ editing ? 'Edit order' : 'New production order' }}</h2>
      <OrderForm v-if="!editing" @submit="store.create" />
      <OrderForm v-else :initial="editing" submit-label="Save changes" @submit="saveEdit" @cancel="editing = null" />
    </section>
    <section class="mt-6 flex flex-wrap gap-3" aria-label="Filters">
      <label class="grid gap-1 text-sm">Search
        <input v-model="store.search" class="rounded border px-3 py-2" placeholder="Product name or Order ID" @input="applyFilters" /></label>
      <label class="grid gap-1 text-sm">Status
        <select v-model="store.status" class="rounded border px-3 py-2" @change="applyFilters">
          <option value="">All statuses</option><option v-for="s in ORDER_STATUSES" :key="s">{{ s }}</option></select></label>
      <label class="grid gap-1 text-sm">Sort by
        <select v-model="store.sort" class="rounded border px-3 py-2" @change="applyFilters">
          <option value="dueDate">Due date</option><option value="quantity">Quantity</option></select></label>
      <label class="grid gap-1 text-sm">Direction
        <select v-model="store.order" class="rounded border px-3 py-2" @change="applyFilters">
          <option value="asc">Ascending</option><option value="desc">Descending</option></select></label>
    </section>
    <p v-if="store.error" role="alert" class="mt-4 rounded bg-red-50 p-3 text-red-700">{{ store.error }}</p>
    <p v-if="store.loading" aria-live="polite" class="mt-4">Loading orders...</p>
    <div v-else class="mt-4 overflow-x-auto rounded-xl border bg-white shadow-sm">
      <table class="w-full min-w-[640px] text-left text-sm">
        <thead class="bg-slate-50"><tr>
          <th class="p-3">Order ID</th><th class="p-3">Product Name</th><th class="p-3">Quantity</th>
          <th class="p-3">Status</th><th class="p-3">Due Date</th><th class="p-3">Actions</th></tr></thead>
        <tbody>
          <tr v-for="o in store.items" :key="o.id" class="border-t">
            <td class="p-3 font-mono text-xs">{{ o.id.slice(0, 8) }}</td><td class="p-3">{{ o.productName }}</td>
            <td class="p-3">{{ o.quantity }}</td>
            <td class="p-3"><span class="rounded-full bg-slate-100 px-2 py-1">{{ o.status }}</span></td>
            <td class="p-3">{{ o.dueDate }}</td>
            <td class="flex flex-wrap gap-2 p-3">
              <button v-if="o.status !== 'Completed'" class="rounded border px-2 py-1 hover:bg-slate-50"
                :aria-label="`Advance status of ${o.productName}`" @click="store.updateStatus(o.id, nextStatus(o.status))">Advance status</button>
              <button class="rounded border px-2 py-1 hover:bg-slate-50" @click="editing = o">Edit</button>
              <button class="rounded border px-2 py-1 text-red-600 hover:bg-red-50" @click="remove(o)">Delete</button>
            </td></tr>
          <tr v-if="!store.items.length"><td colspan="6" class="p-6 text-center text-slate-500">No production orders found.</td></tr>
        </tbody></table>
    </div>
    <nav class="mt-4 flex items-center gap-3" aria-label="Pagination">
      <button class="rounded border px-3 py-1 disabled:opacity-40" :disabled="store.page <= 1" @click="store.page--; store.fetch()">Previous</button>
      <span aria-live="polite">Page {{ store.page }} of {{ pages() }} ({{ store.total }} orders)</span>
      <button class="rounded border px-3 py-1 disabled:opacity-40" :disabled="store.page >= pages()" @click="store.page++; store.fetch()">Next</button>
    </nav>
  </main>
</template>
