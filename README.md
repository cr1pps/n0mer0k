# Car Plate Generator — Telegram Mini App

Генератор гражданских автомобильных номеров РФ с выбором регионов, режимами
(random / sequential / mask), экспортом и историей. Работает как Telegram WebApp
и как обычная веб-страница.

## Стек
- React 18 + TypeScript + Vite
- Telegram WebApp SDK (`telegram-web-app.js`)
- Только CSS-переменные (тема Telegram через `themeParams`)
- Frontend-only, без backend

## Запуск (dev)
```bash
npm install
npm run dev
# открой http://localhost:5173 — работает даже вне Telegram