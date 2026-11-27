/**
 * SnapLex · Main Application Controller
 * Ties together the Open-Book Field Journal UI, Interactive Photo Canvas,
 * Anti-Overlap Layout, Free Multi-Provider Vision AI, TTS, and PNG Exporter.
 */

import {
  DEFAULT_SETTINGS,
  loadSettings,
  saveSettings,
  getAllPages,
  savePage,
  deletePage,
  bulkPutPages,
  exportBackupJson,
  importBackupJson,
  generateId
} from './db.js';
import { computeAntiOverlapLayout } from './layout.js';
import { speakWord, stopSpeaking } from './tts.js';
import { PROVIDER_PRESETS, compressImageFile, analyzePhotoWithAI, testProviderConnection } from './ai.js';
import { renderAnnotatedImage, createLuminanceSampler } from './canvas.js';
import { createStarterDemoPages } from './demo.js';

// ============================================================================
// Application State
// ============================================================================
const TAG_THEMES = ['auto', 'plain-light', 'plain-dark', 'glass'];
const TAG_THEME_LABELS = {
  auto: '智能配色',
  'plain-light': '纯白字',
  'plain-dark': '纯黑字',
  glass: '毛玻璃'
};

const state = {
  settings: loadSettings(),
  pages: [],
  currentIndex: 0,
  activeLabelId: null,
  showZh: true,
  showGuides: false,
  quizMode: false,
  revealedIds: new Set(),
  tagTheme: 'auto', // 'auto' | 'plain-light' | 'plain-dark' | 'glass'
  luminanceSampler: null,
  addingPinMode: false,
  editingLabelId: null,
  pendingNewPin: null,
  pendingPhoto: null, // { dataUrl, width, height, existingPage } queued while user sets up free API key
  currentExport: null, // { dataUrl, blob, filename }
  uploadDensity: 8,
  uploadAccent: 'us',
  abortController: null,
  playAllRunning: false
};

// ============================================================================
// DOM Elements Cache
// ============================================================================
const $ = (id) => document.getElementById(id);

const els = {
  cameraInput: $('cameraInput'),
  galleryInput: $('galleryInput'),
  backupImportInput: $('backupImportInput'),

  // Top bar
  btnNewSnapTop: $('btnNewSnapTop'),
  btnToc: $('btnToc'),
  btnRandomPage: $('btnRandomPage'),
  btnSettings: $('btnSettings'),
  badgePageCount: $('badgePageCount'),
  apiStatusDot: $('apiStatusDot'),

  // Book & Navigation
  bookSpread: $('bookSpread'),
  btnPrevPageOuter: $('btnPrevPageOuter'),
  btnNextPageOuter: $('btnNextPageOuter'),
  btnPrevPageInline: $('btnPrevPageInline'),
  btnNextPageInline: $('btnNextPageInline'),
  pageIndicator: $('pageIndicator'),
  plateNumber: $('plateNumber'),

  // Mobile bottom bar
  btnMobilePrev: $('btnMobilePrev'),
  btnMobileCamera: $('btnMobileCamera'),
  btnMobileGallery: $('btnMobileGallery'),
  btnMobileExport: $('btnMobileExport'),
  btnMobileNext: $('btnMobileNext'),

  // Left page canvas
  photoStageWrap: $('photoStageWrap'),
  photoStage: $('photoStage'),
  stageImage: $('stageImage'),
  leaderLayer: $('leaderLayer'),
  pinsLayer: $('pinsLayer'),
  tagsLayer: $('tagsLayer'),
  addPinHint: $('addPinHint'),
  btnCancelAddPin: $('btnCancelAddPin'),
  emptyStage: $('emptyStage'),
  btnEmptyUpload: $('btnEmptyUpload'),
  btnToggleZh: $('btnToggleZh'),
  btnToggleGuides: $('btnToggleGuides'),
  btnToggleQuiz: $('btnToggleQuiz'),
  btnToggleTagStyle: $('btnToggleTagStyle'),
  btnAutoLayout: $('btnAutoLayout'),
  btnAddPin: $('btnAddPin'),
  btnReanalyze: $('btnReanalyze'),
  btnExportImage: $('btnExportImage'),

  // Right page meta & vocab
  sceneTagBadge: $('sceneTagBadge'),
  sceneDateText: $('sceneDateText'),
  accentPill: $('accentPill'),
  sceneTitle: $('sceneTitle'),
  btnPlayAll: $('btnPlayAll'),
  btnEditTitle: $('btnEditTitle'),
  btnDeletePage: $('btnDeletePage'),
  vocabList: $('vocabList'),

  // Upload modal
  uploadModal: $('uploadModal'),
  dropZone: $('dropZone'),
  btnChooseCamera: $('btnChooseCamera'),
  btnChooseGallery: $('btnChooseGallery'),
  uploadDensityGroup: $('uploadDensityGroup'),
  uploadAccentGroup: $('uploadAccentGroup'),
  noKeyUploadNotice: $('noKeyUploadNotice'),
  btnGoSettingsFromUpload: $('btnGoSettingsFromUpload'),
  chkAutoExportAfterUpload: $('chkAutoExportAfterUpload'),

  // Loading modal
  loadingModal: $('loadingModal'),
  loadingTitle: $('loadingTitle'),
  loadingSubtitle: $('loadingSubtitle'),
  loadingThumb: $('loadingThumb'),
  btnCancelAnalysis: $('btnCancelAnalysis'),

  // Export modal
  exportModal: $('exportModal'),
  expIncludeZh: $('expIncludeZh'),
  expIncludeCaption: $('expIncludeCaption'),
  expIncludeGuides: $('expIncludeGuides'),
  expTagStyleSelect: $('expTagStyleSelect'),
  exportPreviewImg: $('exportPreviewImg'),
  btnDownloadPng: $('btnDownloadPng'),
  btnShareNative: $('btnShareNative'),

  // TOC modal
  tocModal: $('tocModal'),
  tocPageCount: $('tocPageCount'),
  tocStarCount: $('tocStarCount'),
  tocSearchInput: $('tocSearchInput'),
  tocTagFilter: $('tocTagFilter'),
  tocPagesPanel: $('tocPagesPanel'),
  tocStarredPanel: $('tocStarredPanel'),
  btnExportBackup: $('btnExportBackup'),
  btnImportBackup: $('btnImportBackup'),

  // Settings modal
  settingsModal: $('settingsModal'),
  pendingPhotoNotice: $('pendingPhotoNotice'),
  providerPresetGrid: $('providerPresetGrid'),
  providerGuideBox: $('providerGuideBox'),
  inputApiKey: $('inputApiKey'),
  btnToggleKeyVis: $('btnToggleKeyVis'),
  btnTestKey: $('btnTestKey'),
  testKeyResult: $('testKeyResult'),
  inputModel: $('inputModel'),
  inputBaseUrl: $('inputBaseUrl'),
  selectDefaultAccent: $('selectDefaultAccent'),
  selectDefaultDensity: $('selectDefaultDensity'),
  chkSettingAutoExport: $('chkSettingAutoExport'),
  btnSettingsExportBackup: $('btnSettingsExportBackup'),
  btnSettingsImportBackup: $('btnSettingsImportBackup'),
  btnResetDemos: $('btnResetDemos'),
  btnSaveSettings: $('btnSaveSettings'),

  // Label edit modal
  labelModal: $('labelModal'),
  labelModalTitle: $('labelModalTitle'),
  editLabelEn: $('editLabelEn'),
  editLabelIpa: $('editLabelIpa'),
  editLabelZh: $('editLabelZh'),
  btnDeleteLabelInModal: $('btnDeleteLabelInModal'),
  btnSaveLabelModal: $('btnSaveLabelModal'),

  // Title edit modal
  titleModal: $('titleModal'),
  editSceneTitleInput: $('editSceneTitleInput'),
  editSceneTagInput: $('editSceneTagInput'),
  btnSaveTitleModal: $('btnSaveTitleModal'),

  toastContainer: $('toastContainer')
};

