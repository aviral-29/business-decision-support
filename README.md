# BizPulse business decision support prototype

TEAM MEMBERS - KASHISH, NANDINI MAHESHWARI, SHRIJAY BHATT, AVIRAL NEGI

This first working slice accepts a manager's CSV, calculates sales performance on the backend, and shows the results in a React dashboard. It starts with the provided sample Superstore file.

## Run locally

### Backend

In a VS Code terminal:

```powershell
cd backend
python -m venv .venv
.\.venv\Scripts\Activate.ps1
pip install -r requirements.txt
python -m uvicorn main:app --reload --port 8000
```

### Frontend

Open a second VS Code terminal:

```powershell
cd frontend
npm run dev
```

Open the local address Vite prints, usually `http://localhost:5173`.

## First prototype features

- Loads `data/sample_superstore.csv` as the starter example.
- Lets a manager upload CSV, TSV, JSON, or Excel workbooks (.xlsx, .xlsm, .xls) from the dashboard. For workbooks, it selects a sheet with recognizable sales or budget columns.
- Calculates sales, profit, profit margin, orders, units, customers, products, monthly sales, top products, categories, and regions where those fields are present.
- Accepts common aliases such as `revenue` for sales, `invoice_date` for order date, and `qty` for quantity.
- Reports missing/unsupported analysis fields without creating fake business values.
- Includes an AI decision team: five specialist analyses (Sales, Finance, Customer Intelligence, Marketing & Market, and Product Launch) run in parallel, then a Solution & Impact Analysis Agent compares options for the manager.
- Product Launch can use optional structured columns such as Product Feature/Attribute/Key Strength and Feature Rating/Feature Score. It compares product feature evidence with weaker-selling products to form adjacent-product hypotheses; sales alone is not treated as proof of a feature strength.
- Launch, new-product, and market-trend questions can trigger a live, category-level web search. The search query omits company names, sales figures, and customer details; source links are shown in the dashboard. Public category trends do not prove company fit.
- Recognizes budget workbooks with Budget, Year, and Month fields and shows a budget-only view. Actual-versus-budget comparison requires actual sales data for matching periods.
- Shows supported formats and expected columns when an upload is rejected. PDF/image uploads are not tabular data and must first be exported to a supported format.
- Connects the question panel to a local Ollama model by default, so AI questions do not need OpenAI API credits. The app sends calculated dashboard summaries, not raw uploaded rows.
- In local mode, one model request returns five role-specific specialist findings plus a synthesis, reducing wait time and laptop load. Local mode does not perform live web search; market claims must be checked against public sources separately. Optional OpenAI mode retains separate specialist requests and hosted web search.
- Optional OpenAI mode remains available for users who have API billing configured. Hosted web search is available only in that mode.

## Configure the local AI Decision Team

1. Install Ollama for Windows from [ollama.com/download](https://ollama.com/download).
2. Open PowerShell and download the local model with `ollama pull qwen3.5:4b`. The model download is several GB; it stays on this computer after download.
3. Keep `AI_PROVIDER=ollama`, `OLLAMA_BASE_URL=http://localhost:11434/v1`, and `OLLAMA_MODEL=qwen3.5:4b` in `backend/.env`. No OpenAI key is needed in local mode.
4. Restart the backend and make sure the Ollama app is running. Then try a short question in the dashboard.

For paid OpenAI mode, set `AI_PROVIDER=openai` and provide `OPENAI_API_KEY` in `backend/.env`. Keep the key private; `.env` is ignored by Git.

This is a local academic prototype. The sample data is not connected to a real company. Authentication, database storage, access control, and secure multi-user uploads are not implemented yet.
