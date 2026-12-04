"""Rend les captures du mod bulles-messages pour le README.

Lit les couleurs, l'arrondi et les marges dans bulles-messages/hooks/register.ts,
dessine une conversation d'exemple en clair et en sombre, puis la fait capturer
par Edge headless (2x, fond transparent autour de la carte).

Usage : python scripts/capture-bulles.py
Sortie : docs/captures/bulles-clair.png et docs/captures/bulles-sombre.png
"""
import pathlib
import re
import subprocess
import sys
import tempfile
import time

RACINE = pathlib.Path(__file__).resolve().parent.parent
SOURCE = RACINE / "bulles-messages" / "hooks" / "register.ts"
SORTIE = RACINE / "docs" / "captures"
EDGE = pathlib.Path(r"C:\Program Files (x86)\Microsoft\Edge\Application\msedge.exe")

LARGEUR, HAUTEUR = 900, 300

# Fond et texte de la conversation, proches de ceux de l'application.
APP = {
    "clair": {"page": "#faf9f5", "texte": "#29261b", "bord": "#e8e5da"},
    "sombre": {"page": "#262624", "texte": "#ecebe4", "bord": "#3a3936"},
}

MESSAGES = [
    ("user", "Peux-tu ajouter un test pour l'export CSV ?"),
    ("claude", "Bien sûr. J'ajoute un test qui exporte trois lignes d'exemple, "
               "puis vérifie l'en-tête, le séparateur et l'encodage du fichier produit."),
    ("user", "Parfait, lance-le."),
]


def lire_look() -> dict:
    ts = SOURCE.read_text(encoding="utf-8")
    look = {}
    for mode in ("light", "dark"):
        ligne = re.search(mode + r": \{([^}]*)\}", ts)
        if not ligne:
            sys.exit(f"Couleurs du mode {mode} introuvables dans {SOURCE}")
        couleurs = dict(re.findall(r"'([a-z-]+)': '(#[0-9a-f]{6})'", ligne.group(1)))
        look[mode] = (couleurs["bg-user-message"], couleurs["text-user-message"])
    for cle in ("radius", "paddingX", "paddingY"):
        look[cle] = int(re.search(cle + r": (\d+)", ts).group(1))
    return look


def page(mode: str, look: dict) -> str:
    app = APP[mode]
    fond, texte = look["light" if mode == "clair" else "dark"]
    lignes = []
    for qui, mot in MESSAGES:
        if qui == "user":
            lignes.append(f'<div class="u"><div class="bulle">{mot}</div></div>')
        else:
            lignes.append(f'<div class="c">{mot}</div>')
    return f"""<!DOCTYPE html><html><head><meta charset="utf-8"><style>
html, body {{ margin: 0; background: transparent; }}
body {{ width: {LARGEUR}px; height: {HAUTEUR}px; display: flex;
  align-items: center; justify-content: center; }}
.carte {{ width: {LARGEUR - 40}px; box-sizing: border-box; padding: 30px 36px;
  background: {app['page']}; color: {app['texte']}; border: 1px solid {app['bord']};
  border-radius: 18px; font: 16px/25px "Segoe UI", system-ui, sans-serif;
  display: flex; flex-direction: column; gap: 22px; }}
.u {{ display: flex; justify-content: flex-end; }}
.bulle {{ max-width: 72%; background: {fond}; color: {texte};
  border-radius: {look['radius']}px; padding: {look['paddingY']}px {look['paddingX']}px; }}
.c {{ max-width: 88%; }}
</style></head><body><div class="carte">{''.join(lignes)}</div></body></html>"""


def main() -> None:
    look = lire_look()
    SORTIE.mkdir(parents=True, exist_ok=True)
    # Edge garde un moment le verrou de son profil : nettoyage sans erreur.
    with tempfile.TemporaryDirectory(ignore_cleanup_errors=True) as tmp:
        for mode in ("clair", "sombre"):
            html = pathlib.Path(tmp) / f"bulles-{mode}.html"
            html.write_text(page(mode, look), encoding="utf-8")
            png = SORTIE / f"bulles-{mode}.png"
            png.unlink(missing_ok=True)
            subprocess.run([
                str(EDGE), "--headless", "--disable-gpu", "--hide-scrollbars",
                "--force-device-scale-factor=2", "--default-background-color=00000000",
                f"--user-data-dir={pathlib.Path(tmp) / ('profil-' + mode)}",
                f"--window-size={LARGEUR},{HAUTEUR}", f"--screenshot={png}", html.as_uri(),
            ], check=True, capture_output=True)
            # Le lanceur d'Edge rend la main avant que l'image soit écrite.
            for _ in range(100):
                if png.exists() and png.stat().st_size > 0:
                    break
                time.sleep(0.2)
            else:
                sys.exit(f"Edge n'a pas produit {png}")
            time.sleep(0.5)
            print(png.relative_to(RACINE))


if __name__ == "__main__":
    main()
