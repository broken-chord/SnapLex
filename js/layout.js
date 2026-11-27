/**
 * Direct-On-Object Anti-Overlap Placement Engine
 * Places every label DIRECTLY ON its exact detected object center (ax, ay) —
 * matching Apple Photos markup placement — and applies only minimal gentle
 * separation when two labels genuinely collide, keeping each label tightly
 * tethered to its own object.
 */

function clamp(v, min, max) {
  return Math.max(min, Math.min(max, v));
}

function estimateLabelBox(label, aspectRatio = 1.33, showZh = true) {
  const mainLineLen = (label.en || '').length + (showZh && label.zh ? 1 + label.zh.length * 1.65 : 0);
  const ipaLen = (label.ipa || '').length * 0.88;
  const chars = Math.max(mainLineLen, ipaLen, 7);

  const baseW = clamp(0.08 + chars * 0.0084, 0.125, 0.30);
  const baseH = 0.072;

  const ratioAdj = clamp(1.25 / Math.max(aspectRatio, 0.55), 0.78, 1.35);
  return {
    w: clamp(baseW * Math.sqrt(ratioAdj), 0.12, 0.33),
    h: clamp(baseH / Math.sqrt(ratioAdj), 0.058, 0.105)
  };
}

export function computeAntiOverlapLayout(labels, aspectRatio = 1.33, options = {}) {
  if (!Array.isArray(labels) || labels.length === 0) return [];
  const showZh = options.showZh !== false;
  const marginX = 0.025;
  const marginY = 0.04;
  const padX = 0.01;
  const padY = 0.012;

  // Start every label DIRECTLY ON its detected object center (zero artificial offset!)
  const nodes = labels.map((lbl, idx) => {
    const ax = clamp(Number(lbl.ax) || 0.5, 0.04, 0.96);
    const ay = clamp(Number(lbl.ay) || 0.5, 0.05, 0.95);
    const { w, h } = estimateLabelBox(lbl, aspectRatio, showZh);
    const halfW = w / 2;
    const halfH = h / 2;

    return {
      idx,
      ax,
      ay,
      lx: clamp(ax, halfW + marginX, 1 - halfW - marginX),
      ly: clamp(ay, halfH + marginY, 1 - halfH - marginY),
      w,
      h,
      halfW,
      halfH
    };
  });

  // Gentle minimum-displacement collision resolver with strong tether to true object center
  const iterations = 45;
  for (let iter = 0; iter < iterations; iter++) {
    const step = 0.52 * (1 - iter / (iterations * 1.4));

    for (let i = 0; i < nodes.length; i++) {
      for (let j = i + 1; j < nodes.length; j++) {
        const a = nodes[i];
        const b = nodes[j];
        const dx = b.lx - a.lx;
        const dy = b.ly - a.ly;
        const minX = a.halfW + b.halfW + padX;
        const minY = a.halfH + b.halfH + padY;
        const overlapX = minX - Math.abs(dx);
        const overlapY = minY - Math.abs(dy);

        if (overlapX > 0 && overlapY > 0) {
          // Prefer vertical separation first (minimal horizontal drift off the object)
          if (overlapY <= overlapX * 1.25) {
            const sign = dy === 0 ? (i % 2 === 0 ? 1 : -1) : Math.sign(dy);
            const push = (overlapY * 0.52 + 0.002) * step;
            a.ly -= sign * push;
            b.ly += sign * push;
          } else {
            const sign = dx === 0 ? (i % 2 === 0 ? 1 : -1) : Math.sign(dx);
            const push = (overlapX * 0.52 + 0.002) * step;
            a.lx -= sign * push;
            b.lx += sign * push;
          }
        }
      }
    }

    // Pull gently back toward exact object center so labels never drift far away
    for (const n of nodes) {
      n.lx += (n.ax - n.lx) * 0.14;
      n.ly += (n.ay - n.ly) * 0.14;
      n.lx = clamp(n.lx, n.halfW + marginX, 1 - n.halfW - marginX);
      n.ly = clamp(n.ly, n.halfH + marginY, 1 - n.halfH - marginY);
    }
  }

  // Final hard de-overlap pass on Y so nothing remains touching
  for (let pass = 0; pass < 10; pass++) {
    for (let i = 0; i < nodes.length; i++) {
      for (let j = i + 1; j < nodes.length; j++) {
        const a = nodes[i];
        const b = nodes[j];
        const minX = a.halfW + b.halfW + padX;
        const minY = a.halfH + b.halfH + padY;
        const ox = minX - Math.abs(b.lx - a.lx);
        const oy = minY - Math.abs(b.ly - a.ly);
        if (ox > 0 && oy > 0) {
          const sign = b.ly >= a.ly ? 1 : -1;
          a.ly -= sign * oy * 0.52;
          b.ly += sign * oy * 0.52;
          a.ly = clamp(a.ly, a.halfH + marginY, 1 - a.halfH - marginY);
          b.ly = clamp(b.ly, b.halfH + marginY, 1 - b.halfH - marginY);
        }
      }
    }
  }

  return labels.map((lbl, idx) => ({
    ...lbl,
    ax: Number(nodes[idx].ax.toFixed(4)),
    ay: Number(nodes[idx].ay.toFixed(4)),
    lx: Number(nodes[idx].lx.toFixed(4)),
    ly: Number(nodes[idx].ly.toFixed(4))
  }));
}
