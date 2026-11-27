/**
 * Multi-Provider Free-Friendly Vision API Client
 * Supports:
 * - Zhipu BigModel (glm-4v-flash, domestic direct, FREE)
 * - SiliconFlow (Qwen2.5-VL-7B-Instruct, domestic direct, FREE tier)
 * - Google Gemini (gemini-2.5-flash, native REST, generous FREE tier, top grounding accuracy)
 * - OpenRouter (free vision models)
 * - Custom OpenAI-compatible endpoints
 */

import { generateId } from './db.js';

export const PROVIDER_PRESETS = {
  zhipu: {
    id: 'zhipu',
    name: '智谱清言 BigModel',
    type: 'openai',
    baseUrl: 'https://open.bigmodel.cn/api/paas/v4/chat/completions',
    model: 'glm-4v-flash',
    guideHtml:
      '<strong>1 分钟免费领取（国内直连）：</strong>访问 <a href="https://open.bigmodel.cn/" target="_blank" rel="noopener">open.bigmodel.cn</a> 注册登录后，在右上角「API 密钥」新建一个 Key 粘贴到下方即可。默认模型 <code>glm-4v-flash</code> 官方免费开放。'
  },
  siliconflow: {
    id: 'siliconflow',
    name: '硅基流动 SiliconFlow',
    type: 'openai',
    baseUrl: 'https://api.siliconflow.cn/v1/chat/completions',
    model: 'Qwen/Qwen2.5-VL-7B-Instruct',
    guideHtml:
      '<strong>国内直连免费额度：</strong>访问 <a href="https://cloud.siliconflow.cn/" target="_blank" rel="noopener">cloud.siliconflow.cn</a> 登录并在左侧「API 密钥」创建 Key。推荐视觉模型 <code>Qwen/Qwen2.5-VL-7B-Instruct</code> 或 <code>THUDM/GLM-4.1V-9B-Thinking</code>。'
  },
  gemini: {
    id: 'gemini',
    name: 'Google Gemini',
    type: 'gemini',
    baseUrl: 'https://generativelanguage.googleapis.com/v1beta',
    model: 'gemini-flash-latest',
    guideHtml:
      '<strong>物体坐标定位最准（免费层不绑卡零扣费，需可访问 Google）：</strong>访问 <a href="https://aistudio.google.com/apikey" target="_blank" rel="noopener">aistudio.google.com/apikey</a> 一键生成免费 API Key。若模型版本迭代，系统会自动探测你账号可用的最新免费 Flash 模型。'
  },
  openrouter: {
    id: 'openrouter',
    name: 'OpenRouter',
    type: 'openai',
    baseUrl: 'https://openrouter.ai/api/v1/chat/completions',
    model: 'google/gemma-3-27b-it:free',
    guideHtml:
      '<strong>多平台免费视觉模型聚合：</strong>访问 <a href="https://openrouter.ai/keys" target="_blank" rel="noopener">openrouter.ai/keys</a> 创建 Key，带 <code>:free</code> 后缀的模型可免费调用。'
  },
  custom: {
    id: 'custom',
    name: '自定义 OpenAI 兼容接口',
    type: 'openai',
    baseUrl: '',
    model: '',
    guideHtml:
      '支持任何兼容 OpenAI Chat Completions 视觉格式的服务（如阿里云百炼 DashScope、火山引擎豆包视觉、或你自建的代理接口）。'
  }
};

/**
 * Compress & orient uploaded photo cleanly on client side
 */
export function compressImageFile(file, maxSide = 1440) {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onerror = () => reject(new Error('读取图片文件失败'));
    reader.onload = () => {
      const img = new Image();
      img.onerror = () => reject(new Error('图片格式不支持或文件已损坏'));
      img.onload = () => {
        let { naturalWidth: w, naturalHeight: h } = img;
        if (w > maxSide || h > maxSide) {
          const scale = maxSide / Math.max(w, h);
          w = Math.round(w * scale);
          h = Math.round(h * scale);
        }
        const canvas = document.createElement('canvas');
        canvas.width = w;
        canvas.height = h;
        const ctx = canvas.getContext('2d');
        ctx.drawImage(img, 0, 0, w, h);
        const dataUrl = canvas.toDataURL('image/jpeg', 0.86);
        resolve({ dataUrl, width: w, height: h });
      };
      img.src = reader.result;
    };
    reader.readAsDataURL(file);
  });
}

