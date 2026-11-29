"""Theme registry."""

import importlib

THEMES = ("whatsapp", "imessage", "terminal", "vscode", "notes")


def load_theme(name, meta, lines, font_dir=None):
    if name not in THEMES:
        raise ValueError(f"Tema tidak dikenal: {name}. Pilih: {', '.join(THEMES)}")
    module = importlib.import_module(f"{__package__}.{name}")
    return module.Theme(meta, lines, font_dir)
