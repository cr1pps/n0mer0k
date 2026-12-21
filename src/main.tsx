import { createRoot } from 'react-dom/client';
import App from './App';
import './styles/global.css';
import './styles/motor4f.css';
import './styles/premium.css';
import './styles/home-refresh.css';
import './styles/interface-refresh.css';
import './styles/design-system.css';
import { applyTelegramTheme, getTelegram } from './lib/telegram';

const tg = getTelegram();
if (tg) {
  tg.ready();

  // Keep downward scrolling inside the game instead of minimizing the Mini App.
  if (tg.isVersionAtLeast?.('7.7')) tg.disableVerticalSwipes?.();

  // Use native Telegram fullscreen where supported; keep the expanded
  // viewport as a fallback for older Telegram clients.
  if (tg.requestFullscreen && tg.isVersionAtLeast?.('8.0')) {
    tg.onEvent('fullscreenFailed', () => tg.expand());
    tg.requestFullscreen();
  } else {
    tg.expand();
  }
}

applyTelegramTheme();
tg?.onEvent?.('themeChanged', applyTelegramTheme);
tg?.onEvent?.('viewportChanged', applyTelegramTheme);

const rootElement = document.getElementById('root');
if (!rootElement) throw new Error('Не найден корневой элемент #root');

createRoot(rootElement).render(<App />);
