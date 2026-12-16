"""Serve the built React application alongside the API in Docker."""

from pathlib import PurePosixPath

from fastapi import Request
from fastapi.responses import FileResponse
from fastapi.staticfiles import StaticFiles

from backend.main import app

static_files = StaticFiles(directory="dist", html=True)


@app.get("/{path:path}", include_in_schema=False)
async def frontend(path: str, request: Request):
    # BrowserRouter needs index.html when a page is opened directly.
    if (
        path.split("/", 1)[0] != "api"
        and not PurePosixPath(path).suffix
        and "text/html" in request.headers.get("accept", "")
    ):
        return FileResponse("dist/index.html")
    return await static_files.get_response(static_files.get_path(request.scope), request.scope)
