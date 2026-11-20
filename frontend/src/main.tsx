import React from 'react'
import ReactDOM from 'react-dom/client'
import App from './App.tsx'
import './styles/theme.css'
// Imported last, after App has pulled in redesign.css, so the editorial type
// and border overrides take effect without !important.
import './styles/editorial.css'
import './styles/editorial-chrome.css'

ReactDOM.createRoot(document.getElementById('root')!).render(
  <React.StrictMode>
    <App />
  </React.StrictMode>,
)
