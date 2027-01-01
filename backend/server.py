
from pathlib import Path

from fastapi import FastAPI, HTTPException
from fastapi.responses import FileResponse
from fastapi.staticfiles import StaticFiles

# Initialize FastAPI
app = FastAPI(title="ShopBill API")

# Project directories
BASE_DIR = Path(__file__).resolve().parent.parent
FRONTEND_DIST = BASE_DIR / "frontend" / "dist"

# Serve Vite frontend
if FRONTEND_DIST.exists():

    assets_dir = FRONTEND_DIST / "assets"

    if assets_dir.exists():
        app.mount(
            "/assets",
            StaticFiles(directory=str(assets_dir)),
            name="assets"
        )

    @app.get("/")
    async def serve_home():
        return FileResponse(FRONTEND_DIST / "index.html")

    @app.get("/{full_path:path}")
    async def serve_frontend(full_path: str):

        if full_path.startswith("api/"):
            raise HTTPException(status_code=404)

        file_path = (FRONTEND_DIST / full_path).resolve()

        if (
            file_path.is_file()
            and FRONTEND_DIST.resolve() in file_path.parents
        ):
            return FileResponse(file_path)

        return FileResponse(FRONTEND_DIST / "index.html")

else:
    @app.get("/")
    async def frontend_not_built():
        return {
            "message": "Run the Vite frontend or build it with npm run build."
        }


        if file_path.is_file() and FRONTEND_DIST.resolve() in file_path.parents:
            return FileResponse(file_path)

        return FileResponse(FRONTEND_DIST / "index.html")
