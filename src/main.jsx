import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import './index.css'
import App from './App.jsx'

// Mencari <div id="root"> di index.html lalu menampilkan komponen utama App
createRoot(document.getElementById('root')).render(
  <StrictMode>
    <App />
  </StrictMode>
)
