/**
 * High-Resolution Annotated PNG Compositor & Local Adaptive Luminance Sampler
 * - Per-label local pixel luminance sampling chooses crisp dark ink (#1D1D1F) on bright
 *   regions and crisp white (#FFFFFF) on dark/mid-tone regions automatically!
 * - Apple Photos Markup clean regular sans-serif typography (Line 1: English 中文, Line 2: /IPA/)
 * - Optional top-center scene title with adaptive tone + optional locator pins
 */

function loadImage(src) {
  return new Promise((resolve, reject) => {
    const img = new Image();
    img.onload = () => resolve(img);
    img.onerror = () => reject(new Error('加载原图失败'));
    img.src = src;
  });
}

function drawRoundedRect(ctx, x, y, w, h, r) {
  const radius = Math.min(r, w / 2, h / 2);
  ctx.beginPath();
  ctx.moveTo(x + radius, y);
  ctx.arcTo(x + w, y, x + w, y + h, radius);
  ctx.arcTo(x + w, y + h, x, y + h, radius);
  ctx.arcTo(x, y + h, x, y, radius);
  ctx.arcTo(x, y, x + w, y, radius);
  ctx.closePath();
}

function clipLineToBoxEdge(ax, ay, cx, cy, halfW, halfH, extraPad = 6) {
  const dx = ax - cx;
  const dy = ay - cy;
  const hw = halfW + extraPad;
  const hh = halfH + extraPad;
  if (Math.abs(dx) <= hw && Math.abs(dy) <= hh) return null;
  const tx = dx !== 0 ? hw / Math.abs(dx) : Infinity;
  const ty = dy !== 0 ? hh / Math.abs(dy) : Infinity;
  const t = Math.min(tx, ty);
  return { ex: cx + dx * t, ey: cy + dy * t };
}

/**
 * Fast offscreen luminance sampler built once per image (<1ms) so both the interactive
 * DOM labels (including live dragging) and high-res PNG export share identical adaptive colors.
 */
export function createLuminanceSampler(img) {
  if (!img || !img.naturalWidth || !img.naturalHeight) {
    return {
      sampleTone: () => ({ tone: 'light', lum: 0.35, midTone: false })
    };
  }

  const maxSide = 160;
  const scale = Math.min(1, maxSide / Math.max(img.naturalWidth, img.naturalHeight));
  const sw = Math.max(16, Math.round(img.naturalWidth * scale));
  const sh = Math.max(16, Math.round(img.naturalHeight * scale));

  const c = document.createElement('canvas');
  c.width = sw;
  c.height = sh;
  const ctx = c.getContext('2d', { willReadFrequently: true });
  ctx.drawImage(img, 0, 0, sw, sh);

  let pixels = null;
  try {
    pixels = ctx.getImageData(0, 0, sw, sh).data;
  } catch {
    return {
      sampleTone: () => ({ tone: 'light', lum: 0.35, midTone: false })
    };
  }

  return {
    /**
     * Sample average perceptual luminance in normalized region centered at (nx, ny)
     * with normalized size (nw, nh). Returns:
     * - tone: 'dark' (dark ink for bright photo patches) or 'light' (white text)
     * - midTone: true if white text sits over medium brightness needing slightly stronger soft shadow
     */
    sampleTone(nx, ny, nw = 0.14, nh = 0.06) {
      const x0 = Math.max(0, Math.floor((nx - nw / 2) * sw));
      const x1 = Math.min(sw - 1, Math.ceil((nx + nw / 2) * sw));
      const y0 = Math.max(0, Math.floor((ny - nh / 2) * sh));
      const y1 = Math.min(sh - 1, Math.ceil((ny + nh / 2) * sh));

      let sumLum = 0;
      let count = 0;
      for (let y = y0; y <= y1; y++) {
        for (let x = x0; x <= x1; x++) {
          const idx = (y * sw + x) * 4;
          const r = pixels[idx];
          const g = pixels[idx + 1];
          const b = pixels[idx + 2];
          // Perceptual luminance (Rec. 601 / 709 blend)
          sumLum += (0.299 * r + 0.587 * g + 0.114 * b) / 255;
          count++;
        }
      }

      const lum = count > 0 ? sumLum / count : 0.35;
      const tone = lum > 0.63 ? 'dark' : 'light';
      const midTone = tone === 'light' && lum > 0.38;
      return { tone, lum, midTone };
    }
  };
}