function buildVisionPrompt(density = 8, accent = 'us') {
  const accentLabel = accent === 'uk'
    ? 'British English IPA (Received Pronunciation, e.g. /ˈkɒfi/, /ˈwɔːtə/)'
    : 'American English IPA (General American, e.g. /ˈkɔːfi/, /ˈwɔːtər/)';

  return `You are an expert English visual vocabulary tutor labeling objects directly on a real-life photograph (like Apple Photos text markup).
Carefully inspect this photograph and identify ${density} concrete, clearly visible objects or items ACTUALLY PRESENT in this image.

Rules:
1. ONLY label real, tangible things you clearly see in the photo (e.g., "ceiling light", "display cabinet", "egg tart", "gum", "cashier", "laptop", "wireless mouse", "insulated tumbler", "chalkboard"). NEVER invent vague abstract phrases like "warm lighting", "everyday object", or "clean backdrop".
2. Use natural, concise daily English words or short phrases (1-3 words, lowercase unless proper noun) that native speakers really say.
3. Provide accurate ${accentLabel} enclosed in slashes /.../ for the ENTIRE word or phrase.
4. Provide a concise, natural Chinese translation (2-5 characters) matching that exact object.
5. CRITICAL FOR ACCURATE PLACEMENT: For each item, detect its tight bounding box using Gemini standard normalized coordinates "box_2d": [ymin, xmin, ymax, xmax] on an integer scale from 0 to 1000, where:
   - ymin is the top edge (0 = top of image, 1000 = bottom of image)
   - xmin is the left edge (0 = left of image, 1000 = right of image)
   - ymax is the bottom edge (ymin < ymax)
   - xmax is the right edge (xmin < xmax)
   Double-check that every box_2d tightly wraps that exact object in the photo! Pick objects spread across different areas of the photo and avoid duplicates.
6. Also give a short bilingual sceneTitle in the clean format "english scene 中文场景" (e.g. "snack shop 零食店" or "university classroom 大学教室") and a 1-word English sceneTag (e.g. "Shop", "Classroom", "Café", "Desk", "Kitchen", "Street", "Room", "Food").

Return ONLY valid JSON (no markdown fences, no extra prose) in this exact schema:
{
  "sceneTitle": "snack shop 零食店",
  "sceneTag": "Shop",
  "items": [
    {
      "en": "display cabinet",
      "ipa": "/dɪˈspleɪ ˈkæbɪnət/",
      "zh": "展示柜",
      "box_2d": [540, 560, 790, 920]
    }
  ]
}`;
}

function normalizeCoordValue(val) {
  const n = Number(val);
  if (!Number.isFinite(n)) return 0.5;
  if (n > 1.001 && n <= 100) return n / 100;
  if (n > 100) return n / 1000;
  return Math.max(0.03, Math.min(0.97, n));
}

function extractPoint(item) {
  // Prioritize native [ymin, xmin, ymax, xmax] box_2d for razor-sharp visual grounding!
  if (Array.isArray(item.box_2d) && item.box_2d.length >= 4) {
    const [ymin, xmin, ymax, xmax] = item.box_2d.map(normalizeCoordValue);
    return {
      ax: Math.max(0.04, Math.min(0.96, (xmin + xmax) / 2)),
      ay: Math.max(0.04, Math.min(0.96, (ymin + ymax) / 2))
    };
  }
  const box = item.bbox || item.box;
  if (Array.isArray(box) && box.length >= 4) {
    const [b0, b1, b2, b3] = box.map(normalizeCoordValue);
    return {
      ax: Math.max(0.04, Math.min(0.96, (b0 + b2) / 2)),
      ay: Math.max(0.04, Math.min(0.96, (b1 + b3) / 2))
    };
  }
  if (Array.isArray(item.point) && item.point.length >= 2) {
    return {
      ax: normalizeCoordValue(item.point[0]),
      ay: normalizeCoordValue(item.point[1])
    };
  }
  if (item.x !== undefined && item.y !== undefined) {
    return {
      ax: normalizeCoordValue(item.x),
      ay: normalizeCoordValue(item.y)
    };
  }
  return {
    ax: 0.25 + Math.random() * 0.5,
    ay: 0.25 + Math.random() * 0.5
  };
}