// ============================================================================
// Utilities & Toast
// ============================================================================
function showToast(msg, duration = 2600) {
  const el = document.createElement('div');
  el.className = 'toast';
  el.textContent = msg;
  els.toastContainer.appendChild(el);
  setTimeout(() => {
    el.style.opacity = '0';
    el.style.transition = 'opacity 0.25s ease';
    setTimeout(() => el.remove(), 260);
  }, duration);
}

function openModal(id) {
  const modal = $(id);
  if (modal) modal.classList.remove('hidden');
}

function closeModal(id) {
  const modal = $(id);
  if (modal) modal.classList.add('hidden');
}

function formatDate(ts) {
  const d = new Date(ts || Date.now());
  return `${d.getFullYear()}.${String(d.getMonth() + 1).padStart(2, '0')}.${String(d.getDate()).padStart(2, '0')}`;
}

function getCurrentPage() {
  return state.pages[state.currentIndex] || null;
}

function updateApiStatusIndicator() {
  const ready = Boolean(state.settings.apiKey && state.settings.apiKey.trim());
  els.apiStatusDot.classList.toggle('ready', ready);
  els.apiStatusDot.title = ready
    ? `已配置视觉模型：${state.settings.model}`
    : '未填写 API Key（点击前往免费配置）';
}

// ============================================================================
// Book Rendering & Page Navigation
// ============================================================================
function triggerFlipAnimation(dir) {
  els.bookSpread.classList.remove('flip-next', 'flip-prev');
  // Force reflow
  void els.bookSpread.offsetWidth;
  els.bookSpread.classList.add(dir === 'next' ? 'flip-next' : 'flip-prev');
}

function goToPage(index, flipDir = null) {
  if (!state.pages.length) return;
  const clamped = Math.max(0, Math.min(state.pages.length - 1, index));
  state.currentIndex = clamped;
  state.activeLabelId = null;
  state.revealedIds.clear();
  setAddingPinMode(false);
  stopSpeaking();
  state.playAllRunning = false;
  if (flipDir) triggerFlipAnimation(flipDir);
  renderBook();
}

function renderBook() {
  const total = state.pages.length;
  els.badgePageCount.textContent = String(total);

  const page = getCurrentPage();
  const hasPage = Boolean(page);

  els.photoStage.classList.toggle('hidden', !hasPage);
  els.emptyStage.classList.toggle('hidden', hasPage);

  // Update navigation buttons
  const canPrev = hasPage && state.currentIndex > 0;
  const canNext = hasPage && state.currentIndex < total - 1;
  [els.btnPrevPageOuter, els.btnPrevPageInline, els.btnMobilePrev].forEach((b) => (b.disabled = !canPrev));
  [els.btnNextPageOuter, els.btnNextPageInline, els.btnMobileNext].forEach((b) => (b.disabled = !canNext));
  els.pageIndicator.textContent = hasPage ? `${state.currentIndex + 1} / ${total}` : '0 / 0';
  els.plateNumber.textContent = hasPage
    ? `PAGE ${String(state.currentIndex + 1).padStart(2, '0')}`
    : 'PAGE 00';

  // Quick toggle buttons state
  els.btnToggleZh.classList.toggle('active', state.showZh);
  els.btnToggleGuides.classList.toggle('active', state.showGuides);
  els.btnToggleQuiz.classList.toggle('active', state.quizMode);
  els.btnToggleTagStyle.classList.toggle('active', state.tagTheme !== 'glass');
  els.btnToggleTagStyle.textContent = TAG_THEME_LABELS[state.tagTheme] || '智能配色';
  els.photoStage.classList.remove('theme-auto', 'theme-plain-light', 'theme-plain-dark', 'theme-glass');
  els.photoStage.classList.add(`theme-${state.tagTheme}`);
  els.photoStage.classList.toggle('hide-guides', !state.showGuides);

  if (!hasPage) {
    els.sceneTitle.textContent = '尚未收录实景页';
    els.sceneTagBadge.textContent = 'Empty';
    els.sceneDateText.textContent = '';
    els.accentPill.textContent = state.settings.accent === 'uk' ? 'UK 英式' : 'US 美式';
    els.vocabList.innerHTML = '<div class="toc-empty">点击上方或底部的「拍实景」按钮，开始收藏你的第一页实景英语图鉴吧！</div>';
    return;
  }

  // Right page metadata
  els.sceneTitle.textContent = page.title || 'Daily Scene · 生活实景';
  els.sceneTagBadge.textContent = page.sceneTag || 'Daily';
  els.sceneDateText.textContent = formatDate(page.createdAt);
  els.accentPill.textContent = (page.accent || 'us') === 'uk' ? 'UK 英式' : 'US 美式';

  // Load photo into stage and build fast per-pixel luminance sampler
  if (els.stageImage.src !== page.imageDataUrl) {
    state.luminanceSampler = null;
    els.stageImage.onload = () => {
      state.luminanceSampler = createLuminanceSampler(els.stageImage);
      renderCanvasOverlay();
    };
    els.stageImage.src = page.imageDataUrl;
  } else {
    if (!state.luminanceSampler && els.stageImage.complete && els.stageImage.naturalWidth) {
      state.luminanceSampler = createLuminanceSampler(els.stageImage);
    }
    renderCanvasOverlay();
  }

  renderVocabList();
}

function renderCanvasOverlay() {
  const page = getCurrentPage();
  if (!page) return;

  els.pinsLayer.innerHTML = '';
  els.tagsLayer.innerHTML = '';

  const labels = page.labels || [];
  for (const lbl of labels) {
    // 1. Anchor Pin
    const pin = document.createElement('div');
    pin.className = 'anchor-pin' + (lbl.id === state.activeLabelId ? ' active' : '');
    pin.style.left = `${(lbl.ax * 100).toFixed(3)}%`;
    pin.style.top = `${(lbl.ay * 100).toFixed(3)}%`;
    pin.dataset.id = lbl.id;
    pin.title = lbl.en;
    pin.addEventListener('click', (e) => {
      e.stopPropagation();
      handleSelectAndSpeakLabel(lbl.id);
    });
    els.pinsLayer.appendChild(pin);

    // 2. Draggable Callout Tag — Apple Photos Clean Two-Line Centered Markup
    const isMasked = state.quizMode && !state.revealedIds.has(lbl.id);
    const tag = document.createElement('div');
    tag.className =
      'callout-tag' +
      (lbl.id === state.activeLabelId ? ' active' : '') +
      (isMasked ? ' quiz-masked' : '');
    tag.style.left = `${((lbl.lx ?? lbl.ax) * 100).toFixed(3)}%`;
    tag.style.top = `${((lbl.ly ?? lbl.ay) * 100).toFixed(3)}%`;
    tag.dataset.id = lbl.id;

    // Line 1: English + space + Chinese (matching Apple Photos reference)
    const mainSpan = document.createElement('span');
    mainSpan.className = 'tag-main-line';
    mainSpan.textContent = lbl.en + (state.showZh && lbl.zh ? ` ${lbl.zh}` : '');
    tag.appendChild(mainSpan);

    // Line 2: /IPA/
    if (lbl.ipa) {
      const ipaSpan = document.createElement('span');
      ipaSpan.className = 'tag-ipa-line';
      ipaSpan.textContent = lbl.ipa;
      tag.appendChild(ipaSpan);
    }

    attachTagDragAndTap(tag, lbl);
    els.tagsLayer.appendChild(tag);
  }

  // Clamp tag DOM positions gently to stay inside stage bounds without drifting far from objects
  clampTagsToStageBounds();
  applyAdaptiveTagTones();
  renderLeaderLines();
}

