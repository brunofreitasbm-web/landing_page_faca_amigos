#!/usr/bin/env python3
"""Gera os ícones PNG quadrados e maskable do PWA Hub Gestão a partir de public/img/logo-simbolo.png."""
from pathlib import Path
from PIL import Image, ImageDraw

ROOT = Path(__file__).resolve().parent.parent
SRC = ROOT / "public" / "img" / "logo-simbolo.png"
OUT = ROOT / "public" / "img"
BG = (26, 63, 53, 255)  # #1A3F35 (--tinta do Hub)


def gerar_icone(tamanho: int, margem_pct: float, destino: Path, canto_arredondado: bool = False) -> None:
    base = Image.new("RGBA", (tamanho, tamanho), BG)
    logo = Image.open(SRC).convert("RGBA")

    # Recorta bordas transparentes extras para centralização óptica precisa
    bbox = logo.getbbox()
    if bbox:
        logo = logo.crop(bbox)

    area = int(round(tamanho * (1 - 2 * margem_pct)))
    logo.thumbnail((area, area), Image.Resampling.LANCZOS)

    x = (tamanho - logo.width) // 2
    y = (tamanho - logo.height) // 2
    base.alpha_composite(logo, (x, y))

    if canto_arredondado:
        mask = Image.new("L", (tamanho, tamanho), 0)
        draw = ImageDraw.Draw(mask)
        raio = int(round(tamanho * 0.22))
        draw.rounded_rectangle([(0, 0), (tamanho - 1, tamanho - 1)], radius=raio, fill=255)
        saida = Image.new("RGBA", (tamanho, tamanho), (0, 0, 0, 0))
        saida.paste(base, (0, 0), mask)
        saida.save(destino, format="PNG", optimize=True)
    else:
        base.convert("RGB").save(destino, format="PNG", optimize=True)


def main() -> None:
    if not SRC.exists():
        raise SystemExit(f"Arquivo fonte não encontrado: {SRC}")

    gerar_icone(192, 0.16, OUT / "hub-icon-192.png", canto_arredondado=True)
    gerar_icone(512, 0.16, OUT / "hub-icon-512.png", canto_arredondado=True)
    gerar_icone(512, 0.22, OUT / "hub-icon-maskable-512.png", canto_arredondado=False)
    gerar_icone(180, 0.16, OUT / "hub-apple-touch-icon.png", canto_arredondado=False)
    print("Ícones do Hub Gestão gerados com sucesso em public/img/.")


if __name__ == "__main__":
    main()
