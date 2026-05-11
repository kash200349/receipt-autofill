// ── Config (hardcoded — no login needed) ──────────────────
const API_KEY = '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';
const API_URL = 'https://openrouter.ai/api/v1/chat/completions';

// ── State ──────────────────────────────────────────────────
let imageBase64 = '';
let imageType   = '';
const submissions = []; // in-memory store

// ── Drag & Drop ────────────────────────────────────────────
const dropZone = document.getElementById('drop-zone');
dropZone.addEventListener('dragover', e => {
  e.preventDefault();
  dropZone.classList.add('drag');
});
dropZone.addEventListener('dragleave', () => dropZone.classList.remove('drag'));
dropZone.addEventListener('drop', e => {
  e.preventDefault();
  dropZone.classList.remove('drag');
  const f = e.dataTransfer.files[0];
  if (f) processFile(f);
});

// ── File Input ─────────────────────────────────────────────
function handleFile(e) {
  const f = e.target.files[0];
  if (f) processFile(f);
}

function processFile(f) {
  if (f.size > 5 * 1024 * 1024) {
    alert('File too large — max 5MB please.');
    return;
  }
  imageType = f.type || 'image/jpeg';
  const reader = new FileReader();
  reader.onload = ev => {
    imageBase64 = ev.target.result.split(',')[1];
    document.getElementById('preview-img').src = ev.target.result;
    show('preview-section');
    hide('upload-area');
    hide('status-msg');
    hide('form-section');
    hide('success-section');
  };
  reader.readAsDataURL(f);
}

// ── AI Extraction ──────────────────────────────────────────
// Fallback models tried in order if selected model fails
const FALLBACK_MODELS = [
  'meta-llama/llama-3.2-11b-vision-instruct:free',
  'google/gemma-3-27b-it:free',
  'google/gemma-3-12b-it:free',
  'moonshotai/kimi-vl-a3b-thinking:free'
];

const PROMPT = `You are a receipt data extractor. Look at this receipt image and extract:
1. merchant_name - store/vendor name
2. date - in YYYY-MM-DD format
3. total_amount - final total number only (no symbols)
4. currency - 3-letter code e.g. MYR USD SGD (guess from context)

Reply ONLY with this exact JSON, nothing else:
{"merchant_name":"...","date":"...","total_amount":"...","currency":"..."}
Use "N/A" if a field is not found.`;

async function callModel(model) {
  const response = await fetch(API_URL, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      'Authorization': 'Bearer ' + API_KEY,
      'HTTP-Referer': window.location.href,
      'X-Title': 'Receipt Auto-Fill App'
    },
    body: JSON.stringify({
      model: model,
      max_tokens: 300,
      messages: [{
        role: 'user',
        content: [
          { type: 'image_url', image_url: { url: `data:${imageType};base64,${imageBase64}` } },
          { type: 'text', text: PROMPT }
        ]
      }]
    })
  });

  if (!response.ok) {
    const err = await response.json().catch(() => ({}));
    throw new Error(err.error?.message || `HTTP ${response.status}`);
  }

  const data = await response.json();
  const raw = (data.choices?.[0]?.message?.content || '').trim();
  console.log(`🤖 [${model}] Response:`, raw);
  return raw;
}

function parseResponse(raw) {
  const clean = raw.replace(/```json|```/g, '').trim();

  // Try 1: direct JSON parse
  try { return JSON.parse(clean); } catch (_) {}

  // Try 2: find JSON object anywhere in text
  const match = raw.match(/\{[\s\S]*?\}/);
  if (match) { try { return JSON.parse(match[0]); } catch (_) {} }

  // Try 3: regex scrape individual fields
  const get = (...keys) => {
    for (const k of keys) {
      const m = raw.match(new RegExp(k + '["\']?\\s*[:\\-]\\s*["\']?([^"\'\\n,}]{1,60})', 'i'));
      if (m) return m[1].trim().replace(/['"]/g, '');
    }
    return 'N/A';
  };
  return {
    merchant_name: get('merchant_name', 'merchant', 'store', 'vendor', 'name'),
    date:          get('date'),
    total_amount:  get('total_amount', 'total', 'amount'),
    currency:      get('currency')
  };
}

async function scanReceipt() {
  if (!imageBase64) return;

  const selectedModel = document.getElementById('model-select').value;
  const btn = document.getElementById('scan-btn');
  btn.disabled = true;
  btn.innerHTML = '<div class="spinner"></div> Analysing receipt…';
  showStatus('Sending to AI — please wait…', 'info');
  hide('form-section');

  // Build model list: selected first, then fallbacks
  const modelsToTry = [selectedModel, ...FALLBACK_MODELS.filter(m => m !== selectedModel)];

  let parsed = null;
  let lastError = '';

  for (let i = 0; i < modelsToTry.length; i++) {
    const model = modelsToTry[i];
    try {
      if (i > 0) showStatus(`Trying fallback model ${i}…`, 'info');
      const raw = await callModel(model);
      parsed = parseResponse(raw);
      if (parsed) { console.log('✅ Parsed:', parsed); break; }
    } catch (err) {
      console.warn(`❌ Model ${model} failed:`, err.message);
      lastError = err.message;
    }
  }

  if (parsed) {
    document.getElementById('f-merchant').value = parsed.merchant_name || 'N/A';
    document.getElementById('f-date').value      = parsed.date          || 'N/A';
    document.getElementById('f-total').value     = parsed.total_amount  || 'N/A';
    document.getElementById('f-currency').value  = parsed.currency      || 'N/A';
    showStatus('✓ Extracted! Review and edit if needed, then submit.', 'success');
    show('form-section');
  } else {
    showStatus('All models failed. Last error: ' + lastError, 'error');
  }

  btn.disabled = false;
  btn.innerHTML = '<i class="ti ti-scan"></i> Extract with AI';
}

// ── Submit Form ────────────────────────────────────────────
function submitForm() {
  const record = {
    id:           Date.now(),
    merchant:     document.getElementById('f-merchant').value,
    date:         document.getElementById('f-date').value,
    total:        document.getElementById('f-total').value,
    currency:     document.getElementById('f-currency').value,
    submitted_at: new Date().toISOString()
  };

  submissions.push(record);
  console.log('All submissions so far:', submissions);

  document.getElementById('submitted-data').textContent = JSON.stringify(record, null, 2);
  hide('form-section');
  hide('status-msg');
  show('success-section');
}

// ── Reset ──────────────────────────────────────────────────
function resetAll() {
  imageBase64 = '';
  imageType   = '';
  document.getElementById('file-input').value = '';
  document.getElementById('preview-img').src  = '';
  show('upload-area');
  hide('preview-section');
  hide('status-msg');
  hide('form-section');
  hide('success-section');
}

// ── Helpers ────────────────────────────────────────────────
function show(id) { document.getElementById(id).style.display = 'block'; }
function hide(id) { document.getElementById(id).style.display = 'none';  }

function showStatus(msg, type) {
  const icons = { info: 'ti-loader', error: 'ti-alert-circle', success: 'ti-circle-check' };
  const el = document.getElementById('status-msg');
  el.className = 'status-bar ' + type;
  el.innerHTML = `<i class="ti ${icons[type]}"></i> ${msg}`;
  el.style.display = 'flex';
}
