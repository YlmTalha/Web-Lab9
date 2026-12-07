import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import { AuthProvider } from './AuthContext.jsx';
import App from './App.jsx';
import './index.css';

createRoot(document.getElementById('root')).render(
  <StrictMode>
    {/* The session is available to every component (oturum her component'e açık) */}
    <AuthProvider>
      <App />
    </AuthProvider>
  </StrictMode>
);
