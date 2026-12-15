"""Start the local FastAPI server from the project directory."""

import os
from pathlib import Path

import uvicorn
from dotenv import load_dotenv

if __name__ == "__main__":
    root = Path(__file__).resolve().parent
    os.chdir(root)
    load_dotenv(root / ".env")
    uvicorn.run("backend.main:app", host="127.0.0.1", port=8000)
