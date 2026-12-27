import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import { AiConnect } from '@tensorpass/aiconnect'
import { AiChatPopup, AiConnectProvider } from '@tensorpass/aiconnect-react'
import '@tensorpass/aiconnect-react/styles.css'
import './index.css'
import App from './App.jsx'

const siteKey = import.meta.env.VITE_TENSORPASS_SITE_KEY
const client = new AiConnect(siteKey ? { siteKey } : undefined)

createRoot(document.getElementById('root')).render(
  <StrictMode>
    <AiConnectProvider client={client} locale="en">
      <>
        <App />
        <AiChatPopup system="You are a helpful networking tutor for Netwise, an interactive computer networking learning app. Explain concepts clearly and supportively." />
      </>
    </AiConnectProvider>
  </StrictMode>,
)
