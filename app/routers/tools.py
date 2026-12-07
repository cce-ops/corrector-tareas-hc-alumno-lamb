"""Página de la herramienta: demo sin LMS y lanzamiento LTI real."""

from fastapi import APIRouter, Request
from fastapi.responses import HTMLResponse
from fastapi.templating import Jinja2Templates

from .. import sessions

router = APIRouter()
templates = Jinja2Templates(directory="app/templates")


def _ctx(request: Request, demo: bool) -> dict:
    if demo:
        token = "demo"
    else:
        token = sessions.resolve_session(request)["token"]
    return {"session_token": token}


@router.get("/demo/corrector", response_class=HTMLResponse)
def demo_page(request: Request):
    return templates.TemplateResponse(request, "corrector.html", _ctx(request, True))


@router.get("/tools/corrector", response_class=HTMLResponse)
def tools_page(request: Request):
    try:
        ctx = _ctx(request, False)
    except ValueError:
        return HTMLResponse(
            "<h1>Sesión no válida</h1><p>Esta herramienta debe abrirse desde Atenea. "
            "Para probarla sin LMS usa <a href='/demo/corrector'>/demo/corrector</a>.</p>",
            status_code=401,
        )
    return templates.TemplateResponse(request, "corrector.html", ctx)


@router.get("/tools", response_class=HTMLResponse)
def tools_alias(request: Request):
    """Compatibilidad con la redirección por defecto del lanzamiento LTI."""
    return tools_page(request)