function updateSingleTagTone(tagEl) {
  if (!tagEl || !state.luminanceSampler) return;
  const stageW = els.photoStage.clientWidth;
  const stageH = els.photoStage.clientHeight;
  if (!stageW || !stageH) return;

  const nx = (parseFloat(tagEl.style.left) || 50) / 100;
  const ny = (parseFloat(tagEl.style.top) || 50) / 100;
  const nw = Math.max(0.08, tagEl.offsetWidth / stageW);
  const nh = Math.max(0.04, tagEl.offsetHeight / stageH);
  const { tone, midTone } = state.luminanceSampler.sampleTone(nx, ny, nw, nh);

  tagEl.classList.toggle('tone-dark', tone === 'dark');
  tagEl.classList.toggle('tone-light', tone !== 'dark');
  tagEl.classList.toggle('tone-mid', midTone);
}

function applyAdaptiveTagTones() {
  if (!state.luminanceSampler && els.stageImage.complete && els.stageImage.naturalWidth) {
    state.luminanceSampler = createLuminanceSampler(els.stageImage);
  }
  const tags = els.tagsLayer.querySelectorAll('.callout-tag');
  for (const tagEl of tags) {
    updateSingleTagTone(tagEl);
  }
}

function clampTagsToStageBounds() {
  const stageW = els.photoStage.clientWidth;
  const stageH = els.photoStage.clientHeight;
  if (!stageW || !stageH) return;

  const pad = 4;
  const tags = Array.from(els.tagsLayer.querySelectorAll('.callout-tag'));
  const boxes = tags.map((el) => {
    const w = el.offsetWidth;
    const h = el.offsetHeight;
    let cx = (parseFloat(el.style.left) / 100) * stageW;
    let cy = (parseFloat(el.style.top) / 100) * stageH;
    const origX = cx;
    const origY = cy;
    cx = Math.max(w / 2 + pad, Math.min(stageW - w / 2 - pad, cx));
    cy = Math.max(h / 2 + pad, Math.min(stageH - h / 2 - pad, cy));
    return { el, cx, cy, origX, origY, w, h };
  });

  // Minimal pixel-space repulsion so tags stay tightly anchored on their objects
  const gap = 2;
  for (let iter = 0; iter < 10; iter++) {
    for (let i = 0; i < boxes.length; i++) {
      for (let j = i + 1; j < boxes.length; j++) {
        const a = boxes[i];
        const b = boxes[j];
        const dx = b.cx - a.cx;
        const dy = b.cy - a.cy;
        const ox = (a.w + b.w) / 2 + gap - Math.abs(dx);
        const oy = (a.h + b.h) / 2 + gap - Math.abs(dy);
        if (ox > 0 && oy > 0) {
          if (oy <= ox * 1.2) {
            const s = dy >= 0 ? 1 : -1;
            a.cy -= s * oy * 0.52;
            b.cy += s * oy * 0.52;
          } else {
            const s = dx >= 0 ? 1 : -1;
            a.cx -= s * ox * 0.52;
            b.cx += s * ox * 0.52;
          }
        }
      }
    }
    for (const b of boxes) {
      b.cx = Math.max(b.w / 2 + pad, Math.min(stageW - b.w / 2 - pad, b.cx));
      b.cy = Math.max(b.h / 2 + pad, Math.min(stageH - b.h / 2 - pad, b.cy));
    }
  }

  for (const b of boxes) {
    b.el.style.left = `${((b.cx / stageW) * 100).toFixed(3)}%`;
    b.el.style.top = `${((b.cy / stageH) * 100).toFixed(3)}%`;
  }
}

function clipSegmentToRectEdge(ax, ay, cx, cy, halfW, halfH, pad = 4) {
  const dx = ax - cx;
  const dy = ay - cy;
  const hw = halfW + pad;
  const hh = halfH + pad;
  if (Math.abs(dx) <= hw && Math.abs(dy) <= hh) return null;
  const tx = dx !== 0 ? hw / Math.abs(dx) : Infinity;
  const ty = dy !== 0 ? hh / Math.abs(dy) : Infinity;
  const t = Math.min(tx, ty);
  return { ex: cx + dx * t, ey: cy + dy * t };
}

function renderLeaderLines() {
  const page = getCurrentPage();
  if (!page) return;
  const w = els.photoStage.clientWidth || 100;
  const h = els.photoStage.clientHeight || 100;
  els.leaderLayer.setAttribute('viewBox', `0 0 ${w} ${h}`);
  els.leaderLayer.innerHTML = '';

  const isPlainLight = state.tagTheme === 'plain-light';
  const isPlainDark = state.tagTheme === 'plain-dark';

  for (const lbl of page.labels || []) {
    const tagEl = els.tagsLayer.querySelector(`.callout-tag[data-id="${lbl.id}"]`);
    const x1 = lbl.ax * w;
    const y1 = lbl.ay * h;
    const cx = tagEl ? (parseFloat(tagEl.style.left) / 100) * w : (lbl.lx ?? lbl.ax) * w;
    const cy = tagEl ? (parseFloat(tagEl.style.top) / 100) * h : (lbl.ly ?? lbl.ay) * h;

    let x2 = cx;
    let y2 = cy;
    if (tagEl && tagEl.offsetWidth && tagEl.offsetHeight) {
      const clipped = clipSegmentToRectEdge(x1, y1, cx, cy, tagEl.offsetWidth / 2, tagEl.offsetHeight / 2, 4);
      if (!clipped) continue;
      x2 = clipped.ex;
      y2 = clipped.ey;
    }

    // Halo stroke
    const halo = document.createElementNS('http://www.w3.org/2000/svg', 'line');
    halo.setAttribute('x1', x1);
    halo.setAttribute('y1', y1);
    halo.setAttribute('x2', x2);
    halo.setAttribute('y2', y2);
    halo.setAttribute(
      'stroke',
      isPlainLight ? 'rgba(0, 0, 0, 0.58)' : 'rgba(255, 253, 249, 0.92)'
    );
    halo.setAttribute('stroke-width', '3.2');
    halo.setAttribute('stroke-linecap', 'round');
    els.leaderLayer.appendChild(halo);

    // Accent stroke
    const line = document.createElementNS('http://www.w3.org/2000/svg', 'line');
    line.setAttribute('x1', x1);
    line.setAttribute('y1', y1);
    line.setAttribute('x2', x2);
    line.setAttribute('y2', y2);
    line.setAttribute(
      'stroke',
      lbl.id === state.activeLabelId
        ? '#FFE9A8'
        : isPlainLight
          ? '#FFFFFF'
          : isPlainDark
            ? '#1F4E37'
            : '#C2593F'
    );
    line.setAttribute('stroke-width', lbl.id === state.activeLabelId ? '2.2' : '1.6');
    line.setAttribute('stroke-linecap', 'round');
    els.leaderLayer.appendChild(line);
  }
}

