import * as THREE from 'three';
import { PortfolioWork } from '../types/portfolio';

const W = 1024;
const H = 640;

const THEME_PALETTES: Record<PortfolioWork['theme'], { bg1: string; bg2: string; text: string; muted: string; accent: string }> = {
  dark: { bg1: '#0f1218', bg2: '#1a202c', text: '#ffffff', muted: 'rgba(255,255,255,0.68)', accent: '#e85d1c' },
  light: { bg1: '#f5f4f0', bg2: '#e7e5de', text: '#141517', muted: 'rgba(20,21,23,0.64)', accent: '#2563eb' },
  cobalt: { bg1: '#070b19', bg2: '#0f286e', text: '#ffffff', muted: 'rgba(220,235,255,0.75)', accent: '#3b82f6' },
  ember: { bg1: '#140c08', bg2: '#7a2e0f', text: '#ffffff', muted: 'rgba(255,235,220,0.78)', accent: '#f97316' },
  emerald: { bg1: '#071410', bg2: '#0b3b2c', text: '#ffffff', muted: 'rgba(220,250,235,0.75)', accent: '#10b981' },
  ocean: { bg1: '#071629', bg2: '#0e4c75', text: '#ffffff', muted: 'rgba(220,244,255,0.78)', accent: '#38bdf8' }
};

function drawRoundedRect(ctx: CanvasRenderingContext2D, x: number, y: number, w: number, h: number, r: number) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.lineTo(x + w - r, y);
  ctx.quadraticCurveTo(x + w, y, x + w, y + r);
  ctx.lineTo(x + w, y + h - r);
  ctx.quadraticCurveTo(x + w, y + h, x + w - r, y + h);
  ctx.lineTo(x + r, y + h);
  ctx.quadraticCurveTo(x, y + h, x, y + h - r);
  ctx.lineTo(x, y + r);
  ctx.quadraticCurveTo(x, y, x + r, y);
  ctx.closePath();
}

function wrapLines(ctx: CanvasRenderingContext2D, text: string, maxWidth: number): string[] {
  const words = text.split(/\s+/);
  const lines: string[] = [];
  let current = '';
  for (const word of words) {
    const test = current ? `${current} ${word}` : word;
    if (ctx.measureText(test).width > maxWidth && current) {
      lines.push(current);
      current = word;
    } else {
      current = test;
    }
  }
  if (current) lines.push(current);
  return lines.slice(0, 3);
}

