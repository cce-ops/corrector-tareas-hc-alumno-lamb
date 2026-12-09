"""Corrector de Tareas HC — Alumno (LAMB, LTI 1.1).

Feedback formativo para alumnos: suben entregas, la IA (BYOK) rellena el
simulador y devuelve comentarios. Sin envío de notas al LMS.
"""

from fastapi import FastAPI
from fastapi.responses import JSONResponse
from fastapi.staticfiles import StaticFiles

from . import db, settings_store
from .routers import admin, api, lti_launch, tools

app = FastAPI(title="Corrector HC — Alumno (LAMB)", docs_url=None, redoc_url=None)


@app.on_event("startup")
def _startup() -> None:
    db.init_db()
    settings_store.seed_from_env()


@app.get("/healthz")
def healthz() -> JSONResponse:
    return JSONResponse({"status": "ok"})


app.include_router(admin.router)
app.include_router(lti_launch.router)
app.include_router(tools.router)
app.include_router(api.router)

app.mount("/static", StaticFiles(directory="app/static"), name="static")
