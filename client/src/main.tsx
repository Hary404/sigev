import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import { BrowserRouter } from 'react-router';
import './index.css';
import App from './App';
import { AuthProvider } from './context/AuthProvider';
import { TooltipProvider } from '@/components/ui/tooltip';
import { aplicarTema, temaInicial } from '@/lib/tema';
import { Avisos } from '@/components/Avisos';
import { Celebracion } from '@/components/Celebracion';
import { DialogoConfirmacion } from '@/components/DialogoConfirmacion';

aplicarTema(temaInicial());

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <BrowserRouter>
      <AuthProvider>
        <TooltipProvider delayDuration={0}>
          <App />
          <Avisos />
          <DialogoConfirmacion />
          <Celebracion />
        </TooltipProvider>
      </AuthProvider>
    </BrowserRouter>
  </StrictMode>,
);