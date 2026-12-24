export type FontCategory =
  | 'installed'
  | 'sans'
  | 'display'
  | 'serif'
  | 'script'
  | 'retro'
  | 'mono';

export interface FontEntry {
  family: string;       // CSS family string, e.g. '"Bebas Neue", sans-serif'
  name: string;         // Display name, e.g. 'Bebas Neue'
  category: FontCategory;
  googleFont?: string;  // Google Fonts query name if web font
  isLocal?: boolean;    // True if detected/scanned on the user's PC
}

/**
 * Curated high-craft web fonts loaded lazily on demand (zero startup overhead!).
 */
export const WEB_FONTS: FontEntry[] = [
  // Sans & Modern
  { name: 'Plus Jakarta Sans', family: '"Plus Jakarta Sans", sans-serif', category: 'sans', googleFont: 'Plus+Jakarta+Sans:ital,wght@0,400;0,700;1,400;1,700' },
  { name: 'Inter', family: '"Inter", sans-serif', category: 'sans', googleFont: 'Inter:ital,wght@0,400;0,700;1,400;1,700' },
  { name: 'Montserrat', family: '"Montserrat", sans-serif', category: 'sans', googleFont: 'Montserrat:ital,wght@0,400;0,700;0,900;1,700' },
  { name: 'Poppins', family: '"Poppins", sans-serif', category: 'sans', googleFont: 'Poppins:ital,wght@0,400;0,700;1,700' },
  { name: 'Outfit', family: '"Outfit", sans-serif', category: 'sans', googleFont: 'Outfit:wght@400;700;900' },
  { name: 'Space Grotesk', family: '"Space Grotesk", sans-serif', category: 'sans', googleFont: 'Space+Grotesk:wght@400;700' },
  { name: 'DM Sans', family: '"DM Sans", sans-serif', category: 'sans', googleFont: 'DM+Sans:ital,wght@0,400;0,700;1,700' },
  { name: 'Rubik', family: '"Rubik", sans-serif', category: 'sans', googleFont: 'Rubik:ital,wght@0,400;0,700;1,700' },
  { name: 'Raleway', family: '"Raleway", sans-serif', category: 'sans', googleFont: 'Raleway:ital,wght@0,400;0,700;1,700' },
  { name: 'Nunito', family: '"Nunito", sans-serif', category: 'sans', googleFont: 'Nunito:ital,wght@0,400;0,700;1,700' },
  { name: 'Quicksand', family: '"Quicksand", sans-serif', category: 'sans', googleFont: 'Quicksand:wght@400;700' },
  { name: 'Fredoka', family: '"Fredoka", sans-serif', category: 'sans', googleFont: 'Fredoka:wght@400;700' },
  { name: 'Barlow Condensed', family: '"Barlow Condensed", sans-serif', category: 'sans', googleFont: 'Barlow+Condensed:wght@400;700' },

  // Display, Poster & Impactful
  { name: 'Bebas Neue', family: '"Bebas Neue", sans-serif', category: 'display', googleFont: 'Bebas+Neue' },
  { name: 'Anton', family: '"Anton", sans-serif', category: 'display', googleFont: 'Anton' },
  { name: 'Oswald', family: '"Oswald", sans-serif', category: 'display', googleFont: 'Oswald:wght@400;700' },
  { name: 'Archivo Black', family: '"Archivo Black", sans-serif', category: 'display', googleFont: 'Archivo+Black' },
  { name: 'Syne', family: '"Syne", sans-serif', category: 'display', googleFont: 'Syne:wght@400;700;800' },
  { name: 'Bangers', family: '"Bangers", cursive', category: 'display', googleFont: 'Bangers' },
  { name: 'Bungee', family: '"Bungee", sans-serif', category: 'display', googleFont: 'Bungee' },
  { name: 'Black Ops One', family: '"Black Ops One", sans-serif', category: 'display', googleFont: 'Black+Ops+One' },
  { name: 'Righteous', family: '"Righteous", sans-serif', category: 'display', googleFont: 'Righteous' },
  { name: 'Abril Fatface', family: '"Abril Fatface", serif', category: 'display', googleFont: 'Abril+Fatface' },
  { name: 'Ultra', family: '"Ultra", serif', category: 'display', googleFont: 'Ultra' },
  { name: 'Teko', family: '"Teko", sans-serif', category: 'display', googleFont: 'Teko:wght@400;700' },
  { name: 'Creepster', family: '"Creepster", cursive', category: 'display', googleFont: 'Creepster' },
  { name: 'Lilita One', family: '"Lilita One", sans-serif', category: 'display', googleFont: 'Lilita+One' },
  { name: 'Alfa Slab One', family: '"Alfa Slab One", serif', category: 'display', googleFont: 'Alfa+Slab+One' },
  { name: 'Titan One', family: '"Titan One", sans-serif', category: 'display', googleFont: 'Titan+One' },

  // Serif & Editorial
  { name: 'Playfair Display', family: '"Playfair Display", serif', category: 'serif', googleFont: 'Playfair+Display:ital,wght@0,400;0,700;1,400;1,700' },
  { name: 'Cinzel', family: '"Cinzel", serif', category: 'serif', googleFont: 'Cinzel:wght@400;700' },
  { name: 'Merriweather', family: '"Merriweather", serif', category: 'serif', googleFont: 'Merriweather:ital,wght@0,400;0,700;1,400' },
  { name: 'Lora', family: '"Lora", serif', category: 'serif', googleFont: 'Lora:ital,wght@0,400;0,700;1,400' },
  { name: 'Roboto Slab', family: '"Roboto Slab", serif', category: 'serif', googleFont: 'Roboto+Slab:wght@400;700' },
  { name: 'Bitter', family: '"Bitter", serif', category: 'serif', googleFont: 'Bitter:wght@400;700' },
  { name: 'PT Serif', family: '"PT Serif", serif', category: 'serif', googleFont: 'PT+Serif:ital,wght@0,400;0,700;1,400' },
  { name: 'DM Serif Display', family: '"DM Serif Display", serif', category: 'serif', googleFont: 'DM+Serif+Display:ital@0;1' },

  // Script, Brush & Handwriting
  { name: 'Pacifico', family: '"Pacifico", cursive', category: 'script', googleFont: 'Pacifico' },
  { name: 'Lobster', family: '"Lobster", cursive', category: 'script', googleFont: 'Lobster' },
  { name: 'Dancing Script', family: '"Dancing Script", cursive', category: 'script', googleFont: 'Dancing+Script:wght@400;700' },
  { name: 'Permanent Marker', family: '"Permanent Marker", cursive', category: 'script', googleFont: 'Permanent+Marker' },
  { name: 'Caveat', family: '"Caveat", cursive', category: 'script', googleFont: 'Caveat:wght@400;700' },
  { name: 'Satisfy', family: '"Satisfy", cursive', category: 'script', googleFont: 'Satisfy' },
  { name: 'Great Vibes', family: '"Great Vibes", cursive', category: 'script', googleFont: 'Great+Vibes' },
  { name: 'Comic Neue', family: '"Comic Neue", cursive', category: 'script', googleFont: 'Comic+Neue:ital,wght@0,400;0,700;1,700' },
  { name: 'Shadows Into Light', family: '"Shadows Into Light", cursive', category: 'script', googleFont: 'Shadows+Into+Light' },
  { name: 'Kalam', family: '"Kalam", cursive', category: 'script', googleFont: 'Kalam:wght@400;700' },

  // Retro, Pixel & Sci-Fi
  { name: 'Orbitron', family: '"Orbitron", sans-serif', category: 'retro', googleFont: 'Orbitron:wght@400;700;900' },
  { name: 'Press Start 2P', family: '"Press Start 2P", monospace', category: 'retro', googleFont: 'Press+Start+2P' },
  { name: 'Silkscreen', family: '"Silkscreen", monospace', category: 'retro', googleFont: 'Silkscreen:wght@400;700' },
  { name: 'Audiowide', family: '"Audiowide", sans-serif', category: 'retro', googleFont: 'Audiowide' },
  { name: 'Chakra Petch', family: '"Chakra Petch", sans-serif', category: 'retro', googleFont: 'Chakra+Petch:wght@400;700' },
  { name: 'VT323', family: '"VT323", monospace', category: 'retro', googleFont: 'VT323' },
  { name: 'Russo One', family: '"Russo One", sans-serif', category: 'retro', googleFont: 'Russo+One' },

  // Monospace
  { name: 'JetBrains Mono', family: '"JetBrains Mono", monospace', category: 'mono', googleFont: 'JetBrains+Mono:wght@400;700' },
  { name: 'Fira Code', family: '"Fira Code", monospace', category: 'mono', googleFont: 'Fira+Code:wght@400;700' },
  { name: 'Space Mono', family: '"Space Mono", monospace', category: 'mono', googleFont: 'Space+Mono:ital,wght@0,400;0,700;1,700' },
  { name: 'IBM Plex Mono', family: '"IBM Plex Mono", monospace', category: 'mono', googleFont: 'IBM+Plex+Mono:wght@400;700' },
];

