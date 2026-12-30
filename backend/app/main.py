from datetime import timezone
from pathlib import Path
import os
import shutil
import subprocess
import tempfile
from urllib.parse import quote
from fastapi import FastAPI, Depends, HTTPException
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import FileResponse, Response
from fastapi.staticfiles import StaticFiles
from sqlalchemy import desc
from sqlalchemy.exc import IntegrityError
from sqlalchemy.orm import Session
from .database import Base, engine, get_db, SessionLocal
from .migrations import add_missing_invoice_columns
from . import models, schemas

Base.metadata.create_all(bind=engine)
add_missing_invoice_columns(engine)

# Filled in only when no shop details have been saved yet. Change them under Shop Details.
DEFAULT_SHOP = {
    "header_line": "JAI BALA JI", "name": "MAHABIR DAL MILL",
    "address": "SAHAJANWA - GORAKHPUR-273209 - UTTAR PRADESH",
    "gstin": "09AFOPA9486M1ZK", "fssai": "22723275000081", "phone": "9451958721",
    "bank_name": "Union Bank of India", "account_number": "182031100000089", "ifsc": "UBIN0818208",
    "terms": "1.All disputes are subject to Gorakhpur Jurisdiction\n2.E & OE",
}
with SessionLocal() as session:
    if not session.get(models.ShopSettings, 1):
        session.add(models.ShopSettings(id=1, details=schemas.ShopIn(**DEFAULT_SHOP).model_dump()))
        session.commit()

app = FastAPI(title="Shop Billing API", version="1.1.0")
app.add_middleware(CORSMiddleware, allow_origins=["http://localhost:5173", "http://127.0.0.1:5173"], allow_credentials=True, allow_methods=["*"], allow_headers=["*"])

@app.get("/api/health")
def health():
    return {"status": "ok"}

@app.get("/api/products")
def products(db: Session = Depends(get_db)):
    return db.query(models.Product).order_by(models.Product.name).all()

@app.post("/api/products")
def add_product(payload: schemas.ProductIn, db: Session = Depends(get_db)):
    obj = models.Product(**payload.model_dump())
    db.add(obj); db.commit(); db.refresh(obj)
    return obj

@app.get("/api/customers")
def customers(db: Session = Depends(get_db)):
    return db.query(models.Customer).order_by(models.Customer.name).all()

@app.post("/api/customers")
def add_customer(payload: schemas.CustomerIn, db: Session = Depends(get_db)):
    obj = models.Customer(**payload.model_dump())
    db.add(obj); db.commit(); db.refresh(obj)
    return obj

def shop_details(db):
    row = db.get(models.ShopSettings, 1)
    return schemas.ShopIn(**(row.details if row else {})).model_dump()

@app.get("/api/shop-settings")
def get_shop(db: Session = Depends(get_db)):
    return shop_details(db)

@app.put("/api/shop-settings")
def put_shop(payload: schemas.ShopIn, db: Session = Depends(get_db)):
    row = db.get(models.ShopSettings, 1)
    if not row:
        row = models.ShopSettings(id=1)
        db.add(row)
    row.details = payload.model_dump()
    db.commit()
    return row.details

@app.get("/api/invoices")
def invoices(db: Session = Depends(get_db)):
    return db.query(models.Invoice).order_by(desc(models.Invoice.id)).all()

def find_invoice(invoice_id, db):
    obj = db.get(models.Invoice, invoice_id)
    if not obj:
        raise HTTPException(404, "Invoice not found")
    return obj

def detail(obj, db):
    return {
        "id": obj.id, "invoice_no": obj.invoice_no, "customer_name": obj.customer_name,
        "customer_phone": obj.customer_phone, "customer_address": obj.customer_address or "",
        "customer_gstin": obj.customer_gstin or "", "invoice_type": obj.invoice_type,
        "supply_type": obj.supply_type, "place_of_supply": obj.place_of_supply or "",
        "notes": obj.notes or "", "vehicle_no": obj.vehicle_no or "",
        "other_charges": obj.other_charges or 0, "discount": obj.discount or 0, "shop_snapshot": obj.shop_snapshot or shop_details(db),
        "subtotal": obj.subtotal, "tax_total": obj.tax_total, "grand_total": obj.grand_total,
        "created_at": obj.created_at,
        "items": [{k: getattr(x, k) for k in ("product_name", "hsn", "unit", "bags", "quantity", "unit_price", "gst_rate", "taxable_value", "tax_amount", "line_total")} for x in obj.items],
    }

@app.get("/api/invoices/{invoice_id}")
def invoice_detail(invoice_id: int, db: Session = Depends(get_db)):
    return detail(find_invoice(invoice_id, db), db)

