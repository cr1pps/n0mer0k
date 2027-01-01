import './styles/black.css';
import './styles/luxury.css';
import { createRoot } from 'react-dom/client';
import App from './App';
import './styles/global.css';
import './styles/motor4f.css';
import './styles/premium.css';
import './styles/home-refresh.css';
import './styles/interface-refresh.css';
import './styles/design-system.css';
import './styles/viewport.css';
import { applyTelegramTheme, getTelegram } from './lib/telegram';

const tg = getTelegram();
if (tg) {
  tg.ready();

  // Keep downward scrolling inside the game instead of minimizing the Mini App.
  if (tg.isVersionAtLeast?.('7.7')) tg.disableVerticalSwipes?.();

  // Expanded mode keeps Telegram controls outside the game by default.
  if (!tg.isFullscreen) tg.expand();
}

applyTelegramTheme();
for (const event of ['themeChanged','viewportChanged','fullscreenChanged','safeAreaChanged','contentSafeAreaChanged']) {
  tg?.onEvent?.(event, applyTelegramTheme);
}
window.addEventListener('resize', applyTelegramTheme);

const rootElement = document.getElementById('root');
if (!rootElement) throw new Error('Не найден корневой элемент #root');

createRoot(rootElement).render(<App />);
