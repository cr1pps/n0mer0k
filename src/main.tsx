import { createRoot } from 'react-dom/client';
import App from './App';
import './styles/tap.css';
import './styles/global.css';
import './styles/motor4f.css';
import { applyTelegramTheme, getTelegram } from './lib/telegram';

const tg = getTelegram();
if (tg) {
  tg.ready();
  tg.expand();
}
applyTelegramTheme();
tg?.onEvent?.('themeChanged', applyTelegramTheme);

const rootElement = document.getElementById('root');
if (!rootElement) throw new Error('Не найден корневой элемент #root');

createRoot(rootElement).render(<App />);