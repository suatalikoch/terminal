/**
 * Liquid Glass optics (iOS 26 / macOS 26 style), computed per pixel.
 *
 * Model (same approach as the reference web reconstructions of Apple's material):
 *  - The glass is a slab whose rim is a convex bezel. Height across the bezel follows
 *    Apple's "convex squircle" profile:  h(x) = (1 - (1 - x)^4)^(1/4),  x ∈ [0, 1]
 *    where x = distance-from-edge / bezelWidth.
 *  - A view ray (straight down) hits the surface; the surface normal tilts by
 *    θ1 = atan(h'(x) · thickness / bezel). Snell's law: sin θ2 = sin θ1 / IOR.
 *    The ray deviates by (θ1 − θ2) and travels the glass depth, so the background
 *    pixel seen is offset by  tan(θ1 − θ2) · depth(x)  toward the inside of the shape.
 *  - The offset direction is the exact SDF gradient of the rounded rectangle (so
 *    corners refract radially, edges perpendicular), matching the CSS border-radius clip.
 *  - The 2D offset field is encoded in an RGBA PNG (R = x, G = y, 128 = no shift) and fed to
 *    an SVG <feDisplacementMap> applied with `backdrop-filter: url(#id)` (Chromium).
 *  - A specular rim map is computed from the same normals (light from top-left; Apple's
 *    rim also catches on the opposite corner).
 */

export type LiquidGlassVariant = 'bar' | 'pill' | 'modal' | 'popover' | 'dock' | 'lens' | 'tooltip';

export interface LiquidGlassOpticalParams {
  /** Bezel width in CSS px (the curved rim where light bends). */
  bezelWidth: number;
  /** Glass thickness in CSS px (controls slope + depth → refraction strength). */
  thickness: number;
  /** Index of refraction (glass ≈ 1.5). */
  ior: number;
  /** Frost blur in CSS px applied to the backdrop before refraction. */
  blurPx: number;
  /** Backdrop saturation multiplier (Apple vibrancy). */
  saturate: number;
  /** Specular rim strength [0..1.5]. */
  specular: number;
  /** Glass body tint in dark mode (rgba). */
  tintDark: string;
  /** Glass body tint in light mode (rgba). */
  tintLight: string;
  /** Rim refraction direction: 'inward' (default) or 'outward' (pinches inner content like iOS 26 switch). */
  refractDirection?: 'inward' | 'outward';
}

/**
 * "Clear" variants (bar/dock/lens/pill) stay highly transparent like Apple's navigation glass.
 * "Regular" variants (menus, modals, tooltips) get more frost so text on top stays legible.
 */
export const LIQUID_GLASS_PRESETS: Record<LiquidGlassVariant, LiquidGlassOpticalParams> = {
  bar: {
    bezelWidth: 20, thickness: 26, ior: 1.5, blurPx: 2, saturate: 1.7, specular: 1.0,
    tintDark: 'rgba(12, 13, 17, 0.22)', tintLight: 'rgba(255, 255, 255, 0.22)',
  },
  dock: {
    bezelWidth: 20, thickness: 26, ior: 1.5, blurPx: 2, saturate: 1.7, specular: 1.0,
    tintDark: 'rgba(12, 13, 17, 0.22)', tintLight: 'rgba(255, 255, 255, 0.22)',
  },
  lens: {
    bezelWidth: 18, thickness: 30, ior: 1.5, blurPx: 0, saturate: 1.8, specular: 1.1,
    tintDark: 'rgba(255, 255, 255, 0.04)', tintLight: 'rgba(255, 255, 255, 0.10)',
  },
  pill: {
    bezelWidth: 10, thickness: 14, ior: 1.5, blurPx: 0, saturate: 1.6, specular: 0.9,
    tintDark: 'rgba(255, 255, 255, 0.08)', tintLight: 'rgba(255, 255, 255, 0.70)',
  },
  modal: {
    bezelWidth: 24, thickness: 30, ior: 1.5, blurPx: 4, saturate: 1.75, specular: 1.0,
    tintDark: 'rgba(12, 13, 17, 0.30)', tintLight: 'rgba(255, 255, 255, 0.32)',
  },
  popover: {
    bezelWidth: 20, thickness: 26, ior: 1.5, blurPx: 3, saturate: 1.75, specular: 1.0,
    tintDark: 'rgba(12, 13, 17, 0.28)', tintLight: 'rgba(255, 255, 255, 0.30)',
  },
  tooltip: {
    bezelWidth: 20, thickness: 26, ior: 1.5, blurPx: 2.5, saturate: 1.75, specular: 1.0,
    tintDark: 'rgba(12, 13, 17, 0.26)', tintLight: 'rgba(255, 255, 255, 0.28)',
  },
};

