/**
 * Starter Illustrated Demo Pages & Zero-Key Demo Analysis
 * Generates two warm editorial illustrations via Canvas so users can experience
 * book flipping, tap-to-speak, dragging, quiz mode, and PNG export immediately.
 */

import { generateId } from './db.js';
import { computeAntiOverlapLayout } from './layout.js';

function drawCafeDeskIllustration() {
  const w = 1200;
  const h = 860;
  const c = document.createElement('canvas');
  c.width = w;
  c.height = h;
  const ctx = c.getContext('2d');

  // Warm sunlit café wall background
  const wallGrad = ctx.createLinearGradient(0, 0, 0, h * 0.56);
  wallGrad.addColorStop(0, '#EFE6D5');
  wallGrad.addColorStop(1, '#DFD1B8');
  ctx.fillStyle = wallGrad;
  ctx.fillRect(0, 0, w, h * 0.56);

  // Soft sunlit window on top-left
  ctx.fillStyle = '#FAF6EC';
  ctx.fillRect(60, 40, 320, 340);
  ctx.strokeStyle = '#9D8362';
  ctx.lineWidth = 14;
  ctx.strokeRect(60, 40, 320, 340);
  ctx.beginPath();
  ctx.moveTo(220, 40);
  ctx.lineTo(220, 380);
  ctx.moveTo(60, 210);
  ctx.lineTo(380, 210);
  ctx.stroke();

  // Sunlight diagonal beam
  ctx.fillStyle = 'rgba(255, 249, 224, 0.25)';
  ctx.beginPath();
  ctx.moveTo(60, 380);
  ctx.lineTo(380, 380);
  ctx.lineTo(740, 860);
  ctx.lineTo(180, 860);
  ctx.closePath();
  ctx.fill();

  // Warm wooden tabletop
  const deskGrad = ctx.createLinearGradient(0, h * 0.48, 0, h);
  deskGrad.addColorStop(0, '#C59A6B');
  deskGrad.addColorStop(1, '#9E7348');
  ctx.fillStyle = deskGrad;
  ctx.fillRect(0, h * 0.48, w, h * 0.52);
  ctx.strokeStyle = 'rgba(92, 62, 34, 0.2)';
  ctx.lineWidth = 2;
  for (let y = h * 0.52; y < h; y += 34) {
    ctx.beginPath();
    ctx.moveTo(0, y);
    ctx.lineTo(w, y + 4);
    ctx.stroke();
  }

  // 1. Potted plant (top-right on table) — anchor (0.82, 0.34)
  ctx.fillStyle = '#B85D43';
  ctx.beginPath();
  ctx.moveTo(915, 360);
  ctx.lineTo(1045, 360);
  ctx.lineTo(1025, 490);
  ctx.lineTo(935, 490);
  ctx.closePath();
  ctx.fill();
  ctx.fillStyle = '#A04B34';
  ctx.fillRect(905, 344, 150, 24);
  // Leaves
  const leaves = [
    [980, 340, 910, 210, '#2F5E44'],
    [980, 340, 1055, 200, '#3C7254'],
    [980, 340, 975, 165, '#254C36'],
    [980, 340, 885, 285, '#467D5D'],
    [980, 340, 1075, 280, '#306147']
  ];
  for (const [sx, sy, ex, ey, col] of leaves) {
    ctx.strokeStyle = col;
    ctx.lineWidth = 7;
    ctx.beginPath();
    ctx.moveTo(sx, sy);
    ctx.quadraticCurveTo((sx + ex) / 2, sy - 60, ex, ey);
    ctx.stroke();
    ctx.fillStyle = col;
    ctx.beginPath();
    ctx.ellipse(ex, ey, 34, 18, Math.atan2(ey - sy, ex - sx), 0, Math.PI * 2);
    ctx.fill();
  }

  // 2. Open Laptop (center-left) — anchor (0.37, 0.45)
  ctx.fillStyle = '#33393D';
  ctx.beginPath();
  ctx.roundRect(245, 250, 385, 245, 14);
  ctx.fill();
  ctx.fillStyle = '#E8EFEA';
  ctx.fillRect(262, 268, 351, 208);
  // Fake document lines on screen
  ctx.fillStyle = '#2F5241';
  ctx.fillRect(288, 296, 130, 14);
  ctx.fillStyle = '#B8C4BC';
  for (let i = 0; i < 6; i++) {
    ctx.fillRect(288, 326 + i * 22, 240 - (i % 3) * 40, 9);
  }
  // Laptop keyboard base
  ctx.fillStyle = '#C9CDD0';
  ctx.beginPath();
  ctx.moveTo(245, 495);
  ctx.lineTo(630, 495);
  ctx.lineTo(685, 595);
  ctx.lineTo(190, 595);
  ctx.closePath();
  ctx.fill();
  ctx.fillStyle = '#535A5F';
  ctx.fillRect(260, 512, 355, 52);

  // 3. Iced Latte Glass (right-center) — anchor (0.71, 0.57)
  ctx.fillStyle = 'rgba(248, 246, 240, 0.72)';
  ctx.beginPath();
  ctx.moveTo(795, 405);
  ctx.lineTo(905, 405);
  ctx.lineTo(888, 590);
  ctx.lineTo(812, 590);
  ctx.closePath();
  ctx.fill();
  // Coffee & milk layers
  ctx.fillStyle = '#D9B996';
  ctx.fillRect(806, 468, 88, 114);
  ctx.fillStyle = '#6B4226';
  ctx.fillRect(802, 430, 96, 48);
  // Ice cubes
  ctx.fillStyle = 'rgba(255,255,255,0.68)';
  ctx.fillRect(816, 438, 26, 24);
  ctx.fillRect(852, 444, 24, 22);
  // Straw
  ctx.strokeStyle = '#C2593F';
  ctx.lineWidth = 9;
  ctx.beginPath();
  ctx.moveTo(862, 345);
  ctx.lineTo(845, 560);
  ctx.stroke();

  // 4. Croissant on ceramic plate (bottom-right) — anchor (0.78, 0.77)
  ctx.fillStyle = '#FAF6EE';
  ctx.beginPath();
  ctx.ellipse(935, 680, 128, 66, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = '#DFD5C3';
  ctx.lineWidth = 5;
  ctx.stroke();
  ctx.fillStyle = '#C88438';
  ctx.beginPath();
  ctx.ellipse(935, 672, 76, 36, -0.15, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#DF9E4E';
  ctx.beginPath();
  ctx.ellipse(932, 666, 44, 24, -0.15, 0, Math.PI * 2);
  ctx.fill();

  // 5. Spiral Notebook & Pen (bottom-center) — anchor (0.45, 0.76)
  ctx.fillStyle = '#FBF7EE';
  ctx.beginPath();
  ctx.roundRect(410, 622, 235, 165, 8);
  ctx.fill();
  ctx.strokeStyle = '#D2C5AF';
  ctx.lineWidth = 3;
  ctx.stroke();
  ctx.strokeStyle = '#D6CEBE';
  ctx.lineWidth = 1.5;
  for (let i = 0; i < 6; i++) {
    ctx.beginPath();
    ctx.moveTo(432, 654 + i * 22);
    ctx.lineTo(622, 654 + i * 22);
    ctx.stroke();
  }
  // Fountain pen
  ctx.strokeStyle = '#263B30';
  ctx.lineWidth = 10;
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.moveTo(575, 645);
  ctx.lineTo(665, 765);
  ctx.stroke();

  // 6. Wireless Headphones (bottom-left) — anchor (0.16, 0.67)
  ctx.strokeStyle = '#2B3135';
  ctx.lineWidth = 16;
  ctx.beginPath();
  ctx.arc(190, 610, 68, Math.PI * 0.9, Math.PI * 2.1);
  ctx.stroke();
  ctx.fillStyle = '#3C4449';
  ctx.beginPath();
  ctx.ellipse(132, 636, 22, 36, -0.2, 0, Math.PI * 2);
  ctx.ellipse(248, 636, 22, 36, 0.2, 0, Math.PI * 2);
  ctx.fill();

  // 7. Desk Lamp (top-center) — anchor (0.62, 0.24)
  ctx.strokeStyle = '#4A514C';
  ctx.lineWidth = 10;
  ctx.beginPath();
  ctx.moveTo(695, 455);
  ctx.lineTo(725, 295);
  ctx.lineTo(660, 215);
  ctx.stroke();
  ctx.fillStyle = '#2F5241';
  ctx.beginPath();
  ctx.moveTo(615, 240);
  ctx.lineTo(695, 195);
  ctx.lineTo(718, 252);
  ctx.lineTo(628, 278);
  ctx.closePath();
  ctx.fill();

  return { dataUrl: c.toDataURL('image/jpeg', 0.9), width: w, height: h };
}

function drawReadingCornerIllustration() {
  const w = 1200;
  const h = 860;
  const c = document.createElement('canvas');
  c.width = w;
  c.height = h;
  const ctx = c.getContext('2d');

  // Soft sage & cream room wall
  ctx.fillStyle = '#E6E2D5';
  ctx.fillRect(0, 0, w, h);

  // Wooden floor
  ctx.fillStyle = '#C6A782';
  ctx.fillRect(0, 620, w, 240);

  // Bookshelf on left — anchor (0.18, 0.35)
  ctx.fillStyle = '#8C6239';
  ctx.fillRect(70, 90, 270, 540);
  ctx.fillStyle = '#6E4B2B';
  for (let row = 0; row < 3; row++) {
    const sy = 115 + row * 165;
    ctx.fillRect(88, sy, 234, 145);
    const colors = ['#2F5241', '#C2593F', '#B8863B', '#4A6670', '#8A4F3D', '#5B6F52'];
    let bx = 98;
    for (let b = 0; b < 7; b++) {
      const bw = 24 + ((b + row) % 3) * 6;
      const bh = 95 + ((b * 2 + row) % 3) * 16;
      ctx.fillStyle = colors[(b + row * 2) % colors.length];
      ctx.fillRect(bx, sy + 145 - bh, bw, bh);
      bx += bw + 4;
    }
  }

  // Cozy Armchair (center) — anchor (0.55, 0.56)
  ctx.fillStyle = '#C2674A';
  ctx.beginPath();
  ctx.roundRect(450, 340, 320, 270, 34);
  ctx.fill();
  ctx.fillStyle = '#D47B5E';
  ctx.beginPath();
  ctx.roundRect(495, 470, 230, 110, 22);
  ctx.fill();
  // Throw pillow — anchor (0.57, 0.51)
  ctx.fillStyle = '#F4ECDC';
  ctx.beginPath();
  ctx.roundRect(545, 405, 118, 95, 18);
  ctx.fill();
  ctx.strokeStyle = '#2F5241';
  ctx.lineWidth = 4;
  ctx.strokeRect(565, 425, 78, 55);
  // Chair legs
  ctx.fillStyle = '#6E4B2B';
  ctx.fillRect(485, 605, 18, 72);
  ctx.fillRect(717, 605, 18, 72);

  // Woven Round Rug — anchor (0.52, 0.81)
  ctx.fillStyle = '#DFC9A4';
  ctx.beginPath();
  ctx.ellipse(620, 720, 280, 82, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = '#C2593F';
  ctx.lineWidth = 5;
  ctx.beginPath();
  ctx.ellipse(620, 720, 220, 62, 0, 0, Math.PI * 2);
  ctx.stroke();

  // Floor Lamp (right) — anchor (0.84, 0.31)
  ctx.strokeStyle = '#3B423D';
  ctx.lineWidth = 10;
  ctx.beginPath();
  ctx.moveTo(990, 670);
  ctx.lineTo(990, 260);
  ctx.stroke();
  ctx.fillStyle = '#FAF2DE';
  ctx.beginPath();
  ctx.moveTo(930, 195);
  ctx.lineTo(1050, 195);
  ctx.lineTo(1078, 305);
  ctx.lineTo(902, 305);
  ctx.closePath();
  ctx.fill();

  // Side Table + Ceramic Mug — anchor (0.83, 0.62)
  ctx.fillStyle = '#9D7146';
  ctx.beginPath();
  ctx.ellipse(980, 560, 88, 28, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillRect(972, 575, 16, 110);
  ctx.fillStyle = '#2F5241';
  ctx.beginPath();
  ctx.roundRect(955, 500, 52, 52, 8);
  ctx.fill();
  // Steam lines
  ctx.strokeStyle = 'rgba(255,255,255,0.85)';
  ctx.lineWidth = 4;
  ctx.beginPath();
  ctx.moveTo(972, 488);
  ctx.quadraticCurveTo(964, 470, 976, 456);
  ctx.moveTo(990, 488);
  ctx.quadraticCurveTo(998, 470, 986, 456);
  ctx.stroke();

  // Framed Wall Art (top-center) — anchor (0.58, 0.21)
  ctx.fillStyle = '#FAF6EE';
  ctx.fillRect(525, 95, 210, 175);
  ctx.strokeStyle = '#5E4630';
  ctx.lineWidth = 10;
  ctx.strokeRect(525, 95, 210, 175);
  ctx.fillStyle = '#3F6A54';
  ctx.beginPath();
  ctx.arc(630, 185, 48, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#C2593F';
  ctx.beginPath();
  ctx.arc(655, 160, 22, 0, Math.PI * 2);
  ctx.fill();

  return { dataUrl: c.toDataURL('image/jpeg', 0.9), width: w, height: h };
}

export function createStarterDemoPages() {
  const cafeImg = drawCafeDeskIllustration();
  const cafeLabels = computeAntiOverlapLayout(
    [
      { id: generateId('lbl'), en: 'iced latte', ipa: '/aɪst ˈlɑːteɪ/', zh: '冰拿铁', ax: 0.71, ay: 0.56, starred: true },
      { id: generateId('lbl'), en: 'butter croissant', ipa: '/ˈbʌtər krwɑːˈsɑːnt/', zh: '黄油牛角包', ax: 0.78, ay: 0.78, starred: false },
      { id: generateId('lbl'), en: 'potted plant', ipa: '/ˈpɑːtɪd plænt/', zh: '盆栽植物', ax: 0.82, ay: 0.34, starred: false },
      { id: generateId('lbl'), en: 'open laptop', ipa: '/ˈoʊpən ˈlæptɑːp/', zh: '打开的笔记本电脑', ax: 0.37, ay: 0.46, starred: false },
      { id: generateId('lbl'), en: 'wireless headphones', ipa: '/ˈwaɪərləs ˈhedfoʊnz/', zh: '头戴式无线耳机', ax: 0.16, ay: 0.71, starred: true },
      { id: generateId('lbl'), en: 'lined notebook', ipa: '/laɪnd ˈnoʊtbʊk/', zh: '横线笔记本', ax: 0.45, ay: 0.81, starred: false },
      { id: generateId('lbl'), en: 'desk lamp', ipa: '/desk læmp/', zh: '台灯', ax: 0.56, ay: 0.27, starred: false }
    ],
    cafeImg.width / cafeImg.height
  );

  const cornerImg = drawReadingCornerIllustration();
  const cornerLabels = computeAntiOverlapLayout(
    [
      { id: generateId('lbl'), en: 'wooden bookshelf', ipa: '/ˈwʊdən ˈbʊkʃelf/', zh: '木质书架', ax: 0.17, ay: 0.36, starred: false },
      { id: generateId('lbl'), en: 'framed wall art', ipa: '/freɪmd wɔːl ɑːrt/', zh: '装裱挂画', ax: 0.53, ay: 0.21, starred: true },
      { id: generateId('lbl'), en: 'throw pillow', ipa: '/θroʊ ˈpɪloʊ/', zh: '沙发抱枕', ax: 0.51, ay: 0.52, starred: true },
      { id: generateId('lbl'), en: 'cozy armchair', ipa: '/ˈkoʊzi ˈɑːrmtʃer/', zh: '舒适扶手椅', ax: 0.61, ay: 0.61, starred: false },
      { id: generateId('lbl'), en: 'floor lamp', ipa: '/flɔːr læmp/', zh: '落地灯', ax: 0.83, ay: 0.30, starred: false },
      { id: generateId('lbl'), en: 'steaming mug', ipa: '/ˈstiːmɪŋ mʌɡ/', zh: '冒热气的马克杯', ax: 0.82, ay: 0.61, starred: false },
      { id: generateId('lbl'), en: 'woven rug', ipa: '/ˈwoʊvən rʌɡ/', zh: '编织地毯', ax: 0.52, ay: 0.84, starred: false }
    ],
    cornerImg.width / cornerImg.height
  );

  const now = Date.now();
  return [
    {
      id: 'demo_cafe_desk',
      title: 'Morning Café Desk · 晨间咖啡桌（示范页）',
      sceneTag: 'Café',
      createdAt: now,
      updatedAt: now,
      accent: 'us',
      imageDataUrl: cafeImg.dataUrl,
      imageWidth: cafeImg.width,
      imageHeight: cafeImg.height,
      labels: cafeLabels
    },
    {
      id: 'demo_reading_corner',
      title: 'Sunlit Reading Corner · 窗边阅读角（示范页）',
      sceneTag: 'Home',
      createdAt: now - 3600 * 1000,
      updatedAt: now - 3600 * 1000,
      accent: 'us',
      imageDataUrl: cornerImg.dataUrl,
      imageWidth: cornerImg.width,
      imageHeight: cornerImg.height,
      labels: cornerLabels
    }
  ];
}

export function createDemoAnalysisForPhoto(accent = 'us', density = 6) {
  const pool = [
    { en: 'warm lighting', ipaUs: '/wɔːrm ˈlaɪtɪŋ/', ipaUk: '/wɔːm ˈlaɪtɪŋ/', zh: '暖色灯光', ax: 0.25, ay: 0.24 },
    { en: 'wooden surface', ipaUs: '/ˈwʊdən ˈsɜːrfɪs/', ipaUk: '/ˈwʊdən ˈsɜːfɪs/', zh: '木质台面', ax: 0.48, ay: 0.72 },
    { en: 'everyday object', ipaUs: '/ˈevrideɪ ˈɑːbdʒekt/', ipaUk: '/ˈevrideɪ ˈɒbdʒekt/', zh: '日常物品', ax: 0.62, ay: 0.44 },
    { en: 'soft shadow', ipaUs: '/sɔːft ˈʃædoʊ/', ipaUk: '/sɒft ˈʃædəʊ/', zh: '柔和光影', ax: 0.76, ay: 0.68 },
    { en: 'cozy corner', ipaUs: '/ˈkoʊzi ˈkɔːrnər/', ipaUk: '/ˈkəʊzi ˈkɔːnə/', zh: '温馨角落', ax: 0.30, ay: 0.56 },
    { en: 'clean backdrop', ipaUs: '/kliːn ˈbækdrɑːp/', ipaUk: '/kliːn ˈbækdrɒp/', zh: '简洁背景', ax: 0.74, ay: 0.25 }
  ];

  const count = Math.min(pool.length, Math.max(4, density));
  return {
    title: 'Demo Snapshot · 演示标注页（未填 Key）',
    sceneTag: 'Demo',
    labels: pool.slice(0, count).map((item) => ({
      id: generateId('lbl'),
      en: item.en,
      ipa: accent === 'uk' ? item.ipaUk : item.ipaUs,
      zh: item.zh,
      ax: item.ax,
      ay: item.ay,
      lx: item.ax,
      ly: item.ay,
      starred: false
    }))
  };
}
