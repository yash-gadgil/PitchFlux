import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import './index.css'
import App from './App.tsx'
import { ThemeProvider } from './provider/ThemeProvider.tsx'
import ReactQueryProvider from './provider/ReactQueryProvider.tsx'

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <ReactQueryProvider>
      <ThemeProvider>
        <App />
      </ThemeProvider>
    </ReactQueryProvider>
  </StrictMode>,
)
