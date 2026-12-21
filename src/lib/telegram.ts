export interface TelegramWebApp {
  initData: string;
  version: string;
  platform: string;
  colorScheme: 'light' | 'dark';
  themeParams: Record<string, string>;
  isFullscreen?: boolean;
  safeAreaInset?: Record<'top'|'bottom'|'left'|'right',number>;
  contentSafeAreaInset?: TelegramWebApp['safeAreaInset'];
  isExpanded: boolean;
  viewportHeight: number;
  ready(): void;
  expand(): void;
  disableVerticalSwipes?(): void;
  requestFullscreen?(): void;
  isVersionAtLeast?(version: string): boolean;
  close(): void;
  openInvoice(url: string, callback?: (status: 'paid' | 'cancelled' | 'failed' | 'pending') => void): void;
  onEvent(event: string, handler: () => void): void;
  offEvent?(event: string, handler: () => void): void;
  HapticFeedback?: {
    impactOccurred(style: 'light' | 'medium' | 'heavy' | 'rigid' | 'soft'): void;
    notificationOccurred(type: 'error' | 'success' | 'warning'): void;
    selectionChanged(): void;
  };
  MainButton: {
    text: string;
    isVisible: boolean;
    isActive: boolean;
    show(): void;
    hide(): void;
    setText(text: string): void;
    onClick(cb: () => void): void;
    offClick(cb: () => void): void;
    enable(): void;
    disable(): void;
    showProgress(leaveActive?: boolean): void;
    hideProgress(): void;
  };
  BackButton: {
    isVisible: boolean;
    show(): void;
    hide(): void;
    onClick(cb: () => void): void;
    offClick(cb: () => void): void;
  };
}

export function getTelegram(): TelegramWebApp | null {
  if (typeof window === 'undefined') return null;
  const w = window as unknown as { Telegram?: { WebApp?: TelegramWebApp } };
  return w.Telegram?.WebApp ?? null;
}

export function isTelegramEnv(): boolean {
  const tg = getTelegram();
  return Boolean(tg && tg.platform && tg.platform !== 'unknown');
}

// The game has one visual theme; Telegram only supplies viewport metrics.
export function applyTelegramTheme(): void {
  const tg = getTelegram();
  const root = document.documentElement;
  root.dataset.theme = 'dark';
  for (const edge of ['top','bottom','left','right'] as const) {
    const device = tg?.safeAreaInset?.[edge] || 0;
    const controls = tg?.contentSafeAreaInset?.[edge] || 0;
    const fullscreen = edge === 'top' && tg?.isFullscreen;
    const fallback = fullscreen && !device && tg.platform === 'ios' && window.innerHeight > window.innerWidth ? 59 : 0;
    const bar = fullscreen ? Math.max(controls, 54) : controls;
    root.style.setProperty('--game-' + edge,
      `calc(max(env(safe-area-inset-${edge}, 0px), ${Math.max(device,fallback)}px) + ${bar}px)`);
  }
  if (tg?.viewportHeight) {
    root.style.setProperty('--tg-viewport-height', `${tg.viewportHeight}px`);
  }
}

export function hapticImpact(style: 'light' | 'medium' | 'heavy' = 'light'): void {
  getTelegram()?.HapticFeedback?.impactOccurred(style);
}

export function hapticNotify(type: 'success' | 'error' | 'warning' = 'success'): void {
  getTelegram()?.HapticFeedback?.notificationOccurred(type);
}

export function hapticSelect(): void {
  getTelegram()?.HapticFeedback?.selectionChanged();
}
