# Mahabir Dal Mill Billing

A billing app for one shop. It saves each bill to a database and prints it in the mill's invoice layout.

- Frontend: React + Vite
- Backend: FastAPI + SQLAlchemy + SQLite

## What you need

- Python 3.10 or newer
- Microsoft Edge, Google Chrome or Chromium (for PDF download)
- Node.js, only if you change the frontend

## Quick start (Windows)

Double-click `start.bat`. The first run needs internet. To set up by hand instead, follow the steps below.

## First-time setup (Windows)

Run these in the project folder:

```powershell
cd backend
python -m venv .venv
.venv\Scripts\activate
pip install -r requirements.txt
```

On macOS or Linux, activate with `source .venv/bin/activate`.

## Start the app

```powershell
cd backend
.venv\Scripts\activate
python -m uvicorn app.main:app
```

Open http://127.0.0.1:8000. Keep the terminal window open while you use the app. Press `Ctrl+C` to stop it.

## Make a bill

1. Open **Shop Details** once and check the shop, bank, FSSAI and terms entries.
2. Click **Create bill**.
3. Enter the customer's details and vehicle number.
4. For each item, enter the name, HSN, unit, bags, quantity and rate.
5. Add other charges or a discount if needed.
6. Click **Save and view invoice**.
7. Click **Print** or **Download PDF**.

Amount is **quantity × rate**. Bags are printed on the bill but do not change the amount.

**Invoice numbers:** leave the box empty to get the next number. To continue from your paper bills, type the number on your first bill (for example 81). The next one will be 82. Two bills cannot have the same number.

**Editing:** open **Invoices** and click the pencil icon. Each bill keeps the shop details it was saved with, so changing **Shop Details** does not change old bills.

**GST:** bills are Non-GST ("Bill Of Supply") unless you choose GST, which prints "Tax Invoice". Check GST bills with your accountant before issuing them.

## Your data and backup

All records are in `backend/billing.db`. To back up, stop the app and copy that file to a pen drive or cloud folder. Do this often. To restore, stop the app and put the copy back.

The file is not included in Git.

## Changing the screens or invoice design

```powershell
cd frontend
npm install
npm run build
```

Then restart the app. The invoice layout is in `frontend/src/InvoiceDocument.jsx` and `frontend/src/invoice.css`.

## Tests

```powershell
cd backend
python -m unittest discover -s tests -v
```

## Settings (optional)

| Variable | Use |
|---|---|
| `CHROME_PATH` | Browser location, if PDF download cannot find it |
| `PRINT_ORIGIN` | App address, if you do not use port 8000 |
| `DATABASE_URL` | A different database |

## Common problems

| Problem | What to do |
|---|---|
| "Build the frontend" or "Frontend build missing" | Run the build steps above, then restart |
| PDF download fails | Install Edge or Chrome, or set `CHROME_PATH` |
| "Invoice number already exists" | Use another number, or leave the box empty |
| Old screen still shows | Restart the app and press `Ctrl+F5` |

## Limitations

- There is no login. Use it on your own computer and do not expose it to a network or the internet. Note that `npm run dev` is set to be visible on your local network.
- Saving a bill does not reduce product stock.
- This is not certified accounting or GST software.