function attachTagDragAndTap(tagEl, label) {
  let pointerId = null;
  let startClientX = 0;
  let startClientY = 0;
  let startLx = label.lx ?? label.ax;
  let startLy = label.ly ?? label.ay;
  let moved = false;

  tagEl.addEventListener('pointerdown', (e) => {
    if (state.addingPinMode) return;
    e.stopPropagation();
    pointerId = e.pointerId;
    startClientX = e.clientX;
    startClientY = e.clientY;
    startLx = label.lx ?? label.ax;
    startLy = label.ly ?? label.ay;
    moved = false;
    tagEl.setPointerCapture(pointerId);
  });

  tagEl.addEventListener('pointermove', (e) => {
    if (pointerId !== e.pointerId) return;
    const dx = e.clientX - startClientX;
    const dy = e.clientY - startClientY;
    if (!moved && Math.hypot(dx, dy) > 5) {
      moved = true;
      tagEl.classList.add('dragging');
      els.photoStage.classList.add('is-dragging');
    }
    if (!moved) return;

    const rect = els.photoStage.getBoundingClientRect();
    if (!rect.width || !rect.height) return;

    const nextLx = Math.max(0.06, Math.min(0.94, startLx + dx / rect.width));
    const nextLy = Math.max(0.06, Math.min(0.94, startLy + dy / rect.height));
    label.lx = Number(nextLx.toFixed(4));
    label.ly = Number(nextLy.toFixed(4));
    tagEl.style.left = `${(label.lx * 100).toFixed(3)}%`;
    tagEl.style.top = `${(label.ly * 100).toFixed(3)}%`;
    updateSingleTagTone(tagEl);
    renderLeaderLines();
  });

  const endPointer = async (e) => {
    if (pointerId !== e.pointerId) return;
    try {
      tagEl.releasePointerCapture(pointerId);
    } catch {
      // ignore
    }
    pointerId = null;
    tagEl.classList.remove('dragging');
    els.photoStage.classList.remove('is-dragging');

    if (moved) {
      const page = getCurrentPage();
      if (page) await savePage(page);
    } else {
      handleSelectAndSpeakLabel(label.id);
    }
  };

  tagEl.addEventListener('pointerup', endPointer);
  tagEl.addEventListener('pointercancel', endPointer);
  tagEl.addEventListener('dblclick', (e) => {
    e.stopPropagation();
    openLabelEditor(label.id);
  });
}

function renderVocabList() {
  const page = getCurrentPage();
  if (!page) return;

  const labels = page.labels || [];
  if (!labels.length) {
    els.vocabList.innerHTML = '<div class="toc-empty">这一页还没有词条，点左下角「＋ 补标」可手动添加。</div>';
    return;
  }

  els.vocabList.innerHTML = '';
  labels.forEach((lbl, i) => {
    const isMasked = state.quizMode && !state.revealedIds.has(lbl.id);
    const card = document.createElement('div');
    card.className =
      'vocab-card' +
      (lbl.id === state.activeLabelId ? ' active' : '') +
      (isMasked ? ' quiz-hidden' : '');
    card.dataset.id = lbl.id;

    card.innerHTML = `
      <div class="vocab-card-main">
        <span class="vocab-index">${i + 1}</span>
        <div class="vocab-text">
          <div class="vocab-en-line">
            <span class="vocab-en"></span>
            <span class="vocab-ipa"></span>
          </div>
          <div class="vocab-zh"></div>
        </div>
      </div>
      <div class="vocab-card-actions">
        <button class="mini-action-btn btn-speak" title="朗读（常速）">🔊</button>
        <button class="mini-action-btn btn-slow" title="慢速跟读">🐢</button>
        <button class="mini-action-btn btn-star ${lbl.starred ? 'starred' : ''}" title="${lbl.starred ? '取消收藏' : '加入生词本'}">${lbl.starred ? '★' : '☆'}</button>
        <button class="mini-action-btn btn-edit" title="编辑词条">✏️</button>
      </div>
    `;

    card.querySelector('.vocab-en').textContent = lbl.en;
    card.querySelector('.vocab-ipa').textContent = lbl.ipa || '';
    const zhEl = card.querySelector('.vocab-zh');
    zhEl.textContent = lbl.zh || '';
    zhEl.classList.toggle('hidden', !state.showZh && !isMasked);

    card.addEventListener('click', () => handleSelectAndSpeakLabel(lbl.id));

    card.querySelector('.btn-speak').addEventListener('click', (e) => {
      e.stopPropagation();
      handleSelectAndSpeakLabel(lbl.id, false);
    });

    card.querySelector('.btn-slow').addEventListener('click', (e) => {
      e.stopPropagation();
      handleSelectAndSpeakLabel(lbl.id, true);
    });

    card.querySelector('.btn-star').addEventListener('click', async (e) => {
      e.stopPropagation();
      lbl.starred = !lbl.starred;
      await savePage(page);
      renderVocabList();
      showToast(lbl.starred ? `★ 已收藏「${lbl.en}」到生词本` : `已取消收藏「${lbl.en}」`);
    });

    card.querySelector('.btn-edit').addEventListener('click', (e) => {
      e.stopPropagation();
      openLabelEditor(lbl.id);
    });

    els.vocabList.appendChild(card);
  });
}

async function handleSelectAndSpeakLabel(labelId, slow = false) {
  const page = getCurrentPage();
  if (!page) return;
  const lbl = page.labels.find((x) => x.id === labelId);
  if (!lbl) return;

  state.activeLabelId = labelId;
  if (state.quizMode) {
    state.revealedIds.add(labelId);
  }
  renderCanvasOverlay();
  renderVocabList();

  // Scroll matching vocab card into view smoothly
  const activeCard = els.vocabList.querySelector(`.vocab-card[data-id="${labelId}"]`);
  if (activeCard) {
    activeCard.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
  }

  await speakWord(lbl.en, page.accent || state.settings.accent || 'us', slow);
}

// ============================================================================
// Manual Add-Pin & Label Editing
// ============================================================================
function setAddingPinMode(enabled) {
  state.addingPinMode = enabled;
  els.photoStage.classList.toggle('adding-pin', enabled);
  els.addPinHint.classList.toggle('hidden', !enabled);
  els.btnAddPin.classList.toggle('active', enabled);
}

function openLabelEditor(labelId, newPinCoords = null) {
  const page = getCurrentPage();
  if (!page) return;

  state.editingLabelId = labelId;
  state.pendingNewPin = newPinCoords;

  if (labelId) {
    const lbl = page.labels.find((x) => x.id === labelId);
    if (!lbl) return;
    els.labelModalTitle.textContent = '✏️ 编辑词条标注';
    els.editLabelEn.value = lbl.en || '';
    els.editLabelIpa.value = lbl.ipa || '';
    els.editLabelZh.value = lbl.zh || '';
    els.btnDeleteLabelInModal.classList.remove('hidden');
  } else {
    els.labelModalTitle.textContent = '＋ 手动补充词条';
    els.editLabelEn.value = '';
    els.editLabelIpa.value = '';
    els.editLabelZh.value = '';
    els.btnDeleteLabelInModal.classList.add('hidden');
  }

  openModal('labelModal');
  setTimeout(() => els.editLabelEn.focus(), 60);
}

async function handleSaveLabelModal() {
  const page = getCurrentPage();
  if (!page) return;

  const en = els.editLabelEn.value.trim();
  let ipa = els.editLabelIpa.value.trim();
  const zh = els.editLabelZh.value.trim();

  if (!en) {
    showToast('请至少填写英文单词或词组');
    els.editLabelEn.focus();
    return;
  }
  if (ipa && !ipa.startsWith('/') && !ipa.startsWith('[')) {
    ipa = `/${ipa}/`;
  }

  if (state.editingLabelId) {
    const lbl = page.labels.find((x) => x.id === state.editingLabelId);
    if (lbl) {
      lbl.en = en;
      lbl.ipa = ipa;
      lbl.zh = zh;
    }
  } else if (state.pendingNewPin) {
    const { ax, ay } = state.pendingNewPin;
    const newLbl = {
      id: generateId('lbl'),
      en,
      ipa: ipa || '',
      zh,
      ax,
      ay,
      lx: Math.min(0.88, Math.max(0.12, ax + (ax < 0.5 ? 0.12 : -0.12))),
      ly: Math.min(0.88, Math.max(0.12, ay - 0.08)),
      starred: false
    };
    page.labels.push(newLbl);
    state.activeLabelId = newLbl.id;
  }

  await savePage(page);
  closeModal('labelModal');
  setAddingPinMode(false);
  renderBook();
  showToast('词条已更新');
}

async function handleDeleteLabelInModal() {
  const page = getCurrentPage();
  if (!page || !state.editingLabelId) return;
  page.labels = page.labels.filter((x) => x.id !== state.editingLabelId);
  await savePage(page);
  closeModal('labelModal');
  renderBook();
  showToast('已删除该词条');
}