function parseModelJsonResponse(rawText) {
  if (!rawText || typeof rawText !== 'string') {
    throw new Error('模型返回内容为空，请重试');
  }
  let cleaned = rawText.trim();

  // Strip <think>...</think> blocks if a reasoning model emits them
  cleaned = cleaned.replace(/<think>[\s\S]*?<\/think>/gi, '').trim();

  // Strip markdown code fences
  const fenceMatch = cleaned.match(/```(?:json)?\s*([\s\S]*?)```/i);
  if (fenceMatch) {
    cleaned = fenceMatch[1].trim();
  }

  // Extract outermost JSON object or array
  const firstObj = cleaned.indexOf('{');
  const lastObj = cleaned.lastIndexOf('}');
  const firstArr = cleaned.indexOf('[');
  const lastArr = cleaned.lastIndexOf(']');
  if (firstArr !== -1 && (firstObj === -1 || firstArr < firstObj) && lastArr > firstArr) {
    cleaned = cleaned.slice(firstArr, lastArr + 1);
  } else if (firstObj !== -1 && lastObj > firstObj) {
    cleaned = cleaned.slice(firstObj, lastObj + 1);
  }

  // Remove trailing commas before } or ]
  cleaned = cleaned.replace(/,\s*([}\]])/g, '$1');

  let parsed;
  try {
    parsed = JSON.parse(cleaned);
  } catch (err) {
    throw new Error(`模型返回格式无法解析为 JSON，请再试一次（${err.message}）`);
  }

  const rawItems = Array.isArray(parsed)
    ? parsed
    : Array.isArray(parsed.items)
      ? parsed.items
      : Array.isArray(parsed.labels)
        ? parsed.labels
        : [];

  if (!rawItems.length) {
    throw new Error('未能从图片中识别出有效物体词条，请换一张更清晰的照片重试');
  }

  const seen = new Set();
  const labels = [];

  for (const item of rawItems) {
    const en = String(item.en || item.word || item.label || '').trim();
    if (!en) continue;
    const key = en.toLowerCase();
    if (seen.has(key)) continue;
    seen.add(key);

    let ipa = String(item.ipa || item.phonetic || '').trim();
    if (ipa && !ipa.startsWith('/') && !ipa.startsWith('[')) {
      ipa = `/${ipa}/`;
    }
    const zh = String(item.zh || item.cn || item.meaning || '').trim();
    const { ax, ay } = extractPoint(item);

    labels.push({
      id: generateId('lbl'),
      en,
      ipa: ipa || '/.../',
      zh: zh || '',
      ax: Math.max(0.05, Math.min(0.95, ax)),
      ay: Math.max(0.05, Math.min(0.95, ay)),
      lx: ax,
      ly: ay,
      starred: false
    });
  }

  if (!labels.length) {
    throw new Error('识别结果为空，请重试');
  }

  return {
    title: String(parsed.sceneTitle || parsed.title || 'Daily Scene · 生活实景').trim(),
    sceneTag: String(parsed.sceneTag || parsed.tag || 'Daily').trim(),
    labels
  };
}

function extractSuggestedGeminiModels(errText) {
  const text = String(errText || '');
  const results = [];
  // Prioritize model explicitly mentioned after "use "
  const afterUse = text.match(/use\s+(?:models\/)?((?:gemini|gemma)-[a-zA-Z0-9._-]+)/i);
  if (afterUse) results.push(afterUse[1]);
  // Collect all other mentioned model IDs
  const all = text.matchAll(/models\/((?:gemini|gemma)-[a-zA-Z0-9._-]+)/gi);
  for (const m of all) {
    if (!results.includes(m[1])) results.push(m[1]);
  }
  return results;
}