function paintCard(
  ctx: CanvasRenderingContext2D,
  work: PortfolioWork,
  img: HTMLImageElement | null,
  variantSlot: number
) {
  const palette = THEME_PALETTES[work.theme] || THEME_PALETTES.dark;
  const accent = work.accentColor || palette.accent;
  const radius = 28;

  ctx.clearRect(0, 0, W, H);
  ctx.save();
  drawRoundedRect(ctx, 2, 2, W - 4, H - 4, radius);
  ctx.clip();

  // Base gradient background
  const grad = ctx.createLinearGradient(0, 0, W, H);
  grad.addColorStop(0, palette.bg1);
  grad.addColorStop(1, palette.bg2);
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, W, H);

  // Subtle decorative glow orb
  const orb = ctx.createRadialGradient(W * 0.72, H * 0.36, 12, W * 0.72, H * 0.36, W * 0.56);
  orb.addColorStop(0, `${accent}66`);
  orb.addColorStop(0.55, `${accent}18`);
  orb.addColorStop(1, 'transparent');
  ctx.fillStyle = orb;
  ctx.fillRect(0, 0, W, H);

  const isPosterMode = Boolean(work.cardHeadline);

  if (img && img.complete && img.naturalWidth > 0) {
    const imgRatio = img.naturalWidth / img.naturalHeight;
    const boxRatio = W / H;
    let dw = W;
    let dh = H;
    let dx = 0;
    let dy = 0;

    if (work.kind === 'certificate' && !isPosterMode) {
      // Frame certificates cleanly inside dark gallery matte
      const pad = 42;
      const availW = W - pad * 2;
      const availH = H - pad * 2;
      const scale = Math.min(availW / img.naturalWidth, availH / img.naturalHeight);
      dw = img.naturalWidth * scale;
      dh = img.naturalHeight * scale;
      dx = (W - dw) / 2;
      dy = (H - dh) / 2;
      ctx.shadowColor = 'rgba(0,0,0,0.45)';
      ctx.shadowBlur = 24;
      ctx.drawImage(img, dx, dy, dw, dh);
      ctx.shadowBlur = 0;
    } else if (isPosterMode && (work.kind === 'project' || work.kind === 'certificate')) {
      // Showcase poster: clean dark/themed hero with framed screenshot or certificate preview on right
      const useFullBleed = work.image.includes('/assets/');
      if (useFullBleed) {
        if (imgRatio > boxRatio) {
          dh = H;
          dw = H * imgRatio;
          dx = (W - dw) / 2;
        } else {
          dw = W;
          dh = W / imgRatio;
          dy = (H - dh) / 2;
        }
        ctx.drawImage(img, dx, dy, dw, dh);
        const shade = ctx.createLinearGradient(0, 0, W, H * 0.9);
        shade.addColorStop(0, 'rgba(9,11,16,0.72)');
        shade.addColorStop(0.55, 'rgba(9,11,16,0.28)');
        shade.addColorStop(1, 'rgba(9,11,16,0.75)');
        ctx.fillStyle = shade;
        ctx.fillRect(0, 0, W, H);
      } else {
        // Framed live screenshot / certificate on right side with sleek glass perspective
        const maxFrameW = work.kind === 'certificate' ? W * 0.44 : W * 0.56;
        const maxFrameH = H - 88;
        const scale = Math.min(maxFrameW / img.naturalWidth, maxFrameH / img.naturalHeight);
        const fw = img.naturalWidth * scale;
        const fh = img.naturalHeight * scale;
        const fx = W - fw - 44;
        const fy = (H - fh) / 2 + 6;

        ctx.save();
        drawRoundedRect(ctx, fx, fy, fw, fh, 16);
        ctx.clip();
        ctx.drawImage(img, fx, fy, fw, fh);
        ctx.restore();

        ctx.strokeStyle = work.theme === 'light' ? 'rgba(0,0,0,0.12)' : 'rgba(255,255,255,0.22)';
        ctx.lineWidth = 2;
        drawRoundedRect(ctx, fx, fy, fw, fh, 16);
        ctx.stroke();
      }
    } else {
      // Full-bleed cover image (custom user uploads or generated artworks)
      if (imgRatio > boxRatio) {
        dh = H;
        dw = H * imgRatio;
        dx = (W - dw) / 2;
      } else {
        dw = W;
        dh = W / imgRatio;
        dy = (H - dh) / 2;
      }
      ctx.drawImage(img, dx, dy, dw, dh);

      const overlay = ctx.createLinearGradient(0, H * 0.35, 0, H);
      overlay.addColorStop(0, 'rgba(10,12,16,0.08)');
      overlay.addColorStop(1, 'rgba(10,12,16,0.78)');
      ctx.fillStyle = overlay;
      ctx.fillRect(0, 0, W, H);
    }
  }

  // Editorial Showcase Overlay Typography (inspired directly by the video's crisp panels)
  const isLight = work.theme === 'light';
  const textColor = work.image.includes('/assets/') ? '#ffffff' : palette.text;
  const subColor = work.image.includes('/assets/') ? 'rgba(255,255,255,0.76)' : palette.muted;

  // Top chrome bar pill
  ctx.fillStyle = isLight && !work.image.includes('/assets/') ? 'rgba(20,21,23,0.08)' : 'rgba(255,255,255,0.12)';
  const pillLabel = (work.cardBadge || work.category).toUpperCase();
  ctx.font = '600 18px "Geist", "Plus Jakarta Sans", system-ui, sans-serif';
  const pillW = Math.min(ctx.measureText(pillLabel).width + 36, 360);
  drawRoundedRect(ctx, 44, 40, pillW, 38, 19);
  ctx.fill();

  ctx.fillStyle = textColor;
  ctx.textBaseline = 'middle';
  ctx.fillText(pillLabel, 62, 59);

  // Top-right metric or year pill
  const topRight = work.cardMetric || work.year;
  if (topRight) {
    ctx.font = '600 20px "Geist Mono", monospace';
    const mw = ctx.measureText(topRight).width;
    ctx.fillStyle = subColor;
    ctx.fillText(topRight, W - mw - 44, 59);
  }

  // Main headline
  if (isPosterMode) {
    const headline = work.cardHeadline || work.title;
    const isNarrow = (work.kind === 'project' || work.kind === 'certificate') && !work.image.includes('/assets/') && Boolean(img);
    const maxW = isNarrow ? W * 0.36 : W * 0.68;

    ctx.fillStyle = textColor;
    ctx.textBaseline = 'alphabetic';
    ctx.font = isNarrow
      ? '600 48px "Geist", "Plus Jakarta Sans", system-ui, sans-serif'
      : '600 66px "Geist", "Plus Jakarta Sans", system-ui, sans-serif';

    const lines = wrapLines(ctx, headline, maxW);
    const lineHeight = isNarrow ? 54 : 72;
    const startY = isNarrow ? H * 0.44 : H * 0.56 - ((lines.length - 1) * lineHeight) / 2;

    lines.forEach((line, idx) => {
      ctx.fillText(line, 44, startY + idx * lineHeight);
    });

    const subText = work.cardSubline || work.subtitle;
    if (subText) {
      ctx.fillStyle = subColor;
      ctx.font = '400 22px "Geist", "Plus Jakarta Sans", system-ui, sans-serif';
      const subLines = wrapLines(ctx, subText, maxW);
      subLines.slice(0, 2).forEach((sl, idx) => {
        ctx.fillText(sl, 44, startY + lines.length * lineHeight + 18 + idx * 30);
      });
    }
  } else {
    // Clean bottom title banner for standard uploaded photos/certificates
    ctx.fillStyle = '#ffffff';
    ctx.textBaseline = 'alphabetic';
    ctx.font = '600 36px "Geist", "Plus Jakarta Sans", system-ui, sans-serif';
    ctx.fillText(work.title, 44, H - 72);
    ctx.fillStyle = 'rgba(255,255,255,0.75)';
    ctx.font = '400 21px "Geist", "Plus Jakarta Sans", system-ui, sans-serif';
    ctx.fillText(work.subtitle, 44, H - 38);
  }

  // Bottom accent strip / tag dots for subtle visual polish
  if (variantSlot % 3 === 1) {
    ctx.fillStyle = accent;
    drawRoundedRect(ctx, 44, H - 24, 54, 4, 2);
    ctx.fill();
  }

  // Crisp subtle glass edge border
  ctx.strokeStyle = isLight && !work.image.includes('/assets/')
    ? 'rgba(0,0,0,0.12)'
    : 'rgba(255,255,255,0.22)';
  ctx.lineWidth = 3;
  drawRoundedRect(ctx, 2, 2, W - 4, H - 4, radius);
  ctx.stroke();

  ctx.restore();
}

export function createPanelTexture(work: PortfolioWork, variantSlot = 0): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = W;
  canvas.height = H;
  const ctx = canvas.getContext('2d')!;

  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.anisotropy = 8;
  texture.minFilter = THREE.LinearMipmapLinearFilter;
  texture.magFilter = THREE.LinearFilter;

  // Immediate synchronous render
  paintCard(ctx, work, null, variantSlot);
  texture.needsUpdate = true;

  if (work.image) {
    const img = new Image();
    img.crossOrigin = 'anonymous';
    img.onload = () => {
      paintCard(ctx, work, img, variantSlot);
      texture.needsUpdate = true;
    };
    img.src = work.image;
  }

  return texture;
}