// ============================================================================
// Upload & Vision AI Pipeline
// ============================================================================
function openUploadModal() {
  state.uploadDensity = state.settings.density || 8;
  state.uploadAccent = state.settings.accent || 'us';
  els.chkAutoExportAfterUpload.checked = Boolean(state.settings.autoExport);

  // Sync segmented UI
  els.uploadDensityGroup.querySelectorAll('button').forEach((btn) => {
    btn.classList.toggle('active', Number(btn.dataset.density) === state.uploadDensity);
  });
  els.uploadAccentGroup.querySelectorAll('button').forEach((btn) => {
    btn.classList.toggle('active', btn.dataset.accent === state.uploadAccent);
  });

  const hasKey = Boolean(state.settings.apiKey && state.settings.apiKey.trim());
  els.noKeyUploadNotice.classList.toggle('hidden', hasKey);

  openModal('uploadModal');
}

async function processUploadedFile(file) {
  if (!file) return;
  closeModal('uploadModal');

  let compressed;
  try {
    els.loadingTitle.textContent = '正在准备照片…';
    els.loadingSubtitle.textContent = '自动压缩与校正画幅，确保清晰且极速上传';
    els.loadingThumb.src = '';
    openModal('loadingModal');

    compressed = await compressImageFile(file, 1440);
    els.loadingThumb.src = compressed.dataUrl;
  } catch (err) {
    closeModal('loadingModal');
    showToast(err.message || '图片处理失败', 3500);
    return;
  }

  await runVisionAnalysisAndSave({
    dataUrl: compressed.dataUrl,
    width: compressed.width,
    height: compressed.height,
    existingPage: null
  });
}

async function runVisionAnalysisAndSave({ dataUrl, width, height, existingPage }) {
  const density = state.uploadDensity || state.settings.density || 8;
  const accent = state.uploadAccent || state.settings.accent || 'us';
  const hasKey = Boolean(state.settings.apiKey && state.settings.apiKey.trim());

  // Never stamp fake placeholder words onto a user's real photo!
  // Queue their photo and open the 1-minute free API Key setup directly.
  if (!hasKey) {
    closeModal('loadingModal');
    state.pendingPhoto = { dataUrl, width, height, existingPage };
    openSettingsModal();
    showToast('请先填入免费 API Key，保存后立即识别你的这张照片', 3600);
    return;
  }

  els.loadingThumb.src = dataUrl;
  openModal('loadingModal');

  let result;
  els.loadingTitle.textContent = '正在识别你照片里的真实物品…';
  els.loadingSubtitle.textContent = `使用 ${state.settings.model} 识别物体、生成${accent === 'uk' ? '英式' : '美式'}音标并智能排布`;
  state.abortController = new AbortController();
  try {
    result = await analyzePhotoWithAI(dataUrl, state.settings, {
      density,
      accent,
      signal: state.abortController.signal
    });
    if (result.resolvedModel && result.resolvedModel !== state.settings.model) {
      state.settings = saveSettings({ ...state.settings, model: result.resolvedModel });
      updateApiStatusIndicator();
    }
  } catch (err) {
    closeModal('loadingModal');
    if (err.name === 'AbortError') {
      showToast('已取消识别');
    } else {
      showToast(err.message || '视觉识别失败', 5000);
    }
    return;
  } finally {
    state.abortController = null;
  }

  const aspect = width && height ? width / height : 1.33;
  const laidOutLabels = computeAntiOverlapLayout(result.labels, aspect, { showZh: state.showZh });

  let page;
  if (existingPage) {
    page = {
      ...existingPage,
      title: result.title,
      sceneTag: result.sceneTag,
      accent,
      labels: laidOutLabels
    };
    await savePage(page);
    const idx = state.pages.findIndex((p) => p.id === page.id);
    if (idx !== -1) state.pages[idx] = page;
  } else {
    const now = Date.now();
    page = {
      id: generateId('page'),
      title: result.title,
      sceneTag: result.sceneTag,
      createdAt: now,
      updatedAt: now,
      accent,
      imageDataUrl: dataUrl,
      imageWidth: width,
      imageHeight: height,
      labels: laidOutLabels
    };
    await savePage(page);
    state.pages.unshift(page);
    state.currentIndex = 0;
  }

  closeModal('loadingModal');
  renderBook();
  showToast(`✨ 已识别 ${laidOutLabels.length} 个实景词条并收入图鉴`, 3200);

  // If Direct Export Mode is checked, immediately open the ready-to-save PNG modal!
  if (els.chkAutoExportAfterUpload.checked || state.settings.autoExport) {
    await openExportPreviewModal();
  }
}

// ============================================================================
// High-Res PNG Export (Interactive + Direct Save Compatible)
// ============================================================================
async function refreshExportPreview() {
  const page = getCurrentPage();
  if (!page) return;
  els.exportPreviewImg.style.opacity = '0.45';
  try {
    const { dataUrl, blob } = await renderAnnotatedImage(page, {
      showZh: els.expIncludeZh.checked,
      includeCaption: els.expIncludeCaption.checked,
      includeGuides: els.expIncludeGuides.checked,
      tagStyle: els.expTagStyleSelect.value || 'plain-light'
    });
    const safeName = (page.sceneTag || 'scene').replace(/[^a-zA-Z0-9_-]/g, '');
    state.currentExport = {
      dataUrl,
      blob,
      filename: `SnapLex-${safeName}-${formatDate(page.createdAt).replace(/\./g, '')}.png`
    };
    els.exportPreviewImg.src = dataUrl;
  } catch (err) {
    showToast(err.message || '生成成品图失败');
  } finally {
    els.exportPreviewImg.style.opacity = '1';
  }
}

async function openExportPreviewModal() {
  const page = getCurrentPage();
  if (!page) {
    showToast('当前没有可导出的图鉴页');
    return;
  }
  els.expIncludeZh.checked = state.showZh;
  els.expIncludeGuides.checked = state.showGuides;
  els.expTagStyleSelect.value = state.tagTheme || 'plain-light';

  // Detect Web Share Level 2 file support (handy on mobile iOS/Android)
  const canShareFiles = Boolean(navigator.canShare && typeof File !== 'undefined');
  els.btnShareNative.classList.toggle('hidden', !canShareFiles);

  openModal('exportModal');
  await refreshExportPreview();
}

function handleDownloadPng() {
  if (!state.currentExport) return;
  const link = document.createElement('a');
  link.href = state.currentExport.dataUrl;
  link.download = state.currentExport.filename;
  document.body.appendChild(link);
  link.click();
  link.remove();
  showToast('已开始下载高清标注 PNG');
}

async function handleNativeSharePng() {
  if (!state.currentExport || !state.currentExport.blob) return;
  try {
    const file = new File([state.currentExport.blob], state.currentExport.filename, { type: 'image/png' });
    if (navigator.canShare && navigator.canShare({ files: [file] })) {
      await navigator.share({
        title: 'SnapLex 实景英语图鉴',
        files: [file]
      });
    } else {
      handleDownloadPng();
    }
  } catch (err) {
    if (err.name !== 'AbortError') {
      handleDownloadPng();
    }
  }
}

// ============================================================================
// Table of Contents & Starred Vocabulary Book
// ============================================================================
let activeTocTab = 'pages';

function openTocModal() {
  els.tocSearchInput.value = '';
  populateTocTagFilter();
  renderTocContents();
  openModal('tocModal');
}

function populateTocTagFilter() {
  const tags = Array.from(new Set(state.pages.map((p) => p.sceneTag || 'Daily'))).sort();
  els.tocTagFilter.innerHTML = '<option value="all">全部场景</option>';
  for (const t of tags) {
    const opt = document.createElement('option');
    opt.value = t;
    opt.textContent = t;
    els.tocTagFilter.appendChild(opt);
  }
}

