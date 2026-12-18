import React from 'react';
import { createRoot } from 'react-dom/client';
import App from './App';
import './styles/tap.css';
import './styles/global.css';
import { applyTelegramTheme, getTelegram } from './lib/telegram';

const tg = getTelegram();
if (tg) {
  tg.ready();
  tg.expand();
}
applyTelegramTheme();
tg?.onEvent?.('themeChanged', applyTelegramTheme);

createRoot(document.getElementById('root')!).render(
  <React.StrictMode>
    <App />
  </React.StrictMode>,
);