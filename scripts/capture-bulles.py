"""Rend les captures du mod bulles-messages pour le README.

Lit les couleurs, le dessin et le contour encre des bulles, l'ombre et les marges dans
bulles-messages/hooks/register.tsx, dessine une conversation d'exemple en clair
et en sombre (avec la trame de points en fond), puis la fait capturer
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
import urllib.parse

RACINE = pathlib.Path(__file__).resolve().parent.parent
SOURCE = RACINE / "bulles-messages" / "hooks" / "register.tsx"
SORTIE = RACINE / "docs" / "captures"
EDGE = pathlib.Path(r"C:\Program Files (x86)\Microsoft\Edge\Application\msedge.exe")

LARGEUR, HAUTEUR = 900, 360

# Fond et texte de la conversation, proches de ceux de l'application, et
# couleur pour la trame de points.
APP = {
    "clair": {"page": "#faf9f5", "texte": "#29261b", "bord": "#e8e5da", "point": "rgba(0,0,0,0.13)"},
    "sombre": {"page": "#262624", "texte": "#ecebe4", "bord": "#3a3936", "point": "rgba(255,255,255,0.09)"},
}

MESSAGES = [
    ("user", "Peux-tu ajouter un test pour l'export CSV ?"),
    ("assistant", "Bien sûr. J'ajoute un test qui exporte trois lignes d'exemple, "
                  "puis vérifie l'en-tête, le séparateur et l'encodage du fichier produit."),
    ("user", "Parfait, lance-le."),
]


def lire_look() -> dict:
    ts = SOURCE.read_text(encoding="utf-8")
    look = {}
    for mode in ("light", "dark"):
        bloc = re.search(mode + r": \{([^}]*)\}", ts)
        if not bloc:
            sys.exit(f"Couleurs du mode {mode} introuvables dans {SOURCE}")
        look[mode] = dict(re.findall(r"'([a-z-]+)': '(#[0-9a-f]{6})'", bloc.group(1)))
    # Les bulles à queue : marges, chemins, découpe en neuf et ombre.
    look["paddingX"] = int(re.search(r"paddingX: (\d+)", ts).group(1))
    look["paddingTop"] = int(re.search(r"paddingTop: (\d+)", ts).group(1))
    look["paddingBottom"] = sum(map(int, re.search(r"paddingBottom: ([\d +]+)", ts).group(1).split("+")))
    look["viewBox"] = int(re.search(r"viewBox: (\d+)", ts).group(1))
    # Un contour par bulle, écrit en deux morceaux de chaîne collés par « + ».
    contour = lambda nom: "".join(re.findall(r"'([^']+)'", re.search(
        nom + r" =\s*((?:'[^']+'\s*\+?\s*)+)", ts).group(1)))
    look["contours"] = {"user": contour("CONTOUR"), "assistant": contour("CONTOUR_CLAUDE")}
    look["encre"] = int(re.search(r"ENCRE = (\d+)", ts).group(1))
    look["decoupe"] = [int(n) for n in re.search(r"DECOUPE = \[([\d, ]+)\]", ts).group(1).split(",")]
    ombre = re.search(r"OMBRE = \{ y: (\d+), blur: (\d+), color: '(#[0-9a-f]+)' \}", ts)
    look["ombre"] = f"drop-shadow(0 {ombre.group(1)}px {int(ombre.group(2)) // 2}px {ombre.group(3)})"
    return look


def dessin(look: dict, qui: str, couleur: str, encre: str) -> str:
    """Le dessin d'une bulle en SVG (fond + contour encre), pour border-image."""
    v = look["viewBox"]
    d = look["contours"][qui]
    chemins = (f'<path d="{d}" fill="{couleur}"/>'
               f'<path d="{d}" fill="none" stroke="{encre}" stroke-width="{look["encre"]}" '
               f'vector-effect="non-scaling-stroke" stroke-linejoin="round"/>')
    svg = f'<svg xmlns="http://www.w3.org/2000/svg" width="{v}" height="{v}" viewBox="0 0 {v} {v}">{chemins}</svg>'
    return "data:image/svg+xml," + urllib.parse.quote(svg)


def page(mode: str, look: dict) -> str:
    app = APP[mode]
    c = look["light" if mode == "clair" else "dark"]
    decoupe = " ".join(f"{n}px" for n in look["decoupe"])
    tranches = " ".join(map(str, look["decoupe"]))
    lignes = "".join(f'<div class="{qui}"><div class="bulle"><span>{mot}</span></div></div>'
                     for qui, mot in MESSAGES)
    regles = "".join(f"""
.{qui} .bulle {{ color: {c[f'text-{qui}-message']}; }}
.{qui} .bulle::before {{ border-image: url("{dessin(look, qui, c[f'bg-{qui}-message'], c[f'text-{qui}-message'])}") {tranches} fill stretch; }}"""
                     for qui in ("user", "assistant"))
    return f"""<!DOCTYPE html><html><head><meta charset="utf-8"><style>
html, body {{ margin: 0; background: transparent; }}
body {{ width: {LARGEUR}px; height: {HAUTEUR}px; display: flex;
  align-items: center; justify-content: center; }}
.carte {{ width: {LARGEUR - 40}px; box-sizing: border-box; padding: 30px 36px;
  background-color: {app['page']}; color: {app['texte']}; border: 1px solid {app['bord']};
  background-image: radial-gradient(circle at 5px 5px, {app['point']} 1.3px, transparent 1.5px);
  background-size: 10px 10px;
  border-radius: 18px; font: 16px/25px "Segoe UI", system-ui, sans-serif;
  display: flex; flex-direction: column; gap: 16px; }}
.user {{ display: flex; justify-content: flex-end; }}
.assistant {{ display: flex; justify-content: flex-start; }}
.user .bulle {{ max-width: 72%; }}
.assistant .bulle {{ max-width: 88%; }}
.bulle {{ position: relative;
  padding: {look['paddingTop']}px {look['paddingX']}px {look['paddingBottom']}px; }}
.bulle span {{ position: relative; }}
.bulle::before {{ content: ""; position: absolute; inset: 0; box-sizing: border-box;
  border-style: solid; border-width: {decoupe}; filter: {look['ombre']}; }}{regles}
</style></head><body><div class="carte">{lignes}</div></body></html>"""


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
