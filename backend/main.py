"""抱佛脚自习室 API. Run from the backend folder: python main.py"""
import logging
import socket
import time

from dotenv import load_dotenv
from fastapi import FastAPI, Request
from fastapi.middleware.cors import CORSMiddleware

import chat
import plan
import report

load_dotenv()

logging.basicConfig(level=logging.INFO, format="%(message)s")
log = logging.getLogger("api")

app = FastAPI(title="抱佛脚自习室 API")
app.add_middleware(CORSMiddleware, allow_origins=["*"], allow_methods=["*"], allow_headers=["*"])


@app.middleware("http")
async def log_requests(request: Request, call_next):
    start = time.perf_counter()
    response = await call_next(request)
    ms = (time.perf_counter() - start) * 1000
    log.info("%s %s -> %s (%.1f ms)", request.method, request.url.path, response.status_code, ms)
    return response


@app.get("/")
def home():
    return {
        "name": "抱佛脚自习室 API",
        "health": "/health",
        "docs": "/docs",
        "app": "The study room page runs separately: open http://localhost:5500 (see README).",
    }


@app.get("/health")
def health():
    return {"ok": True}


app.include_router(plan.router)
app.include_router(chat.router)
app.include_router(report.router)


def local_ip() -> str:
    """The Wi-Fi address other laptops can use. No data is sent."""
    sock = socket.socket(socket.AF_INET, socket.SOCK_DGRAM)
    try:
        sock.connect(("8.8.8.8", 80))
        return sock.getsockname()[0]
    except OSError:
        return "127.0.0.1"
    finally:
        sock.close()


if __name__ == "__main__":
    import uvicorn

    print(f"抱佛脚自习室 API: http://{local_ip()}:8000  (this laptop: http://localhost:8000)")
    uvicorn.run(app, host="0.0.0.0", port=8000)