async function discoverGeminiFlashCandidates(baseUrl, apiKey, excludeSet, signal) {
  try {
    const res = await fetch(`${baseUrl}/models?key=${encodeURIComponent(apiKey)}`, { signal });
    if (!res.ok) return [];
    const data = await res.json();
    const list = Array.isArray(data.models) ? data.models : [];

    const badPattern = /embed|imagen|veo|tts|audio|live|aqa|robotics|computer-use|image-generation|image-preview|deep-research|learnlm|vision|nano|banana/i;
    const candidates = [];

    for (const m of list) {
      const methods = m.supportedGenerationMethods || [];
      if (!methods.includes('generateContent')) continue;
      const id = String(m.name || '').replace(/^models\//, '');
      if (!id.startsWith('gemini-') && !id.startsWith('gemma-3') && !id.startsWith('gemma-4')) continue;
      if (excludeSet.has(id)) continue;
      if (badPattern.test(id)) continue;

      let score = 0;
      if (id === 'gemini-flash-latest') score += 950;
      if (id === 'gemini-flash-lite-latest') score += 920;
      if (id.includes('flash')) score += 500;
      if (id.includes('lite')) score += 60;
      if (id.includes('pro')) score -= 220;
      if (id.includes('exp')) score -= 80;
      if (id.startsWith('gemma-')) score -= 120; // keep gemma as solid free fallback after gemini flash

      const verMatch = id.match(/(?:gemini|gemma)-(\d+)(?:\.(\d+))?/);
      if (verMatch) {
        const major = Number(verMatch[1]) || 0;
        const minor = Number(verMatch[2]) || 0;
        score += major * 80 + minor * 10;
      }

      candidates.push({ id, score });
    }

    candidates.sort((a, b) => b.score - a.score);
    return candidates.map((c) => c.id);
  } catch {
    return [];
  }
}

async function sendGeminiRequest(baseUrl, model, apiKey, mimeType, base64, prompt, signal) {
  const url = `${baseUrl}/models/${encodeURIComponent(model)}:generateContent?key=${encodeURIComponent(apiKey)}`;
  const body = {
    contents: [
      {
        parts: [
          { text: prompt },
          { inline_data: { mime_type: mimeType, data: base64 } }
        ]
      }
    ],
    generationConfig: {
      temperature: 0.25
    }
  };
  // Gemma models reject responseMimeType: application/json on some versions
  if (model.startsWith('gemini-')) {
    body.generationConfig.responseMimeType = 'application/json';
  }
  return fetch(url, {
    method: 'POST',
    signal,
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(body)
  });
}

async function callGeminiVision(dataUrl, settings, prompt, signal) {
  const base64 = dataUrl.split(',')[1];
  const mimeMatch = dataUrl.match(/^data:(image\/[a-zA-Z0-9.+-]+);base64,/);
  const mimeType = mimeMatch ? mimeMatch[1] : 'image/jpeg';
  const baseUrl = (settings.baseUrl || PROVIDER_PRESETS.gemini.baseUrl).replace(/\/+$/, '');
  const apiKey = settings.apiKey.trim();

  let currentModel = (settings.model || 'gemini-flash-latest').trim().replace(/^models\//, '');
  const tried = new Set();
  const queue = [currentModel];
  let discovered = false;
  let lastErrorMsg = '';

  while (queue.length > 0 && tried.size < 6) {
    const model = queue.shift();
    if (!model || tried.has(model)) continue;
    tried.add(model);

    const res = await sendGeminiRequest(baseUrl, model, apiKey, mimeType, base64, prompt, signal);
    if (res.ok) {
      const json = await res.json();
      const parts = json?.candidates?.[0]?.content?.parts || [];
      const nonThought = parts.filter((p) => !p.thought && typeof p.text === 'string');
      const text = (nonThought.length ? nonThought : parts).map((p) => p.text || '').join('');
      const parsed = parseModelJsonResponse(text);
      parsed.resolvedModel = model;
      return parsed;
    }

    const errText = await res.text().catch(() => '');
    let cleanDetail = errText;
    try {
      const errJson = JSON.parse(errText);
      if (errJson?.error?.message) cleanDetail = errJson.error.message;
    } catch {
      // keep raw text
    }
    lastErrorMsg = `Gemini (${model}) 请求失败 [${res.status}]：${cleanDetail}`;

    if (res.status === 404 || res.status === 429) {
      const suggestedList = extractSuggestedGeminiModels(cleanDetail);
      for (const s of suggestedList) {
        if (!tried.has(s) && !queue.includes(s)) queue.unshift(s);
      }
      if (!discovered) {
        discovered = true;
        const autoModels = await discoverGeminiFlashCandidates(baseUrl, apiKey, tried, signal);
        for (const m of autoModels.slice(0, 5)) {
          if (!queue.includes(m)) queue.push(m);
        }
      }
      continue;
    }

    if (res.status === 400 || res.status === 401 || res.status === 403) {
      throw new Error(lastErrorMsg);
    }
    break;
  }

  throw new Error(`${lastErrorMsg}（已尝试模型：${Array.from(tried).join(', ')}）`);
}

export async function testProviderConnection(settings) {
  const apiKey = (settings.apiKey || '').trim();
  if (!apiKey) throw new Error('请先粘贴 API Key');

  const preset = PROVIDER_PRESETS[settings.provider] || PROVIDER_PRESETS.custom;
  if (preset.type === 'gemini' || (settings.baseUrl || '').includes('generativelanguage.googleapis.com')) {
    const baseUrl = (settings.baseUrl || PROVIDER_PRESETS.gemini.baseUrl).replace(/\/+$/, '');
    const listRes = await fetch(`${baseUrl}/models?key=${encodeURIComponent(apiKey)}`);
    if (!listRes.ok) {
      const txt = await listRes.text().catch(() => '');
      let msg = txt;
      try { msg = JSON.parse(txt)?.error?.message || txt; } catch {}
      throw new Error(`无法连接 Gemini [${listRes.status}]：${msg}`);
    }
    const candidates = await discoverGeminiFlashCandidates(baseUrl, apiKey, new Set());
    if (!candidates.length) {
      throw new Error('Key 有效，但未查到可用的 Gemini Flash 模型');
    }
    // Probe candidates with a tiny text generateContent call to verify non-zero free quota & availability
    const testedErrors = [];
    for (const model of candidates.slice(0, 6)) {
      const url = `${baseUrl}/models/${encodeURIComponent(model)}:generateContent?key=${encodeURIComponent(apiKey)}`;
      const r = await fetch(url, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          contents: [{ parts: [{ text: 'Reply OK' }] }],
          generationConfig: { maxOutputTokens: 8 }
        })
      });
      if (r.ok) {
        return { ok: true, model, candidates: candidates.slice(0, 6) };
      }
      const t = await r.text().catch(() => '');
      let m = t;
      try { m = JSON.parse(t)?.error?.message || t; } catch {}
      testedErrors.push(`${model}[${r.status}]: ${m.slice(0, 90)}`);
    }
    throw new Error(`查到了模型（${candidates.slice(0, 5).join(', ')}），但调用均被拒绝：\n${testedErrors.join('\n')}`);
  }

  // OpenAI-compatible quick test
  const url = (settings.baseUrl || '').trim();
  const model = (settings.model || '').trim();
  const r = await fetch(url, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      Authorization: `Bearer ${apiKey}`
    },
    body: JSON.stringify({
      model,
      max_tokens: 8,
      messages: [{ role: 'user', content: 'Reply OK' }]
    })
  });
  if (!r.ok) {
    const t = await r.text().catch(() => '');
    throw new Error(`接口测试失败 [${r.status}]：${t.slice(0, 200)}`);
  }
  return { ok: true, model, candidates: [model] };
}

