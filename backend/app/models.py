from sqlalchemy import Column, Integer, String, Float, DateTime, ForeignKey, JSON
from sqlalchemy.orm import relationship
from datetime import datetime, timezone
from .database import Base

class Product(Base):
    __tablename__ = "products"
    id = Column(Integer, primary_key=True, index=True)
    name = Column(String, nullable=False)
    sku = Column(String, default="")
    price = Column(Float, nullable=False, default=0)
    gst_rate = Column(Float, nullable=False, default=0)
    stock = Column(Integer, nullable=False, default=0)

class Customer(Base):
    __tablename__ = "customers"
    id = Column(Integer, primary_key=True, index=True)
    name = Column(String, nullable=False)
    phone = Column(String, default="")
    address = Column(String, default="")

class ShopSettings(Base):
    __tablename__ = "shop_settings"
    id = Column(Integer, primary_key=True)
    details = Column(JSON, nullable=False, default=dict)

class Invoice(Base):
    __tablename__ = "invoices"
    id = Column(Integer, primary_key=True, index=True)
    invoice_no = Column(String, unique=True, nullable=False)
    customer_name = Column(String, nullable=False)
    customer_phone = Column(String, default="")
    customer_address = Column(String, default="")
    customer_gstin = Column(String, default="")
    invoice_type = Column(String, nullable=False, default="non_gst")
    supply_type = Column(String, nullable=False, default="intra")
    place_of_supply = Column(String, default="")
    notes = Column(String, default="")
    vehicle_no = Column(String, default="")
    other_charges = Column(Float, nullable=False, default=0)
    discount = Column(Float, nullable=False, default=0)
    shop_snapshot = Column(JSON, nullable=True)
    subtotal = Column(Float, nullable=False)
    tax_total = Column(Float, nullable=False)
    grand_total = Column(Float, nullable=False)
    created_at = Column(DateTime, default=lambda: datetime.now(timezone.utc).replace(tzinfo=None))
    items = relationship("InvoiceItem", back_populates="invoice", cascade="all, delete-orphan")

class InvoiceItem(Base):
    __tablename__ = "invoice_items"
    id = Column(Integer, primary_key=True, index=True)
    invoice_id = Column(Integer, ForeignKey("invoices.id"))
    product_name = Column(String, nullable=False)
    hsn = Column(String, default="")
    unit = Column(String, default="")
    bags = Column(Float, nullable=False, default=0)
    quantity = Column(Float, nullable=False)
    unit_price = Column(Float, nullable=False)
    gst_rate = Column(Float, nullable=False)
    taxable_value = Column(Float, nullable=False)
    tax_amount = Column(Float, nullable=False)
    line_total = Column(Float, nullable=False)
    invoice = relationship("Invoice", back_populates="items")
