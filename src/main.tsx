import React from 'react'
import ReactDOM from 'react-dom/client'
import { BrowserRouter } from 'react-router-dom'
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import App from './App'
import { language, t } from './i18n'
import { account, followPerson } from './lib/account'
import { applyTheme } from './lib/theme'
import './index.css'

if (account) followPerson(account)
applyTheme()
matchMedia('(prefers-color-scheme: light)').addEventListener('change', applyTheme)
document.documentElement.lang = language
document.title = t.title
document.querySelector('meta[name="description"]')?.setAttribute('content', t.description)

const queryClient = new QueryClient({
  defaultOptions: {
    queries: {
      retry: 1,
      refetchOnWindowFocus: false,
    },
  },
})

ReactDOM.createRoot(document.getElementById('root')!).render(
  <React.StrictMode>
    <QueryClientProvider client={queryClient}>
      <BrowserRouter basename={import.meta.env.BASE_URL}>
        <App />
      </BrowserRouter>
    </QueryClientProvider>
  </React.StrictMode>,
) 