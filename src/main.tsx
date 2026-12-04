import React from 'react'
import ReactDOM from 'react-dom/client'
import App from './App'
import './index.css'
import { applySettings } from './lib/view'
import { settingsStore } from './lib/storage'

// Apply saved theme / view mode before first paint to avoid a flash.
applySettings(settingsStore.get())

ReactDOM.createRoot(document.getElementById('root')!).render(
  <React.StrictMode>
    <App />
  </React.StrictMode>,
)
