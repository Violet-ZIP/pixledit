export type AccentThemeId = 'blue' | 'violet' | 'emerald' | 'rose' | 'amber' | 'cyan';

export interface AccentThemeMeta {
  id: AccentThemeId;
  name: string;
  primary: string;
  container: string;
  surface: string;
}

export const ACCENT_THEMES: AccentThemeMeta[] = [
  { id: 'blue', name: 'Ocean Blue', primary: '#9cc2ff', container: '#1e4f8a', surface: '#0e1015' },
  { id: 'violet', name: 'Material Violet', primary: '#d8c5ff', container: '#563a99', surface: '#110f16' },
  { id: 'emerald', name: 'Emerald Mint', primary: '#7ee39b', container: '#196134', surface: '#0d120f' },
  { id: 'rose', name: 'Rose Coral', primary: '#ffbfd2', container: '#872e52', surface: '#150f12' },
  { id: 'amber', name: 'Amber Gold', primary: '#ffca5c', container: '#704f09', surface: '#13110c' },
  { id: 'cyan', name: 'Teal Cyan', primary: '#63e3f5', container: '#0d6270', surface: '#0c1214' },
];

export type LayoutMode = 'auto' | 'desktop' | 'mobile';

export interface AppSettings {
  // Material Design 3 Dark Dynamic Color Theme
  accentTheme: AccentThemeId;

  // UI Scaling & Responsive View
  uiScale: number;          // 0.8 to 1.35 (80% - 135%)
  layoutMode: LayoutMode;   // 'auto' detects phones/tablets, or force mobile/desktop

  // Visuals & Performance (fast on every PC by default)
  enableShadows: boolean;
  enableSmoothTransitions: boolean;
  maxHistoryStates: number;
  animatedMarchingAnts: boolean;
  fastFilterPreview: boolean;

  // Workspace & Interface
  checkerSize: 'small' | 'medium' | 'large';
  showRulersDefault: boolean;
  showToolTips: boolean;

  // Defaults
  defaultDocWidth: number;
  defaultDocHeight: number;
  defaultBrushSmoothing: number;
}

export const DEFAULT_APP_SETTINGS: AppSettings = {
  accentTheme: 'blue',
  uiScale: 1.0,
  layoutMode: 'auto',
  enableShadows: true,
  enableSmoothTransitions: true,
  maxHistoryStates: 16,
  animatedMarchingAnts: false,
  fastFilterPreview: true,
  checkerSize: 'medium',
  showRulersDefault: false,
  showToolTips: true,
  defaultDocWidth: 1280,
  defaultDocHeight: 720,
  defaultBrushSmoothing: 12,
};

const STORAGE_KEY = 'pixledit_m3_settings_v7';
const USED_BEFORE_COOKIE = 'used_before';

export function hasUsedBeforeCookie(): boolean {
  try {
    return document.cookie
      .split(';')
      .some((part) => part.trim().startsWith(`${USED_BEFORE_COOKIE}=`));
  } catch {
    return false;
  }
}

export function setUsedBeforeCookie(): void {
  try {
    document.cookie = `${USED_BEFORE_COOKIE}=1; max-age=31536000; path=/; SameSite=Lax`;
  } catch {
    // ignore cookie errors
  }
}

export function loadAppSettings(): AppSettings {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return { ...DEFAULT_APP_SETTINGS };
    const parsed = JSON.parse(raw) as Partial<AppSettings>;
    const validAccent = ACCENT_THEMES.some((t) => t.id === parsed.accentTheme)
      ? (parsed.accentTheme as AccentThemeId)
      : DEFAULT_APP_SETTINGS.accentTheme;
    const rawScale = typeof parsed.uiScale === 'number' ? parsed.uiScale : DEFAULT_APP_SETTINGS.uiScale;
    const uiScale = Math.min(1.35, Math.max(0.8, Math.round(rawScale * 100) / 100));
    const layoutMode: LayoutMode =
      parsed.layoutMode === 'desktop' || parsed.layoutMode === 'mobile' ? parsed.layoutMode : 'auto';
    return { ...DEFAULT_APP_SETTINGS, ...parsed, accentTheme: validAccent, uiScale, layoutMode };
  } catch {
    return { ...DEFAULT_APP_SETTINGS };
  }
}

export function saveAppSettings(settings: AppSettings): void {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(settings));
  } catch {
    // ignore quota errors
  }
}
