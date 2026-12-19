export interface TelegramWebApp {
  initData: string;
  version: string;
  platform: string;
  colorScheme: 'light' | 'dark';
  themeParams: Record<string, string>;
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

const THEME_KEY_MAP: Record<string, string> = {
  bg_color: '--tg-bg',
  secondary_bg_color: '--tg-secondary-bg',
  text_color: '--tg-text',
  hint_color: '--tg-hint',
  link_color: '--tg-link',
  button_color: '--tg-button',
  button_text_color: '--tg-button-text',
  section_bg_color: '--tg-section-bg',
  section_header_text_color: '--tg-section-header',
  accent_text_color: '--tg-accent',
  destructive_text_color: '--tg-destructive',
};

export function applyTelegramTheme(): void {
  const tg = getTelegram();
  const root = document.documentElement;
  if (!tg) {
    root.dataset.theme = 'light';
    return;
  }
  root.dataset.theme = tg.colorScheme === 'dark' ? 'dark' : 'light';
  for (const [tgKey, cssVar] of Object.entries(THEME_KEY_MAP)) {
    const val = tg.themeParams[tgKey];
    if (val) root.style.setProperty(cssVar, val);
  }
  if (tg.viewportHeight) {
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
