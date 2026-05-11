# Receipt Auto-Fill Web App

AI-powered receipt scanner that extracts key fields and auto-fills a form.

## How to Run

### Option 1 — Run Locally (simplest)
1. Download this folder
2. Open `index.html` in any browser
3. Upload a receipt image → click **Extract with AI** → review → submit

No server, no install, no setup needed.

### Option 2 — Deploy on Vercel
1. Push this folder to a GitHub repo
2. Go to [vercel.com](https://vercel.com) → New Project → Import your repo
3. Click Deploy — done! Vercel auto-detects it as a static site.

## How It Works

1. User uploads a receipt image (drag & drop or click)
2. Image is converted to base64 and sent to OpenRouter AI API
3. AI model extracts: merchant name, date, total amount, currency
4. Form is pre-filled with extracted data for review/editing
5. User submits — data is stored in-memory

## AI Model & Prompt

**API:** [OpenRouter](https://openrouter.ai) — unified API for free AI models  
**Default model:** `google/gemini-2.0-flash-exp:free`  
**Other models available:** Llama 4 Maverick, Qwen 2.5 VL 72B, Mistral Small 3.1

**Prompt used:**
```
You are a receipt data extractor. Carefully examine this receipt image and extract:
1. merchant_name — the store or vendor name
2. date — in YYYY-MM-DD format
3. total_amount — final total as plain number only
4. currency — 3-letter ISO code (e.g. MYR, USD)

Respond ONLY with a valid JSON object:
{"merchant_name":"...","date":"...","total_amount":"...","currency":"..."}
```

## Fields Extracted
- Merchant Name
- Date
- Total Amount
- Currency

## Tech Stack
- Pure HTML, CSS, JavaScript (no framework)
- OpenRouter API (free vision models)
- No backend required