export async function renderAnnotatedImage(page, options = {}) {
  const {
    showZh = true,
    includeCaption = true,
    includeGuides = false,
    tagStyle = 'auto' // 'auto' | 'plain-light' | 'plain-dark' | 'glass'
  } = options;

  const img = await loadImage(page.imageDataUrl);
  const sampler = createLuminanceSampler(img);

  const minLongSide = 1280;
  const maxLongSide = 1920;
  const origLong = Math.max(img.naturalWidth, img.naturalHeight);
  let scale = 1;
  if (origLong < minLongSide) scale = minLongSide / origLong;
  if (origLong > maxLongSide) scale = maxLongSide / origLong;

  const imgW = Math.round(img.naturalWidth * scale);
  const imgH = Math.round(img.naturalHeight * scale);
  const unit = Math.max(13, Math.round(Math.min(imgW, imgH) * 0.024));

  const canvas = document.createElement('canvas');
  canvas.width = imgW;
  canvas.height = imgH;
  const ctx = canvas.getContext('2d');

  // Draw crisp full-bleed original photo
  ctx.drawImage(img, 0, 0, imgW, imgH);

  // Resolve adaptive or fixed text tone for any normalized rectangle
  const resolveTone = (nx, ny, nw, nh) => {
    if (tagStyle === 'plain-dark') return { tone: 'dark', midTone: false };
    if (tagStyle === 'plain-light') return { tone: 'light', midTone: false };
    return sampler.sampleTone(nx, ny, nw, nh);
  };

  // Optional clean Apple Photos top-center scene title with adaptive tone
  if (includeCaption && page.title) {
    const cleanTitle = String(page.title)
      .replace(/\s*[·•]\s*/g, ' ')
      .replace(/（示范页）/g, '')
      .trim();
    if (cleanTitle) {
      const titleTone = resolveTone(0.5, 0.075, 0.45, 0.08);
      const darkInk = titleTone.tone === 'dark';
      ctx.save();
      const titleSize = Math.round(unit * 1.95);
      ctx.font = `600 ${titleSize}px -apple-system, BlinkMacSystemFont, "SF Pro Display", "PingFang SC", "Helvetica Neue", "Microsoft YaHei", sans-serif`;
      ctx.textAlign = 'center';
      ctx.textBaseline = 'top';
      ctx.shadowColor = darkInk
        ? 'rgba(255, 255, 255, 0.88)'
        : (titleTone.midTone ? 'rgba(0, 0, 0, 0.72)' : 'rgba(0, 0, 0, 0.52)');
      ctx.shadowBlur = Math.round(unit * 0.65);
      ctx.shadowOffsetY = Math.round(unit * 0.1);
      ctx.fillStyle = darkInk ? '#1D1D1F' : '#FFFFFF';
      ctx.fillText(cleanTitle, imgW / 2, Math.round(imgH * 0.042), imgW * 0.9);
      ctx.restore();
    }
  }

  // Natural Apple Photos typography (regular 400 weight, clean centered two lines)
  const isGlass = tagStyle === 'glass';
  const fontMainSize = Math.round(unit * 1.18);
  const fontIpaSize = Math.round(unit * 1.04);
  const lineGap = Math.round(unit * 0.34);
  const padX = isGlass ? Math.round(unit * 0.65) : Math.round(unit * 0.22);
  const padY = isGlass ? Math.round(unit * 0.4) : Math.round(unit * 0.16);
  const cardRadius = Math.round(unit * 0.55);

  const fontMain = `400 ${fontMainSize}px -apple-system, BlinkMacSystemFont, "SF Pro Text", "PingFang SC", "Helvetica Neue", "Microsoft YaHei", sans-serif`;
  const fontIpa = `400 ${fontIpaSize}px -apple-system, BlinkMacSystemFont, "SF Pro Text", "Lucida Sans Unicode", "Segoe UI", "DejaVu Sans", sans-serif`;

  const labels = page.labels || [];

  const cards = labels.map((lbl) => {
    const ax = lbl.ax * imgW;
    const ay = lbl.ay * imgH;
    let cx = (lbl.lx ?? lbl.ax) * imgW;
    let cy = (lbl.ly ?? lbl.ay) * imgH;

    const mainText = (lbl.en || '') + (showZh && lbl.zh ? ` ${lbl.zh}` : '');
    const ipaText = lbl.ipa || '';

    ctx.font = fontMain;
    const mainW = ctx.measureText(mainText).width;
    ctx.font = fontIpa;
    const ipaW = ipaText ? ctx.measureText(ipaText).width : 0;

    const cardW = Math.max(mainW, ipaW) + padX * 2;
    const cardH = padY * 2 + fontMainSize + (ipaText ? lineGap + fontIpaSize : 0);

    const margin = Math.round(unit * 0.6);
    cx = Math.max(cardW / 2 + margin, Math.min(imgW - cardW / 2 - margin, cx));
    cy = Math.max(cardH / 2 + margin, Math.min(imgH - cardH / 2 - margin, cy));

    const toneInfo = resolveTone(cx / imgW, cy / imgH, cardW / imgW, cardH / imgH);

    return {
      lbl,
      ax,
      ay,
      cx,
      cy,
      x: cx - cardW / 2,
      y: cy - cardH / 2,
      w: cardW,
      h: cardH,
      mainText,
      ipaText,
      toneInfo
    };
  });

  // Optional subtle locator guides
  if (includeGuides) {
    for (const c of cards) {
      const darkInk = c.toneInfo.tone === 'dark';
      const edgePt = clipLineToBoxEdge(c.ax, c.ay, c.cx, c.cy, c.w / 2, c.h / 2, Math.round(unit * 0.25));
      if (edgePt) {
        ctx.save();
        ctx.lineCap = 'round';
        ctx.beginPath();
        ctx.moveTo(c.ax, c.ay);
        ctx.lineTo(edgePt.ex, edgePt.ey);
        ctx.strokeStyle = darkInk ? 'rgba(255, 255, 255, 0.85)' : 'rgba(0, 0, 0, 0.42)';
        ctx.lineWidth = Math.max(3, unit * 0.16);
        ctx.stroke();
        ctx.strokeStyle = darkInk ? '#0071E3' : 'rgba(255, 255, 255, 0.92)';
        ctx.lineWidth = Math.max(1.5, unit * 0.08);
        ctx.stroke();
        ctx.restore();
      }

      const pinR = Math.max(4, unit * 0.22);
      ctx.save();
      ctx.beginPath();
      ctx.arc(c.ax, c.ay, pinR, 0, Math.PI * 2);
      ctx.fillStyle = '#FFFFFF';
      ctx.fill();
      ctx.lineWidth = Math.max(1.8, unit * 0.1);
      ctx.strokeStyle = '#0071E3';
      ctx.stroke();
      ctx.restore();
    }
  }

  // Render clean adaptive Apple Photos text directly onto the photo
  for (const c of cards) {
    ctx.save();
    ctx.textAlign = 'center';
    ctx.textBaseline = 'top';

    if (isGlass) {
      ctx.shadowColor = 'rgba(0, 0, 0, 0.14)';
      ctx.shadowBlur = Math.round(unit * 0.7);
      ctx.shadowOffsetY = Math.round(unit * 0.18);
      drawRoundedRect(ctx, c.x, c.y, c.w, c.h, cardRadius);
      ctx.fillStyle = 'rgba(255, 255, 255, 0.84)';
      ctx.fill();

      ctx.shadowColor = 'transparent';
      ctx.font = fontMain;
      ctx.fillStyle = '#1D1D1F';
      ctx.fillText(c.mainText, c.cx, c.y + padY);
      if (c.ipaText) {
        ctx.font = fontIpa;
        ctx.fillStyle = '#515154';
        ctx.fillText(c.ipaText, c.cx, c.y + padY + fontMainSize + lineGap);
      }
    } else {
      const darkInk = c.toneInfo.tone === 'dark';
      const fill = darkInk ? '#1D1D1F' : '#FFFFFF';
      ctx.shadowColor = darkInk
        ? 'rgba(255, 255, 255, 0.9)'
        : (c.toneInfo.midTone ? 'rgba(0, 0, 0, 0.76)' : 'rgba(0, 0, 0, 0.56)');
      ctx.shadowBlur = Math.round(unit * (c.toneInfo.midTone ? 0.58 : 0.45));
      ctx.shadowOffsetX = 0;
      ctx.shadowOffsetY = Math.round(unit * 0.08);
      ctx.fillStyle = fill;

      ctx.font = fontMain;
      ctx.fillText(c.mainText, c.cx, c.y + padY);
      if (c.ipaText) {
        ctx.font = fontIpa;
        ctx.fillText(c.ipaText, c.cx, c.y + padY + fontMainSize + lineGap);
      }
    }

    ctx.restore();
  }

  const dataUrl = canvas.toDataURL('image/png');
  const blob = await new Promise((resolve) => canvas.toBlob(resolve, 'image/png'));
  return { dataUrl, blob };
}