export interface GlassMaps {
  width: number;
  height: number;
  /** feDisplacementMap scale (= 2 × max offset in px, because the map encodes ±0.5). */
  scale: number;
  displacementUrl: string;
  specularUrl: string;
}

const cache = new Map<string, GlassMaps>();

/** Apple convex-squircle bezel profile. */
const surface = (x: number) => Math.pow(1 - Math.pow(1 - x, 4), 0.25);

/** Precomputed 1D Snell offset (px) as a function of normalized distance from edge. */
function buildRefractionProfile(bezel: number, thickness: number, ior: number, samples = 128): Float32Array {
  const out = new Float32Array(samples + 1);
  const dx = 1e-3;
  for (let i = 0; i <= samples; i++) {
    const x = Math.min(1 - dx, Math.max(dx, i / samples));
    const slope = ((surface(x + dx) - surface(x - dx)) / (2 * dx)) * (thickness / bezel);
    const theta1 = Math.atan(slope); // angle between surface normal and the view ray
    const theta2 = Math.asin(Math.min(1, Math.sin(theta1) / ior));
    const depth = thickness * (0.35 + 0.65 * surface(x)); // slab + bezel height
    out[i] = Math.tan(theta1 - theta2) * depth;
  }
  out[samples] = 0; // flat interior → no shift
  return out;
}

/**
 * Rounded-rect SDF + exact outward gradient (matches CSS border-radius geometry).
 * Returns [distance, gx, gy]; distance < 0 inside.
 */
function roundedRect(px: number, py: number, hw: number, hh: number, r: number): [number, number, number] {
  const sx = px < 0 ? -1 : 1;
  const sy = py < 0 ? -1 : 1;
  const qx = Math.abs(px) - (hw - r);
  const qy = Math.abs(py) - (hh - r);
  if (qx > 0 && qy > 0) {
    const len = Math.hypot(qx, qy);
    return [len - r, (qx / len) * sx, (qy / len) * sy];
  }
  if (qx > qy) return [qx - r, sx, 0];
  return [qy - r, 0, sy];
}

