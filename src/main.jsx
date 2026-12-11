import React from 'react';
import { createRoot } from 'react-dom/client';
import App from './App.jsx';

{
  const el = document.getElementById('root');
  const boot = document.getElementById('boot');
  if (boot) boot.remove();
  createRoot(el).render(<App />);
}
