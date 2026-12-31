#!/usr/bin/env python3
"""Gera os PNGs finais em public/themes/ a partir dos pacotes locais em assets/.

Ferramenta manual de desenvolvimento (requer Python 3 + Pillow). Nao faz parte do
build do Vite nem da CI: os PNGs gerados sao versionados em public/themes/.

Temas incluidos: Theme1, Theme2, Theme3, Theme4 (light/dark), Theme5 e Theme6.
Theme3 usa faces black/ (coral escuro) e gera verso sintetico (pacote local sem verso).
Theme5 usa CuteCards.png (Dani Maccari) com verso r2c14; sua licenca proibe redistribuicao.
A pasta assets/ bruta permanece local (gitignored) e nunca e commitada.
"""

from pathlib import Path
from PIL import Image, ImageDraw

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

T3_PREFIX_BY_SUIT = {"clubs": "Clovers", "diamonds": "Tiles", "hearts": "Hearts", "spades": "Pikes"}
T3_LABEL_BY_RANK = {1: "A", 11: "Jack", 12: "Queen", 13: "King", **{r: str(r) for r in range(2, 11)}}
T3_TARGET_SIZE = (104, 146)
T3_BG = (77, 77, 77, 255)
T3_INK = (255, 85, 85, 255)

T5_ROW_BY_SUIT = {"clubs": 0, "diamonds": 1, "spades": 2, "hearts": 3}
T5_CELL_W, T5_CELL_H = 100, 144
T5_TARGET_SIZE = (104, 146)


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


def theme3_face(suit: str, rank: int) -> Image.Image:
    name = f"{T3_PREFIX_BY_SUIT[suit]}_{T3_LABEL_BY_RANK[rank]}_black.png"
    im = Image.open(ASSETS / "Theme3" / "black" / name).convert("RGBA")
    return im.resize(T3_TARGET_SIZE, Image.Resampling.LANCZOS)


def theme3_back() -> Image.Image:
    # Theme3 local package has no back card; synthesize one in the same coral/dark style.
    w, h = T3_TARGET_SIZE
    im = Image.new("RGBA", (w, h), (0, 0, 0, 0))
    draw = ImageDraw.Draw(im)
    draw.rounded_rectangle((0, 0, w - 1, h - 1), radius=8, fill=T3_BG, outline=T3_INK, width=2)
    draw.rounded_rectangle((5, 5, w - 6, h - 6), radius=6, outline=T3_INK, width=1)
    # Simple geometric diamond pattern.
    for y in range(14, h - 14, 14):
        for x in range(10, w - 10, 14):
            diamond = [(x, y - 4), (x + 4, y), (x, y + 4), (x - 4, y)]
            draw.polygon(diamond, outline=T3_INK)
    # Center emblem.
    cx, cy = w // 2, h // 2
    draw.rectangle((cx - 10, cy - 14, cx + 10, cy + 14), outline=T3_INK, width=2)
    draw.line((cx - 10, cy - 14, cx + 10, cy + 14), fill=T3_INK, width=1)
    draw.line((cx + 10, cy - 14, cx - 10, cy + 14), fill=T3_INK, width=1)
    return im


def theme5_face(suit: str, rank: int) -> Image.Image:
    sheet = Image.open(ASSETS / "Theme5" / "CuteCards.png").convert("RGBA")
    col = rank - 1  # A,2..10,J,Q,K in cols 0..12
    row = T5_ROW_BY_SUIT[suit]
    x = col * T5_CELL_W
    y = row * T5_CELL_H
    card = sheet.crop((x, y, x + T5_CELL_W, y + T5_CELL_H))
    return card.resize(T5_TARGET_SIZE, Image.Resampling.LANCZOS)


def theme5_back() -> Image.Image:
    sheet = Image.open(ASSETS / "Theme5" / "CuteCards.png").convert("RGBA")
    # Official geometric dark-diamond back (row 2, col 14).
    col, row = 14, 2
    x = col * T5_CELL_W
    y = row * T5_CELL_H
    card = sheet.crop((x, y, x + T5_CELL_W, y + T5_CELL_H))
    return card.resize(T5_TARGET_SIZE, Image.Resampling.LANCZOS)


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
    export_theme("theme3", theme3_face, theme3_back)
    export_theme("theme4-light", lambda s, r: theme4_face("light", s, r), lambda: theme4_back("light"))
    export_theme("theme4-dark", lambda s, r: theme4_face("dark", s, r), lambda: theme4_back("dark"))
    export_theme("theme5", theme5_face, theme5_back)
    export_theme("theme6-blue", theme6_face, lambda: theme6_back("back1.png"))
    export_theme("theme6-red", theme6_face, lambda: theme6_back("back2.png"))


if __name__ == "__main__":
    main()