function renderTocContents() {
  const q = els.tocSearchInput.value.trim().toLowerCase();
  const tagFilter = els.tocTagFilter.value;

  const allStarred = [];
  state.pages.forEach((p, pageIdx) => {
    (p.labels || []).forEach((lbl) => {
      if (lbl.starred) {
        allStarred.push({ lbl, page: p, pageIdx });
      }
    });
  });

  els.tocPageCount.textContent = String(state.pages.length);
  els.tocStarCount.textContent = String(allStarred.length);

  // Render Pages Grid
  const filteredPages = state.pages
    .map((p, idx) => ({ page: p, idx }))
    .filter(({ page }) => {
      if (tagFilter !== 'all' && (page.sceneTag || 'Daily') !== tagFilter) return false;
      if (!q) return true;
      const inTitle = (page.title || '').toLowerCase().includes(q) || (page.sceneTag || '').toLowerCase().includes(q);
      const inLabels = (page.labels || []).some(
        (l) => (l.en || '').toLowerCase().includes(q) || (l.zh || '').toLowerCase().includes(q)
      );
      return inTitle || inLabels;
    });

  if (!filteredPages.length) {
    els.tocPagesPanel.innerHTML = '<div class="toc-empty">没有找到匹配的图鉴页</div>';
  } else {
    els.tocPagesPanel.innerHTML = '';
    for (const { page, idx } of filteredPages) {
      const card = document.createElement('div');
      card.className = 'toc-page-card' + (idx === state.currentIndex ? ' current' : '');
      card.innerHTML = `
        <div class="toc-thumb">
          <img src="${page.imageDataUrl}" alt="" loading="lazy" />
          <span class="toc-thumb-badge">${page.sceneTag || 'Daily'}</span>
        </div>
        <div class="toc-card-info">
          <div class="toc-card-title"></div>
          <div class="toc-card-meta">
            <span>${(page.labels || []).length} 词</span>
            <span>${formatDate(page.createdAt)}</span>
          </div>
        </div>
      `;
      card.querySelector('.toc-card-title').textContent = page.title || '生活实景';
      card.addEventListener('click', () => {
        closeModal('tocModal');
        goToPage(idx, idx > state.currentIndex ? 'next' : 'prev');
      });
      els.tocPagesPanel.appendChild(card);
    }
  }

  // Render Starred Vocab
  const filteredStars = allStarred.filter(({ lbl, page }) => {
    if (tagFilter !== 'all' && (page.sceneTag || 'Daily') !== tagFilter) return false;
    if (!q) return true;
    return (
      (lbl.en || '').toLowerCase().includes(q) ||
      (lbl.zh || '').toLowerCase().includes(q) ||
      (page.title || '').toLowerCase().includes(q)
    );
  });

  if (!filteredStars.length) {
    els.tocStarredPanel.innerHTML =
      '<div class="toc-empty">还没有收藏的生词。在任意图鉴右页点击 ☆ 即可收入生词本！</div>';
  } else {
    els.tocStarredPanel.innerHTML = '';
    for (const { lbl, page, pageIdx } of filteredStars) {
      const row = document.createElement('div');
      row.className = 'starred-item';
      row.innerHTML = `
        <div class="vocab-text">
          <div class="vocab-en-line">
            <span class="vocab-en"></span>
            <span class="vocab-ipa"></span>
          </div>
          <div class="vocab-zh"></div>
        </div>
        <div class="vocab-card-actions">
          <button class="mini-action-btn btn-star-speak" title="朗读">🔊</button>
          <button class="mini-action-btn btn-star-slow" title="慢速跟读">🐢</button>
          <button class="starred-source-link">回看原图 →</button>
        </div>
      `;
      row.querySelector('.vocab-en').textContent = lbl.en;
      row.querySelector('.vocab-ipa').textContent = lbl.ipa || '';
      row.querySelector('.vocab-zh').textContent = lbl.zh || '';
      row.querySelector('.btn-star-speak').addEventListener('click', () => {
        speakWord(lbl.en, page.accent || 'us', false);
      });
      row.querySelector('.btn-star-slow').addEventListener('click', () => {
        speakWord(lbl.en, page.accent || 'us', true);
      });
      row.querySelector('.starred-source-link').addEventListener('click', () => {
        closeModal('tocModal');
        goToPage(pageIdx);
        setTimeout(() => handleSelectAndSpeakLabel(lbl.id), 150);
      });
      els.tocStarredPanel.appendChild(row);
    }
  }

  els.tocPagesPanel.classList.toggle('hidden', activeTocTab !== 'pages');
  els.tocStarredPanel.classList.toggle('hidden', activeTocTab !== 'starred');
}

// ============================================================================
// Settings & Backup
// ============================================================================
function selectProviderPresetUI(providerId, overwriteFields = false) {
  const preset = PROVIDER_PRESETS[providerId] || PROVIDER_PRESETS.custom;
  els.providerPresetGrid.querySelectorAll('.preset-card').forEach((card) => {
    card.classList.toggle('active', card.dataset.provider === providerId);
  });
  els.providerGuideBox.innerHTML = preset.guideHtml;
  if (overwriteFields && providerId !== 'custom') {
    els.inputBaseUrl.value = preset.baseUrl;
    els.inputModel.value = preset.model;
  }
}

function openSettingsModal() {
  const s = state.settings;
  selectProviderPresetUI(s.provider || 'zhipu', false);
  els.inputApiKey.value = s.apiKey || '';
  els.inputApiKey.type = 'password';
  els.btnToggleKeyVis.textContent = '显示';
  els.inputModel.value = s.model || '';
  els.inputBaseUrl.value = s.baseUrl || '';
  els.selectDefaultAccent.value = s.accent || 'us';
  els.selectDefaultDensity.value = String(s.density || 8);
  els.chkSettingAutoExport.checked = Boolean(s.autoExport);

  const hasPending = Boolean(state.pendingPhoto);
  els.pendingPhotoNotice.classList.toggle('hidden', !hasPending);
  els.btnSaveSettings.textContent = hasPending ? '保存并立即识别照片' : '保存设置';
  els.testKeyResult.classList.add('hidden');
  els.testKeyResult.textContent = '';

  openModal('settingsModal');
}

async function handleSaveSettings() {
  const activeCard = els.providerPresetGrid.querySelector('.preset-card.active');
  const provider = activeCard ? activeCard.dataset.provider : 'zhipu';
  state.settings = saveSettings({
    ...state.settings,
    provider,
    apiKey: els.inputApiKey.value.trim(),
    model: els.inputModel.value.trim() || PROVIDER_PRESETS[provider]?.model || '',
    baseUrl: els.inputBaseUrl.value.trim() || PROVIDER_PRESETS[provider]?.baseUrl || '',
    accent: els.selectDefaultAccent.value,
    density: Number(els.selectDefaultDensity.value) || 8,
    autoExport: els.chkSettingAutoExport.checked
  });
  updateApiStatusIndicator();
  closeModal('settingsModal');

  if (state.pendingPhoto && state.settings.apiKey) {
    const queued = state.pendingPhoto;
    state.pendingPhoto = null;
    await runVisionAnalysisAndSave(queued);
    return;
  }

  state.pendingPhoto = null;
  // If user is currently viewing an old "Demo Snapshot · 演示标注页（未填 Key）" page and just saved a real Key,
  // automatically re-analyze this photo for real right away!
  const curPage = getCurrentPage();
  if (
    state.settings.apiKey &&
    curPage &&
    ((curPage.title || '').includes('未填 Key') || (curPage.title || '').includes('Demo Snapshot'))
  ) {
    await runVisionAnalysisAndSave({
      dataUrl: curPage.imageDataUrl,
      width: curPage.imageWidth,
      height: curPage.imageHeight,
      existingPage: curPage
    });
  } else {
    showToast('设置已保存');
  }
}

