import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import { AiConnect } from '@tensorpass/aiconnect'
import { AiChatPopup, AiConnectProvider } from '@tensorpass/aiconnect-react'
import '@tensorpass/aiconnect-react/styles.css'
import './index.css'
import App from './App.jsx'

const client = new AiConnect()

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
