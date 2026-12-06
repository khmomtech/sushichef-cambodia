import React from 'react'
import ReactDOM from 'react-dom/client'
import App from './App.tsx'
import {LanguageProvider} from './lib/i18n.tsx'
import './styles/theme.css'
// Imported last, after App has pulled in redesign.css, so the editorial type
// and border overrides take effect without !important.
import './styles/editorial.css'
import './styles/editorial-chrome.css'
// Khmer needs a larger scale and looser leading than the Latin sizes above;
// loaded last so its html[lang='km'] rules win on equal specificity.
import './styles/khmer.css'

ReactDOM.createRoot(document.getElementById('root')!).render(
  <React.StrictMode>
    <LanguageProvider>
      <App />
    </LanguageProvider>
  </React.StrictMode>,
)
