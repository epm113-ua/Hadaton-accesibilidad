"""Recorre la demo en Chrome sin interfaz (412 px, como un móvil) y guarda una captura por pantalla.

Uso, desde la carpeta web/ y con la demo servida en http://localhost:8765:
    python3 -m http.server 8765 &
    python3 -I demo/capturas.py <carpeta_salida>
"""
import sys
from pathlib import Path

from playwright.sync_api import sync_playwright

salida = Path(sys.argv[1])
salida.mkdir(parents=True, exist_ok=True)


def titulo(page, texto, timeout=15000):
    page.wait_for_function("t => document.querySelector('h1')?.textContent.trim() === t", arg=texto, timeout=timeout)


with sync_playwright() as p:
    navegador = p.chromium.launch(executable_path="/usr/bin/google-chrome", args=["--no-sandbox"])
    page = navegador.new_page(viewport={"width": 412, "height": 915}, device_scale_factor=2)
    errores = []
    page.on("pageerror", lambda e: errores.append(str(e)))
    page.on("console", lambda m: errores.append(m.text) if m.type == "error" else None)
    # Vídeo simulado: sin cámara, una cara que acaba bien colocada.
    page.goto("http://localhost:8765/demo/index.html?video=simulado")

    capturas = []

    def captura(nombre):
        page.wait_for_timeout(150)
        page.screenshot(path=str(salida / f"{len(capturas) + 1:02d}-{nombre}.png"), full_page=True)
        foco = page.evaluate("document.activeElement?.tagName + ' ' + (document.activeElement?.textContent || '').trim().slice(0, 40)")
        capturas.append((nombre, foco))

    captura("queremos-asegurarnos")
    page.click("#leer")
    page.click("#verificar")
    titulo(page, "Vamos a leer el chip de tu DNI")
    captura("inicio")
    page.click("text=Empezar")
    titulo(page, "Escribe el CAN de tu DNI")
    page.fill("#hdn-can", "1234")
    captura("can-incompleto")
    page.fill("#hdn-can", "123456")
    page.click("text=Continuar")
    titulo(page, "Acerca tu DNI al móvil")
    captura("acerca-dni")
    page.wait_for_function("document.querySelector('.hdn-estado')?.textContent === 'Chip encontrado. No lo muevas.'", timeout=10000)
    captura("leyendo")
    titulo(page, "¿Son correctos tus datos?")
    captura("datos")
    page.click("text=Sí, son mis datos")
    titulo(page, "Ahora, un breve vídeo")
    captura("video")
    page.click("text=Empezar el vídeo")
    page.wait_for_timeout(4500)
    captura("video-guiado")
    titulo(page, "Hemos recibido tu identificación", timeout=30000)
    captura("enviada")
    page.click("text=Continuar")
    titulo(page, "Paso 4/6")
    captura("paso-4")

    anchura = page.evaluate("document.documentElement.scrollWidth > window.innerWidth")
    for nombre, foco in capturas:
        print(f"{nombre:22s} foco: {foco}")
    print("errores:", errores or "ninguno", "| desborda en horizontal:", anchura)
    navegador.close()