async function callOpenAICompatibleVision(dataUrl, settings, prompt, signal) {
  const url = (settings.baseUrl || '').trim();
  if (!url) throw new Error('请先在设置中填写接口地址（Endpoint）');

  const headers = {
    'Content-Type': 'application/json',
    Authorization: `Bearer ${settings.apiKey.trim()}`
  };

  if (settings.provider === 'openrouter') {
    headers['HTTP-Referer'] = window.location.origin || 'https://snaplex.local';
    headers['X-Title'] = 'SnapLex Illustrated English Journal';
  }

  const res = await fetch(url, {
    method: 'POST',
    signal,
    headers,
    body: JSON.stringify({
      model: (settings.model || '').trim(),
      temperature: 0.25,
      max_tokens: 1400,
      messages: [
        {
          role: 'user',
          content: [
            { type: 'text', text: prompt },
            { type: 'image_url', image_url: { url: dataUrl } }
          ]
        }
      ]
    })
  });

  if (!res.ok) {
    const errText = await res.text().catch(() => '');
    if (res.status === 401) {
      throw new Error('API Key 无效或未授权（401），请检查设置中的 Key 是否复制完整');
    }
    if (res.status === 429) {
      throw new Error('接口调用频率受限（429），请稍等几秒再试，或在设置中切换备用免费平台');
    }
    throw new Error(`视觉接口请求失败 (${res.status})：${errText.slice(0, 180) || res.statusText}`);
  }

  const json = await res.json();
  const content = json?.choices?.[0]?.message?.content;
  const text = Array.isArray(content)
    ? content.map((c) => c.text || '').join('')
    : String(content || '');
  return parseModelJsonResponse(text);
}

export async function analyzePhotoWithAI(dataUrl, settings, options = {}) {
  const density = options.density || settings.density || 8;
  const accent = options.accent || settings.accent || 'us';
  const signal = options.signal;

  if (!settings.apiKey || !settings.apiKey.trim()) {
    throw new Error('NO_API_KEY');
  }

  const prompt = buildVisionPrompt(density, accent);
  const preset = PROVIDER_PRESETS[settings.provider] || PROVIDER_PRESETS.custom;

  try {
    if (preset.type === 'gemini' || (settings.baseUrl || '').includes('generativelanguage.googleapis.com')) {
      return await callGeminiVision(dataUrl, settings, prompt, signal);
    }
    return await callOpenAICompatibleVision(dataUrl, settings, prompt, signal);
  } catch (err) {
    if (err.name === 'AbortError') throw err;
    if (err.message === 'Failed to fetch' || err.name === 'TypeError') {
      throw new Error('网络请求失败：请检查网络连接，或确认所选接口支持当前网络直连（国内推荐智谱 glm-4v-flash 或硅基流动）');
    }
    throw err;
  }
}
