"""Abre el prototipo en Chrome sin interfaz, avanza unos pasos y guarda capturas.

Uso: python3 -I captura_prototipo.py <html> <carpeta_salida>
"""
import sys
from pathlib import Path

from playwright.sync_api import sync_playwright

html = Path(sys.argv[1]).resolve()
out = Path(sys.argv[2])
out.mkdir(parents=True, exist_ok=True)

with sync_playwright() as p:
    browser = p.chromium.launch(executable_path="/usr/bin/google-chrome", args=["--no-sandbox"])
    for name, width, scheme in [("ancho", 1280, "light"), ("movil", 400, "light"), ("ancho-oscuro", 1280, "dark")]:
        page = browser.new_page(viewport={"width": width, "height": 900}, color_scheme=scheme)
        errors = []
        page.on("pageerror", lambda e: errors.append(str(e)))
        page.on("console", lambda m: errors.append(m.text) if m.type == "error" else None)
        page.goto(html.as_uri())
        page.wait_for_timeout(300)
        # Recorrido "DNI de otra persona": 6 pasos (incluye un rechazo)
        page.click("#tab-ajeno")
        for _ in range(6):
            page.click("#pasos .actual button")
        page.wait_for_timeout(200)
        page.screenshot(path=str(out / f"{name}.png"), full_page=True)
        overflow = page.evaluate("document.documentElement.scrollWidth > window.innerWidth")
        print(name, "errores:", errors or "ninguno", "| desborda en horizontal:", overflow)
        page.close()
    browser.close()