/**
 * Broad cross-platform catalog of system fonts to auto-probe (Windows, Linux/Fedora/Ubuntu, macOS).
 * Only fonts actually installed on the user's PC are returned!
 */
const SYSTEM_FONT_PROBES: string[] = [
  // Windows
  'Segoe UI', 'Segoe UI Black', 'Segoe Script', 'Segoe Print',
  'Arial', 'Arial Black', 'Arial Narrow', 'Impact', 'Comic Sans MS',
  'Trebuchet MS', 'Verdana', 'Tahoma', 'Calibri', 'Cambria', 'Candara',
  'Consolas', 'Cascadia Code', 'Cascadia Mono', 'Bahnschrift',
  'Georgia', 'Times New Roman', 'Palatino Linotype', 'Garamond',
  'Book Antiqua', 'Bookman Old Style', 'Century Gothic', 'Franklin Gothic Medium',
  'Copperplate Gothic Bold', 'Brush Script MT', 'Papyrus', 'Rockwell',
  'Lucida Console', 'Lucida Sans Unicode', 'Courier New', 'Gabriola', 'Ink Free',
  // macOS
  'SF Pro Display', 'SF Pro Text', 'SF Mono', 'Helvetica Neue', 'Helvetica',
  'Avenir', 'Avenir Next', 'Futura', 'Gill Sans', 'Optima', 'Baskerville',
  'Didot', 'American Typewriter', 'Chalkboard SE', 'Chalkduster', 'Marker Felt',
  'Menlo', 'Monaco', 'Geneva', 'Copperplate', 'Snell Roundhand', 'Zapfino',
  // Linux (Fedora, Ubuntu, Arch, Debian, GNOME/KDE)
  'Cantarell', 'Adwaita Sans', 'Adwaita Mono', 'Ubuntu', 'Ubuntu Mono',
  'Noto Sans', 'Noto Serif', 'Noto Sans Mono', 'Noto Sans Display',
  'DejaVu Sans', 'DejaVu Serif', 'DejaVu Sans Mono',
  'Liberation Sans', 'Liberation Serif', 'Liberation Mono',
  'Fira Sans', 'Fira Mono', 'Source Sans 3', 'Source Sans Pro', 'Source Serif 4', 'Source Code Pro',
  'Hack', 'Inconsolata', 'Roboto', 'Open Sans', 'Lato', 'IBM Plex Sans',
  'FreeSans', 'FreeSerif', 'FreeMono', 'Carlito', 'Caladea',
  'Nimbus Sans', 'Nimbus Roman', 'Nimbus Mono PS', 'URW Gothic', 'URW Bookman',
  'C059', 'P052', 'Z003', 'D050000L', 'Comfortaa', 'Overpass', 'Red Hat Display', 'Red Hat Text',
];