async function handleExportBackup() {
  try {
    const json = await exportBackupJson();
    const blob = new Blob([json], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `SnapLex-Backup-${formatDate(Date.now()).replace(/\./g, '')}.json`;
    document.body.appendChild(a);
    a.click();
    a.remove();
    URL.revokeObjectURL(url);
    showToast('已导出全部图鉴备份文件');
  } catch (err) {
    showToast(err.message || '导出备份失败');
  }
}

async function handleImportBackupFile(file) {
  if (!file) return;
  try {
    const text = await file.text();
    const count = await importBackupJson(text);
    state.pages = await getAllPages();
    state.currentIndex = 0;
    renderBook();
    if (!els.tocModal.classList.contains('hidden')) {
      populateTocTagFilter();
      renderTocContents();
    }
    showToast(`成功导入 ${count} 页实景图鉴！`);
  } catch (err) {
    showToast(err.message || '导入备份失败', 3600);
  }
}

// ============================================================================
// Event Wiring
// ============================================================================
function bindEvents() {
  // Close modals via [data-close] or backdrop click
  document.querySelectorAll('[data-close]').forEach((btn) => {
    btn.addEventListener('click', () => closeModal(btn.dataset.close));
  });
  document.querySelectorAll('.modal-backdrop').forEach((backdrop) => {
    backdrop.addEventListener('click', (e) => {
      if (e.target === backdrop && backdrop.id !== 'loadingModal') {
        backdrop.classList.add('hidden');
      }
    });
  });

  // Top bar & empty actions
  els.btnNewSnapTop.addEventListener('click', openUploadModal);
  els.btnEmptyUpload.addEventListener('click', openUploadModal);
  els.btnToc.addEventListener('click', openTocModal);
  els.btnSettings.addEventListener('click', openSettingsModal);

  els.btnRandomPage.addEventListener('click', () => {
    if (state.pages.length <= 1) {
      showToast('目前图鉴页数还不多，再拍几张就能随机抽页复习啦');
      return;
    }
    let nextIdx = state.currentIndex;
    while (nextIdx === state.currentIndex) {
      nextIdx = Math.floor(Math.random() * state.pages.length);
    }
    goToPage(nextIdx, nextIdx > state.currentIndex ? 'next' : 'prev');
    showToast('🎲 已随机翻开一页复习');
  });

  // Paging
  const prevHandler = () => {
    if (state.currentIndex > 0) goToPage(state.currentIndex - 1, 'prev');
  };
  const nextHandler = () => {
    if (state.currentIndex < state.pages.length - 1) goToPage(state.currentIndex + 1, 'next');
  };
  els.btnPrevPageOuter.addEventListener('click', prevHandler);
  els.btnNextPageOuter.addEventListener('click', nextHandler);
  els.btnPrevPageInline.addEventListener('click', prevHandler);
  els.btnNextPageInline.addEventListener('click', nextHandler);
  els.btnMobilePrev.addEventListener('click', prevHandler);
  els.btnMobileNext.addEventListener('click', nextHandler);

  // Keyboard arrows
  document.addEventListener('keydown', (e) => {
    if (e.target.tagName === 'INPUT' || e.target.tagName === 'TEXTAREA') return;
    const anyModalOpen = Array.from(document.querySelectorAll('.modal-backdrop')).some(
      (m) => !m.classList.contains('hidden')
    );
    if (anyModalOpen) {
      if (e.key === 'Escape') {
        document.querySelectorAll('.modal-backdrop:not(#loadingModal)').forEach((m) => m.classList.add('hidden'));
      }
      return;
    }
    if (e.key === 'ArrowLeft') prevHandler();
    if (e.key === 'ArrowRight') nextHandler();
  });

  // Mobile sticky bottom camera/gallery/export
  els.btnMobileCamera.addEventListener('click', () => {
    els.cameraInput.value = '';
    els.cameraInput.click();
  });
  els.btnMobileGallery.addEventListener('click', () => {
    els.galleryInput.value = '';
    els.galleryInput.click();
  });
  els.btnMobileExport.addEventListener('click', openExportPreviewModal);

  // Upload modal buttons & drag-drop
  els.btnChooseCamera.addEventListener('click', () => {
    els.cameraInput.value = '';
    els.cameraInput.click();
  });
  els.btnChooseGallery.addEventListener('click', () => {
    els.galleryInput.value = '';
    els.galleryInput.click();
  });
  els.cameraInput.addEventListener('change', (e) => processUploadedFile(e.target.files?.[0]));
  els.galleryInput.addEventListener('change', (e) => processUploadedFile(e.target.files?.[0]));

  els.dropZone.addEventListener('dragover', (e) => {
    e.preventDefault();
    els.dropZone.classList.add('drag-over');
  });
  els.dropZone.addEventListener('dragleave', () => els.dropZone.classList.remove('drag-over'));
  els.dropZone.addEventListener('drop', (e) => {
    e.preventDefault();
    els.dropZone.classList.remove('drag-over');
    const file = e.dataTransfer?.files?.[0];
    if (file && file.type.startsWith('image/')) {
      processUploadedFile(file);
    }
  });

  // Also allow pasting screenshots directly on desktop!
  window.addEventListener('paste', (e) => {
    const items = e.clipboardData?.items || [];
    for (const item of items) {
      if (item.type.startsWith('image/')) {
        const file = item.getAsFile();
        if (file) {
          processUploadedFile(file);
          break;
        }
      }
    }
  });

  els.uploadDensityGroup.querySelectorAll('button').forEach((btn) => {
    btn.addEventListener('click', () => {
      state.uploadDensity = Number(btn.dataset.density);
      els.uploadDensityGroup.querySelectorAll('button').forEach((b) => b.classList.toggle('active', b === btn));
    });
  });

  els.uploadAccentGroup.querySelectorAll('button').forEach((btn) => {
    btn.addEventListener('click', () => {
      state.uploadAccent = btn.dataset.accent;
      els.uploadAccentGroup.querySelectorAll('button').forEach((b) => b.classList.toggle('active', b === btn));
    });
  });

  els.btnGoSettingsFromUpload.addEventListener('click', () => {
    closeModal('uploadModal');
    openSettingsModal();
  });

  els.btnCancelAnalysis.addEventListener('click', () => {
    if (state.abortController) state.abortController.abort();
    closeModal('loadingModal');
  });

  // Canvas quick toggles
  els.btnToggleZh.addEventListener('click', () => {
    state.showZh = !state.showZh;
    state.settings = saveSettings({ ...state.settings, showZh: state.showZh });
    renderBook();
  });

  els.btnToggleGuides.addEventListener('click', () => {
    state.showGuides = !state.showGuides;
    state.settings = saveSettings({ ...state.settings, showGuides: state.showGuides });
    renderBook();
  });

  els.btnToggleQuiz.addEventListener('click', () => {
    state.quizMode = !state.quizMode;
    state.revealedIds.clear();
    renderBook();
    if (state.quizMode) {
      showToast('已开启遮词自测：轻点图片标签或词汇卡即可揭晓并发音');
    }
  });

  els.btnToggleTagStyle.addEventListener('click', () => {
    const curIdx = TAG_THEMES.indexOf(state.tagTheme);
    state.tagTheme = TAG_THEMES[(curIdx + 1) % TAG_THEMES.length];
    state.settings = saveSettings({ ...state.settings, tagTheme: state.tagTheme });
    renderBook();
  });

  // Canvas toolbar buttons
  els.btnAutoLayout.addEventListener('click', async () => {
    const page = getCurrentPage();
    if (!page || !page.labels.length) return;
    const aspect = (page.imageWidth || 1200) / (page.imageHeight || 900);
    page.labels = computeAntiOverlapLayout(page.labels, aspect, { showZh: state.showZh });
    await savePage(page);
    renderCanvasOverlay();
    showToast('✨ 已重新防重叠排布');
  });

  els.btnAddPin.addEventListener('click', () => {
    if (!getCurrentPage()) return;
    setAddingPinMode(!state.addingPinMode);
  });
  els.btnCancelAddPin.addEventListener('click', () => setAddingPinMode(false));

  els.photoStage.addEventListener('click', (e) => {
    if (!state.addingPinMode) return;
    const rect = els.photoStage.getBoundingClientRect();
    const ax = Math.max(0.05, Math.min(0.95, (e.clientX - rect.left) / rect.width));
    const ay = Math.max(0.05, Math.min(0.95, (e.clientY - rect.top) / rect.height));
    openLabelEditor(null, { ax: Number(ax.toFixed(4)), ay: Number(ay.toFixed(4)) });
  });

  els.btnReanalyze.addEventListener('click', async () => {
    const page = getCurrentPage();
    if (!page) return;
    await runVisionAnalysisAndSave({
      dataUrl: page.imageDataUrl,
      width: page.imageWidth,
      height: page.imageHeight,
      existingPage: page
    });
  });

  els.btnExportImage.addEventListener('click', openExportPreviewModal);

  // Right page header actions
  els.btnPlayAll.addEventListener('click', async () => {
    const page = getCurrentPage();
    if (!page || !page.labels.length) return;
    if (state.playAllRunning) {
      state.playAllRunning = false;
      stopSpeaking();
      showToast('已停止连读');
      return;
    }
    state.playAllRunning = true;
    showToast('🔊 开始顺序朗读本页词汇（再点一次可停止）');
    for (const lbl of page.labels) {
      if (!state.playAllRunning || getCurrentPage()?.id !== page.id) break;
      await handleSelectAndSpeakLabel(lbl.id, false);
      await new Promise((r) => setTimeout(r, 380));
    }
    state.playAllRunning = false;
  });

  const openTitleEdit = () => {
    const page = getCurrentPage();
    if (!page) return;
    els.editSceneTitleInput.value = page.title || '';
    els.editSceneTagInput.value = page.sceneTag || '';
    openModal('titleModal');
  };
  els.btnEditTitle.addEventListener('click', openTitleEdit);
  els.sceneTitle.addEventListener('click', openTitleEdit);

  els.btnSaveTitleModal.addEventListener('click', async () => {
    const page = getCurrentPage();
    if (!page) return;
    page.title = els.editSceneTitleInput.value.trim() || 'Daily Scene · 生活实景';
    page.sceneTag = els.editSceneTagInput.value.trim() || 'Daily';
    await savePage(page);
    closeModal('titleModal');
    renderBook();
    showToast('本页标题已更新');
  });

  els.btnDeletePage.addEventListener('click', async () => {
    const page = getCurrentPage();
    if (!page) return;
    if (!window.confirm(`确定要删除「${page.title}」这一页吗？`)) return;
    await deletePage(page.id);
    state.pages.splice(state.currentIndex, 1);
    if (state.currentIndex >= state.pages.length) {
      state.currentIndex = Math.max(0, state.pages.length - 1);
    }
    renderBook();
    showToast('已删除该图鉴页');
  });

  // Label modal actions
  els.btnSaveLabelModal.addEventListener('click', handleSaveLabelModal);
  els.btnDeleteLabelInModal.addEventListener('click', handleDeleteLabelInModal);

  // Export modal actions
  els.expIncludeZh.addEventListener('change', refreshExportPreview);
  els.expIncludeCaption.addEventListener('change', refreshExportPreview);
  els.expIncludeGuides.addEventListener('change', refreshExportPreview);
  els.expTagStyleSelect.addEventListener('change', refreshExportPreview);
  els.btnDownloadPng.addEventListener('click', handleDownloadPng);
  els.btnShareNative.addEventListener('click', handleNativeSharePng);

  // TOC tabs & filters
  document.querySelectorAll('.toc-tab').forEach((tab) => {
    tab.addEventListener('click', () => {
      activeTocTab = tab.dataset.tab;
      document.querySelectorAll('.toc-tab').forEach((t) => t.classList.toggle('active', t === tab));
      renderTocContents();
    });
  });
  els.tocSearchInput.addEventListener('input', renderTocContents);
  els.tocTagFilter.addEventListener('change', renderTocContents);

  // Backup buttons
  els.btnExportBackup.addEventListener('click', handleExportBackup);
  els.btnSettingsExportBackup.addEventListener('click', handleExportBackup);
  const triggerImport = () => {
    els.backupImportInput.value = '';
    els.backupImportInput.click();
  };
  els.btnImportBackup.addEventListener('click', triggerImport);
  els.btnSettingsImportBackup.addEventListener('click', triggerImport);
  els.backupImportInput.addEventListener('change', (e) => handleImportBackupFile(e.target.files?.[0]));

  // Settings modal actions
  els.providerPresetGrid.querySelectorAll('.preset-card').forEach((card) => {
    card.addEventListener('click', () => selectProviderPresetUI(card.dataset.provider, true));
  });
  els.btnToggleKeyVis.addEventListener('click', () => {
    const isPwd = els.inputApiKey.type === 'password';
    els.inputApiKey.type = isPwd ? 'text' : 'password';
    els.btnToggleKeyVis.textContent = isPwd ? '隐藏' : '显示';
  });
  els.btnTestKey.addEventListener('click', async () => {
    const activeCard = els.providerPresetGrid.querySelector('.preset-card.active');
    const provider = activeCard ? activeCard.dataset.provider : 'zhipu';
    const tempSettings = {
      provider,
      apiKey: els.inputApiKey.value.trim(),
      model: els.inputModel.value.trim(),
      baseUrl: els.inputBaseUrl.value.trim()
    };
    els.btnTestKey.disabled = true;
    els.btnTestKey.textContent = '测试中…';
    els.testKeyResult.className = 'test-result-box';
    els.testKeyResult.textContent = '正在探测可用免费模型并验证连通性…';
    els.testKeyResult.classList.remove('hidden');
    try {
      const res = await testProviderConnection(tempSettings);
      if (res.model) els.inputModel.value = res.model;
      els.testKeyResult.className = 'test-result-box ok';
      els.testKeyResult.textContent = `✅ 连接成功！已自动为你选中可用模型：${res.model}` +
        (res.candidates?.length > 1 ? `\n（其他探测到的候选模型：${res.candidates.join(', ')}）` : '');
    } catch (err) {
      els.testKeyResult.className = 'test-result-box err';
      els.testKeyResult.textContent = `❌ ${err.message || '连接失败'}`;
    } finally {
      els.btnTestKey.disabled = false;
      els.btnTestKey.textContent = '🔍 测试连接';
    }
  });
  els.btnSaveSettings.addEventListener('click', handleSaveSettings);
  els.btnResetDemos.addEventListener('click', async () => {
    const demos = createStarterDemoPages();
    await bulkPutPages(demos);
    state.pages = await getAllPages();
    state.currentIndex = 0;
    closeModal('settingsModal');
    renderBook();
    showToast('🌿 已恢复示范图鉴页');
  });

  // Resize observer to keep tags clamped & SVG leader lines pixel-accurate
  window.addEventListener('resize', () => {
    if (getCurrentPage()) {
      renderCanvasOverlay();
    }
  });
}

// ============================================================================
// Bootstrap
// ============================================================================
async function init() {
  state.showZh = state.settings.showZh !== false;
  state.showGuides = Boolean(state.settings.showGuides);
  const savedTheme = state.settings.tagTheme;
  state.tagTheme = TAG_THEMES.includes(savedTheme) && savedTheme !== 'plain-light' ? savedTheme : 'auto';
  updateApiStatusIndicator();

  bindEvents();

  let pages = await getAllPages();
  if (!pages.length) {
    const starter = createStarterDemoPages();
    await bulkPutPages(starter);
    pages = await getAllPages();
  }
  state.pages = pages;
  state.currentIndex = 0;
  renderBook();

  // Register Service Worker for PWA installability (when served over HTTP/HTTPS)
  if ('serviceWorker' in navigator && (location.protocol === 'https:' || location.hostname === 'localhost' || location.hostname === '127.0.0.1')) {
    navigator.serviceWorker.register('./sw.js').catch(() => {});
  }
}

init();
