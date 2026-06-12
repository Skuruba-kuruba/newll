# ShopLab — E-Commerce Testing Platform

A fully functional e-commerce site + REST API built for testing order count monitoring.

---

## Quick start (3 steps)

### 1. Start the API
```bash
cd backend
npm install
npm start
# ✅ API running at http://localhost:3000
```

### 2. Open the frontend
Open `frontend/index.html` directly in your browser — no server needed.

In the top bar, set the API URL to `http://localhost:3000`

### 3. Import Postman collection
File → Import → select `postman/ShopLab_API.postman_collection.json`

---

## Deploy for a real URL (free)

### Option A — Render.com (recommended)
1. Push `backend/` to a GitHub repo
2. Go to render.com → New → Web Service
3. Set build command: `npm install`  
   Start command: `node server.js`
4. Your API URL will be: `https://shoplab-xxxx.onrender.com`

### Option B — Railway.app
```bash
npm install -g @railway/cli
cd backend
railway login
railway init
railway up
# Copy the URL from dashboard
```

### Option C — Netlify Drop (frontend only)
Drag the `frontend/` folder to netlify.com/drop — instant URL.  
Change the API base URL input in the app to point to your Render/Railway API.

---

## API Reference

Base URL: `http://localhost:3000`

### Site control
| Method | Path | Description |
|--------|------|-------------|
| GET | `/health` | Health check |
| GET | `/api/site/status` | Get online/offline status |
| POST | `/api/site/toggle` | Toggle site `{ "online": true/false }` |

### Products
| Method | Path | Description |
|--------|------|-------------|
| GET | `/api/products` | List all products |
| GET | `/api/products?category=Electronics` | Filter by category |
| GET | `/api/products/:id` | Get one product |

### Orders
| Method | Path | Description |
|--------|------|-------------|
| POST | `/api/orders` | Place an order |
| GET | `/api/orders` | List all orders |
| GET | `/api/orders/:id` | Get one order |
| DELETE | `/api/orders` | Reset all orders (testing) |

### Monitor
| Method | Path | Slots | Description |
|--------|------|-------|-------------|
| GET | `/api/monitor/summary` | — | All 3 windows in one call |
| GET | `/api/monitor/1hr` | 10-min slots | Past 60 minutes |
| GET | `/api/monitor/6hr` | 30-min slots | Past 6 hours |
| GET | `/api/monitor/12hr` | 60-min slots | Past 12 hours |

---

## Test scenarios

| ID | Title | Window | How to test |
|----|-------|--------|-------------|
| TC-01 | Zero orders baseline | All | DELETE /api/orders → GET /api/monitor/summary → all = 0 |
| TC-02 | Single order spike | 1hr | POST 1 order → GET /api/monitor/summary → 1hr count = 1 |
| TC-03 | Bulk 10 orders | 1hr | POST 10 orders → GET /api/monitor/1hr → verify count |
| TC-04 | 6hr rolling accuracy | 6hr | POST orders → GET /api/monitor/6hr → verify slot breakdown |
| TC-05 | Site offline blocks orders | Avail. | POST /api/site/toggle {online:false} → POST order → expect 503 |
| TC-06 | Recovery after downtime | Avail. | Bring online → place order → monitor resumes |
| TC-07 | 12hr end-to-end | 12hr | GET /api/monitor/12hr → 12 slots × 60 min each |
| TC-08 | Zero edge case | All | Fresh state → all windows return 0 |
| TC-09 | No duplicate counts | All | Call /monitor/summary 5× → count stays same |
| TC-10 | High-frequency stress | All | POST 30 orders rapidly → GET /monitor/summary → count = 30 |

---

## Error codes

| Code | HTTP | Meaning |
|------|------|---------|
| `SERVICE_UNAVAILABLE` | 503 | Site is offline |
| `NOT_FOUND` | 404 | Product/order not found |
| `INVALID_BODY` | 400 | Missing or invalid request body |
| `PRODUCT_NOT_FOUND` | 400 | productId doesn't exist |
