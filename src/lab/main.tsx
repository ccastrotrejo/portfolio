import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import { AsciiLab } from './AsciiLab.tsx'
import './lab.css'

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <AsciiLab />
  </StrictMode>,
)