export function generateGlassMaps(
  width: number,
  height: number,
  radius: number,
  p: LiquidGlassOpticalParams,
  isDark: boolean
): GlassMaps {
  const w = Math.max(4, Math.round(width));
  const h = Math.max(4, Math.round(height));
  const roundedR = Math.round(radius);
  const dirSign = p.refractDirection === 'outward' ? 1 : -1;
  const key = `${w}x${h}|${roundedR}|${p.bezelWidth}|${p.thickness}|${p.ior}|${p.specular}|${dirSign}|${isDark ? 1 : 0}`;
  const hit = cache.get(key);
  if (hit) return hit;

  const hw = w / 2;
  const hh = h / 2;
  const r = Math.max(0, Math.min(radius, hw, hh));
  const bezel = Math.max(1, Math.min(p.bezelWidth, Math.min(hw, hh) - 0.5));
  const SAMPLES = 128;
  const profile = buildRefractionProfile(bezel, p.thickness, p.ior, SAMPLES);

  let maxOffset = 0;
  for (let i = 0; i <= SAMPLES; i++) maxOffset = Math.max(maxOffset, Math.abs(profile[i]));
  maxOffset = Math.max(maxOffset, 0.001);

  const disp = new Uint8ClampedArray(w * h * 4);
  const spec = new Uint8ClampedArray(w * h * 4);

  // Light from top-left (screen space, y down). Apple's rim also lights the opposite corner.
  const lx = -0.6;
  const ly = -0.8;

  for (let y = 0; y < h; y++) {
    const py = y + 0.5 - hh;
    for (let x = 0; x < w; x++) {
      const px = x + 0.5 - hw;
      const i = (y * w + x) * 4;
      const [d, gx, gy] = roundedRect(px, py, hw, hh, r);
      const inside = -d; // distance from edge, >0 inside

      let ox = 0;
      let oy = 0;
      if (inside > 0 && inside < bezel) {
        const t = inside / bezel;
        const f = t * SAMPLES;
        const i0 = Math.floor(f);
        const i1 = Math.min(SAMPLES, i0 + 1);
        const mag = profile[i0] + (profile[i1] - profile[i0]) * (f - i0);
        // 'inward' (-1) bends toward center; 'outward' (+1) samples outside rim to pinch inner content.
        ox = dirSign * gx * mag;
        oy = dirSign * gy * mag;
      }
      disp[i] = 128 + Math.round((ox / maxOffset) * 127);
      disp[i + 1] = 128 + Math.round((oy / maxOffset) * 127);
      disp[i + 2] = 128;
      disp[i + 3] = 255;

      // Specular: thin bright rim + soft glow fading over the bezel, modulated by light angle.
      if (inside > -0.5) {
        const facing = Math.abs(gx * lx + gy * ly); // 1 = facing light (or its reflection)
        const k = facing * facing;
        const rim = Math.max(0, 1 - Math.max(0, inside) / 1.5);
        const glowT = Math.max(0, 1 - Math.max(0, inside) / bezel);
        const glow = glowT * glowT * glowT;
        const edgeAA = Math.min(1, inside + 0.5);
        let a = (rim * (0.28 + 0.72 * k) + glow * k * 0.35) * p.specular * edgeAA;
        a *= isDark ? 0.75 : 0.95;
        spec[i] = 255;
        spec[i + 1] = 255;
        spec[i + 2] = 255;
        spec[i + 3] = Math.round(Math.min(1, Math.max(0, a)) * 255);
      }
    }
  }

  const toUrl = (data: Uint8ClampedArray) => {
    const c = document.createElement('canvas');
    c.width = w;
    c.height = h;
    c.getContext('2d')!.putImageData(new ImageData(data, w, h), 0, 0);
    return c.toDataURL('image/png');
  };

  const maps: GlassMaps = {
    width: w,
    height: h,
    scale: maxOffset * 2,
    displacementUrl: toUrl(disp),
    specularUrl: toUrl(spec),
  };

  if (cache.size > 48) cache.delete(cache.keys().next().value as string);
  cache.set(key, maps);
  return maps;
}

/**
 * SVG filters inside `backdrop-filter` only render in Chromium (Chrome, Edge, Android WebView).
 * Safari / iOS WKWebView / Firefox parse `url()` but don't render it, so detect the engine.
 */
export function supportsBackdropRefraction(): boolean {
  if (typeof navigator === 'undefined') return false;
  const brands = (navigator as Navigator & { userAgentData?: { brands?: Array<{ brand: string }> } }).userAgentData?.brands;
  if (brands?.some((b) => b.brand === 'Chromium')) return true;
  const ua = navigator.userAgent;
  return /Chrome\/\d+/.test(ua) && !/CriOS|FxiOS|Firefox/.test(ua) && !/iPhone|iPad|iPod/.test(ua);
}

/** Kept for existing callers (App.tsx). */
export const liquidGlassEngine = {
  setGlobalAccent(_rgb: [number, number, number]) {},
  wake() {},
};
export function workspaceToAccentRgb(_workspace?: string): [number, number, number] {
  return [1, 1, 1];
}