def apply_invoice(obj, payload, db):
    subtotal = tax_total = 0.0
    lines = []
    for item in payload.items:
        taxable = round(item.quantity * item.unit_price, 2)
        rate = item.gst_rate if payload.invoice_type == "gst" else 0
        tax = round(taxable * rate / 100, 2)
        subtotal += taxable
        tax_total += tax
        lines.append(models.InvoiceItem(**item.model_dump(exclude={"gst_rate"}), gst_rate=rate,
            taxable_value=taxable, tax_amount=tax, line_total=round(taxable + tax, 2)))
    grand_total = round(subtotal + tax_total + payload.other_charges - payload.discount, 2)
    if grand_total < 0:
        raise HTTPException(422, "Discount is more than the bill amount")
    for key in ("customer_name", "customer_phone", "customer_address", "customer_gstin", "invoice_type", "supply_type", "place_of_supply", "notes", "vehicle_no", "other_charges", "discount"):
        setattr(obj, key, getattr(payload, key))
    if payload.created_at:
        date = payload.created_at
        obj.created_at = date.astimezone(timezone.utc).replace(tzinfo=None) if date.tzinfo else date
    obj.shop_snapshot = payload.shop_snapshot.model_dump() if payload.shop_snapshot else shop_details(db)
    obj.subtotal, obj.tax_total = round(subtotal, 2), round(tax_total, 2)
    obj.grand_total = grand_total
    obj.items = lines

def commit_invoice(db, obj):
    try:
        db.commit()
        db.refresh(obj)
    except IntegrityError:
        db.rollback()
        raise HTTPException(409, "Invoice number already exists")

@app.post("/api/invoices", status_code=201)
def create_invoice(payload: schemas.InvoiceIn, db: Session = Depends(get_db)):
    # Next plain number after the highest one used: 81, 82, 83...
    used = [int(n) for (n,) in db.query(models.Invoice.invoice_no) if n.isdecimal()]
    number = payload.invoice_no or str(max(used, default=0) + 1)
    obj = models.Invoice(invoice_no=number)
    apply_invoice(obj, payload, db)
    db.add(obj)
    commit_invoice(db, obj)
    return detail(obj, db)

@app.put("/api/invoices/{invoice_id}")
def update_invoice(invoice_id: int, payload: schemas.InvoiceIn, db: Session = Depends(get_db)):
    obj = find_invoice(invoice_id, db)
    if payload.invoice_no:
        obj.invoice_no = payload.invoice_no
    apply_invoice(obj, payload, db)
    commit_invoice(db, obj)
    return detail(obj, db)

DIST = Path(__file__).resolve().parents[2] / "frontend" / "dist"

def chrome_path():
    candidates = [os.environ.get("CHROME_PATH"),
        r"C:\Program Files (x86)\Microsoft\Edge\Application\msedge.exe",
        r"C:\Program Files\Google\Chrome\Application\chrome.exe",
        shutil.which("chrome"), shutil.which("chromium"), shutil.which("google-chrome"),
        "/usr/bin/chromium", "/usr/bin/google-chrome"]
    return next((p for p in candidates if p and Path(p).is_file()), None)

@app.get("/api/invoices/{invoice_id}/pdf")
def download_pdf(invoice_id: int, db: Session = Depends(get_db)):
    obj = find_invoice(invoice_id, db)
    if not (DIST / "index.html").exists():
        raise HTTPException(503, "Build the frontend with npm run build before downloading PDFs.")
    chrome = chrome_path()
    if not chrome:
        raise HTTPException(503, "Install Chrome or Edge, or set CHROME_PATH to a Chromium executable.")
    # The internal print page uses the same React template and print CSS as browser printing.
    origin = os.environ.get("PRINT_ORIGIN", "http://127.0.0.1:8000").rstrip("/")
    with tempfile.TemporaryDirectory(prefix="shopbill-pdf-") as folder:
        target = Path(folder) / "invoice.pdf"
        command = [chrome, "--headless", "--disable-gpu", "--disable-breakpad", "--disable-crash-reporter", "--no-first-run", "--no-default-browser-check",
            "--no-pdf-header-footer", "--user-data-dir=" + str(Path(folder) / "profile"),
            "--virtual-time-budget=12000", "--print-to-pdf=" + str(target),
            f"{origin}/invoice-print/{invoice_id}"]
        try:
            result = subprocess.run(command, capture_output=True, timeout=45)
        except (subprocess.TimeoutExpired, OSError):
            raise HTTPException(503, "PDF rendering failed. Check the Chromium installation and PRINT_ORIGIN.")
        if result.returncode or not target.exists():
            raise HTTPException(503, "PDF rendering failed. Check the Chromium installation and PRINT_ORIGIN.")
        content = target.read_bytes()
    filename = quote(obj.invoice_no + ".pdf", safe="")
    return Response(content, media_type="application/pdf", headers={"Content-Disposition": f"attachment; filename*=UTF-8''{filename}"})

@app.get("/invoice-print/{invoice_id}")
def print_page(invoice_id: int):
    if not (DIST / "index.html").exists():
        raise HTTPException(503, "Frontend build missing")
    return FileResponse(DIST / "index.html")

if (DIST / "assets").exists():
    app.mount("/assets", StaticFiles(directory=DIST / "assets"), name="assets")

@app.get("/")
def frontend():
    if not (DIST / "index.html").exists():
        return {"message": "Run the Vite frontend or build it with npm run build."}
    return FileResponse(DIST / "index.html")
