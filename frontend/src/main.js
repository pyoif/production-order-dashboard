import { createApp } from 'vue'
import { createPinia } from 'pinia'
import DashboardView from './presentation/views/DashboardView.vue'
import './style.css'
createApp(DashboardView).use(createPinia()).mount('#app')
