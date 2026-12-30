from sqlalchemy import inspect, text

def add_missing_invoice_columns(engine):
    # Additive migration for databases created by the original starter.
    additions = {
        "invoices": {
            "customer_address": "VARCHAR DEFAULT ''", "customer_gstin": "VARCHAR DEFAULT ''",
            "place_of_supply": "VARCHAR DEFAULT ''", "notes": "VARCHAR DEFAULT ''",
            "shop_snapshot": "JSON", "vehicle_no": "VARCHAR DEFAULT ''",
            "other_charges": "FLOAT NOT NULL DEFAULT 0", "discount": "FLOAT NOT NULL DEFAULT 0",
        },
        "invoice_items": {"hsn": "VARCHAR DEFAULT ''", "unit": "VARCHAR DEFAULT ''", "bags": "FLOAT NOT NULL DEFAULT 0"},
    }
    with engine.begin() as connection:
        inspector = inspect(connection)
        for table, columns in additions.items():
            existing = {column["name"] for column in inspector.get_columns(table)}
            for name, definition in columns.items():
                if name not in existing:
                    connection.execute(text(f"ALTER TABLE {table} ADD COLUMN {name} {definition}"))
