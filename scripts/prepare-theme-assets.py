#!/usr/bin/env python3
"""Gera os PNGs finais em public/themes/ a partir dos pacotes locais em assets/.

Ferramenta manual de desenvolvimento (requer Python 3 + Pillow). Nao faz parte do
build do Vite nem da CI: os PNGs gerados sao versionados em public/themes/.

Temas incluidos: Theme1, Theme2, Theme4 (light/dark) e Theme6 (back1/back2).
Theme3 (sem verso e naipes monocromaticos) e Theme5 (licenca proibe redistribuicao)
sao intencionalmente ignorados, assim como a pasta assets/ bruta.
"""

from pathlib import Path
from PIL import Image

ROOT = Path(__file__).resolve().parent.parent
ASSETS = ROOT / "assets"
OUT = ROOT / "public" / "themes"

SUITS = ("clubs", "diamonds", "hearts", "spades")
RANKS = range(1, 14)

# Theme1: folha 655x248, cartas 33x50 em x = 49 + 43*col, y = 7 + 60*row.
# Colunas: 2..10 (0..8), J (9), Q (10), K (11), A (12). Col 13 contem versos/coringas.
T1_CELL_W, T1_CELL_H = 33, 50
T1_ORIGIN_X, T1_ORIGIN_Y, T1_STEP_X, T1_STEP_Y = 49, 7, 43, 60
T1_ROW_BY_SUIT = {"clubs": 0, "spades": 1, "diamonds": 2, "hearts": 3}
T1_BACK_COL, T1_BACK_ROW = 13, 0

T2_FOLDER_BY_SUIT = {"clubs": "club", "diamonds": "diamond", "hearts": "heart", "spades": "spade"}
T2_SIZE = (100, 144)

T4_SUFFIX_BY_SUIT = {"clubs": "C", "spades": "P", "diamonds": "D", "hearts": "H"}
T4_LABEL_BY_RANK = {1: "A", 11: "J", 12: "Q", 13: "K", **{r: str(r) for r in range(2, 11)}}

T6_CODE_BY_SUIT = {"clubs": "c", "diamonds": "d", "hearts": "h", "spades": "s"}
T6_CODE_BY_RANK = {1: "a", 11: "j", 12: "q", 13: "k", **{r: str(r) for r in range(2, 11)}}


def theme1_tile(suit: str, rank: int) -> Image.Image:
    sheet = Image.open(ASSETS / "Theme1.png").convert("RGBA")
    col = 12 if rank == 1 else rank - 2
    row = T1_ROW_BY_SUIT[suit]
    x = T1_ORIGIN_X + T1_STEP_X * col
    y = T1_ORIGIN_Y + T1_STEP_Y * row
    return sheet.crop((x, y, x + T1_CELL_W, y + T1_CELL_H))


def theme1_back() -> Image.Image:
    sheet = Image.open(ASSETS / "Theme1.png").convert("RGBA")
    x = T1_ORIGIN_X + T1_STEP_X * T1_BACK_COL
    y = T1_ORIGIN_Y + T1_STEP_Y * T1_BACK_ROW
    return sheet.crop((x, y, x + T1_CELL_W, y + T1_CELL_H))


def theme2_face(suit: str, rank: int) -> Image.Image:
    folder = T2_FOLDER_BY_SUIT[suit]
    im = Image.open(ASSETS / "Theme2" / folder / f"{rank}_{folder}.png").convert("RGBA")
    return im if im.size == T2_SIZE else im.resize(T2_SIZE, Image.Resampling.LANCZOS)


def theme2_back() -> Image.Image:
    return Image.open(ASSETS / "Theme2" / "card back" / "card_back.png").convert("RGBA")


def theme4_face(variant: str, suit: str, rank: int) -> Image.Image:
    path = ASSETS / "Theme4" / variant / f"{T4_LABEL_BY_RANK[rank]}-{T4_SUFFIX_BY_SUIT[suit]}.png"
    return Image.open(path).convert("RGBA")


def theme4_back(variant: str) -> Image.Image:
    return Image.open(ASSETS / "Theme4" / variant / "BACK.png").convert("RGBA")


def theme6_face(suit: str, rank: int) -> Image.Image:
    name = f"{T6_CODE_BY_SUIT[suit]}{T6_CODE_BY_RANK[rank]}.png"
    return Image.open(ASSETS / "Theme6" / name).convert("RGBA")


def theme6_back(back_file: str) -> Image.Image:
    return Image.open(ASSETS / "Theme6" / back_file).convert("RGBA")


def export_theme(theme_id: str, face, back) -> None:
    folder = OUT / theme_id
    folder.mkdir(parents=True, exist_ok=True)
    for suit in SUITS:
        for rank in RANKS:
            face(suit, rank).save(folder / f"{suit}-{rank}.png", format="PNG", optimize=True)
    back().save(folder / "back.png", format="PNG", optimize=True)
    print(f"{theme_id}: 53 arquivos gravados em {folder.relative_to(ROOT)}")


def main() -> None:
    export_theme("theme1", theme1_tile, theme1_back)
    export_theme("theme2", theme2_face, theme2_back)
    export_theme("theme4-light", lambda s, r: theme4_face("light", s, r), lambda: theme4_back("light"))
    export_theme("theme4-dark", lambda s, r: theme4_face("dark", s, r), lambda: theme4_back("dark"))
    export_theme("theme6-blue", theme6_face, lambda: theme6_back("back1.png"))
    export_theme("theme6-red", theme6_face, lambda: theme6_back("back2.png"))


if __name__ == "__main__":
    main()
