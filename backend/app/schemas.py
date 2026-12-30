from datetime import datetime
from typing import Literal
from pydantic import BaseModel, Field

class ProductIn(BaseModel):
    name: str = Field(min_length=1)
    sku: str = ""
    price: float = Field(ge=0)
    gst_rate: float = Field(default=0, ge=0, le=100)
    stock: int = Field(default=0, ge=0)

class CustomerIn(BaseModel):
    name: str
    phone: str = ""
    address: str = ""

class ShopIn(BaseModel):
    name: str = ""
    address: str = ""
    phone: str = ""
    email: str = ""
    gstin: str = ""
    state: str = ""
    bank_name: str = ""
    account_name: str = ""
    account_number: str = ""
    ifsc: str = ""
    branch: str = ""
    signature_label: str = "Authorised Signature"
    header_line: str = ""
    fssai: str = ""
    terms: str = ""

class ItemIn(BaseModel):
    product_name: str = Field(min_length=1)
    hsn: str = ""
    unit: str = ""
    bags: float = Field(default=0, ge=0)
    quantity: float = Field(gt=0)
    unit_price: float = Field(ge=0)
    gst_rate: float = Field(default=0, ge=0, le=100)

class InvoiceIn(BaseModel):
    invoice_no: str | None = None
    created_at: datetime | None = None
    customer_name: str = "Walk-in Customer"
    customer_phone: str = ""
    customer_address: str = ""
    customer_gstin: str = ""
    invoice_type: Literal["gst", "non_gst"] = "non_gst"
    supply_type: Literal["intra", "inter"] = "intra"
    place_of_supply: str = ""
    notes: str = ""
    vehicle_no: str = ""
    other_charges: float = Field(default=0, ge=0)
    discount: float = Field(default=0, ge=0)
    shop_snapshot: ShopIn | None = None
    items: list[ItemIn] = Field(min_length=1)
