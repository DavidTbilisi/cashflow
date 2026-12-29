import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import './index.css'
import App from './App'
import { startPwa } from './pwa'
import { startTheme } from './theme'

startTheme()
// The dev server has no offline copy to serve.
if (import.meta.env.PROD) startPwa()

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <App />
  </StrictMode>,
)