let cachedInstalledFonts: FontEntry[] | null = null;
let scannedApiFonts: FontEntry[] | null = null;
const loadedGoogleLinks = new Set<string>();

/**
 * Formats any font name safely as a CSS font-family string.
 */
export function formatFontFamily(name: string, fallback = 'sans-serif'): string {
  const clean = name.trim().replace(/^["']|["']$/g, '');
  if (!clean) return 'system-ui, sans-serif';
  if (clean.includes(',')) return clean;
  return `"${clean}", ${fallback}`;
}

export function getFontDisplayName(family: string): string {
  return family.split(',')[0].replace(/["']/g, '').trim() || 'System UI';
}

/**
 * Fast Canvas width-probing to detect installed fonts on the user's PC with zero permission prompts.
 */
export function detectInstalledSystemFonts(): FontEntry[] {
  if (cachedInstalledFonts) return cachedInstalledFonts;

  const canvas = document.createElement('canvas');
  const ctx = canvas.getContext('2d');
  if (!ctx) return [];

  const testStr = 'mmmmmmmmmmlli10OQWM@#%&';
  const size = '48px';
  const baselines = ['monospace', 'sans-serif', 'serif'] as const;
  const baseWidths: Record<string, number> = {};
  for (const b of baselines) {
    ctx.font = `${size} ${b}`;
    baseWidths[b] = ctx.measureText(testStr).width;
  }

  const detected: FontEntry[] = [];
  const seen = new Set<string>();

  for (const name of SYSTEM_FONT_PROBES) {
    const key = name.toLowerCase();
    if (seen.has(key)) continue;
    let found = false;
    for (const b of baselines) {
      ctx.font = `${size} "${name}", ${b}`;
      const w = ctx.measureText(testStr).width;
      if (Math.abs(w - baseWidths[b]) > 0.15) {
        found = true;
        break;
      }
    }
    if (found) {
      seen.add(key);
      detected.push({
        name,
        family: formatFontFamily(name),
        category: 'installed',
        isLocal: true,
      });
    }
  }

  detected.sort((a, b) => a.name.localeCompare(b.name));
  cachedInstalledFonts = detected;
  return detected;
}

export function supportsLocalFontAccessApi(): boolean {
  return typeof window !== 'undefined' && typeof (window as Window & { queryLocalFonts?: unknown }).queryLocalFonts === 'function';
}

/**
 * Uses the browser's Local Font Access API (`window.queryLocalFonts`) to enumerate
 * EVERY font family installed on the user's PC (Chrome / Edge / Brave / Chromium).
 */
export async function scanAllLocalPcFonts(): Promise<{ fonts: FontEntry[]; totalFound: number }> {
  if (scannedApiFonts) {
    return { fonts: scannedApiFonts, totalFound: scannedApiFonts.length };
  }
  const win = window as Window & {
    queryLocalFonts?: () => Promise<Array<{ family: string }>>;
  };
  if (!win.queryLocalFonts) {
    const probed = detectInstalledSystemFonts();
    return { fonts: probed, totalFound: probed.length };
  }

  const raw = await win.queryLocalFonts();
  const familyMap = new Map<string, FontEntry>();

  for (const item of raw) {
    const name = item.family?.trim();
    if (!name) continue;
    const key = name.toLowerCase();
    if (!familyMap.has(key)) {
      familyMap.set(key, {
        name,
        family: formatFontFamily(name),
        category: 'installed',
        isLocal: true,
      });
    }
  }

  const sorted = Array.from(familyMap.values()).sort((a, b) => a.name.localeCompare(b.name));
  scannedApiFonts = sorted;
  return { fonts: sorted, totalFound: sorted.length };
}

export function getAllAvailableFonts(extraLocalFonts?: FontEntry[]): FontEntry[] {
  const localList = extraLocalFonts && extraLocalFonts.length > 0
    ? extraLocalFonts
    : scannedApiFonts || detectInstalledSystemFonts();

  const seen = new Set<string>();
  const out: FontEntry[] = [];

  // Put installed PC fonts + curated web fonts together (deduplicating by display name)
  for (const f of localList) {
    const k = f.name.toLowerCase();
    if (!seen.has(k)) {
      seen.add(k);
      out.push(f);
    }
  }
  for (const f of WEB_FONTS) {
    const k = f.name.toLowerCase();
    if (!seen.has(k)) {
      seen.add(k);
      out.push(f);
    }
  }
  return out;
}

/**
 * Loads a Google Font lazily on demand when selected or hovered, then resolves once painted.
 */
export async function ensureFontLoaded(familyOrEntry: string | FontEntry): Promise<void> {
  const name = typeof familyOrEntry === 'string' ? getFontDisplayName(familyOrEntry) : familyOrEntry.name;
  const entry = typeof familyOrEntry === 'string'
    ? WEB_FONTS.find((f) => f.name.toLowerCase() === name.toLowerCase())
    : familyOrEntry;

  if (entry?.googleFont && !loadedGoogleLinks.has(entry.googleFont)) {
    loadedGoogleLinks.add(entry.googleFont);
    const link = document.createElement('link');
    link.rel = 'stylesheet';
    link.href = `https://fonts.googleapis.com/css2?family=${entry.googleFont}&display=swap`;
    document.head.appendChild(link);
  }

  try {
    if (document.fonts && document.fonts.load) {
      await Promise.race([
        document.fonts.load(`700 24px "${name}"`),
        new Promise((r) => setTimeout(r, 900)),
      ]);
    }
  } catch {
    // ignore load failures (fallback font still renders cleanly)
  }
}
