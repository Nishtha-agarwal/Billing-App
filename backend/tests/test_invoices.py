import os
import tempfile
import unittest
from pathlib import Path

_test_dir = tempfile.TemporaryDirectory()
os.environ["DATABASE_URL"] = "sqlite:///" + (Path(_test_dir.name) / "test.db").as_posix()

from app.database import SessionLocal, engine
from app import main, schemas

class InvoiceTests(unittest.TestCase):
    @classmethod
    def tearDownClass(cls):
        engine.dispose()
        _test_dir.cleanup()

    def setUp(self):
        self.db = SessionLocal()

    def tearDown(self):
        self.db.close()

    def test_gst_and_snapshot(self):
        main.put_shop(schemas.ShopIn(name="Test shop", bank_name="Test bank"), self.db)
        invoice = main.create_invoice(schemas.InvoiceIn(
            customer_name="Test customer", invoice_type="gst", supply_type="inter",
            items=[schemas.ItemIn(product_name="Item", quantity=2, unit_price=100, gst_rate=18)]
        ), self.db)
        self.assertEqual(invoice["subtotal"], 200)
        self.assertEqual(invoice["tax_total"], 36)
        self.assertEqual(invoice["grand_total"], 236)
        main.put_shop(schemas.ShopIn(name="Changed shop"), self.db)
        self.assertEqual(main.invoice_detail(invoice["id"], self.db)["shop_snapshot"]["name"], "Test shop")

    def test_edit_non_gst(self):
        payload = schemas.InvoiceIn(customer_name="Customer", items=[
            schemas.ItemIn(product_name="Item", quantity=1, unit_price=50, gst_rate=18)])
        invoice = main.create_invoice(payload, self.db)
        self.assertEqual(invoice["tax_total"], 0)
        updated = main.update_invoice(invoice["id"], schemas.InvoiceIn(
            invoice_no=invoice["invoice_no"], customer_name="Updated",
            items=[schemas.ItemIn(product_name="Other", quantity=3, unit_price=10)]
        ), self.db)
        self.assertEqual(updated["grand_total"], 30)
        self.assertEqual(updated["items"][0]["product_name"], "Other")
        self.assertEqual(len(updated["items"]), 1)

    def test_mill_bill_and_numbering(self):
        def bill(**extra):
            return schemas.InvoiceIn(items=[
                schemas.ItemIn(product_name="Chuni", bags=100, quantity=50, unit_price=4500),
                schemas.ItemIn(product_name="Chuni", bags=40, quantity=20, unit_price=3750)], **extra)
        first = main.create_invoice(bill(invoice_no="81", vehicle_no="UP53"), self.db)
        self.assertEqual(first["grand_total"], 300000)
        self.assertEqual(first["items"][0]["bags"], 100)
        second = main.create_invoice(bill(other_charges=500, discount=200), self.db)
        self.assertEqual(second["invoice_no"], "82")
        self.assertEqual(second["grand_total"], 300300)

if __name__ == "__main__":
    unittest.main()
