"""Shared rendering helpers for kinetic lyric themes."""

from __future__ import annotations

import os

from PIL import Image, ImageDraw, ImageFont

WIDTH = 1080
HEIGHT = 1920
FPS = 30

FONT_FILES = {
    "regular": ("DejaVuSans.ttf", "LiberationSans-Regular.ttf"),
    "bold": ("DejaVuSans-Bold.ttf", "LiberationSans-Bold.ttf"),
    "mono": ("LiberationMono-Regular.ttf", "DejaVuSansMono.ttf", "DejaVuSans.ttf"),
}

FONT_DIRS = (
    "/usr/share/fonts/truetype",
    "/usr/share/fonts",
    os.path.expanduser("~/.local/share/fonts"),
    os.path.join(os.path.dirname(os.path.dirname(os.path.abspath(__file__))), "fonts"),
)


def clamp(value, low, high):
    return max(low, min(high, value))


def ease_out(progress):
    progress = clamp(progress, 0.0, 1.0)
    return 1.0 - (1.0 - progress) ** 3


def mix(first, second, amount):
    amount = clamp(amount, 0.0, 1.0)
    return tuple(int(round(first[i] + (second[i] - first[i]) * amount)) for i in range(3))


class FontBook:
    def __init__(self, font_dir=None):
        self.dirs = []
        if font_dir:
            self.dirs.extend([part for part in font_dir.split(os.pathsep) if part])
        self.dirs.extend(FONT_DIRS)
        self._index = None
        self._cache = {}

    def _scan(self):
        if self._index is None:
            index = {}
            for root in self.dirs:
                if os.path.isfile(root):
                    index[os.path.basename(root)] = root
                    continue
                if not os.path.isdir(root):
                    continue
                for directory, _, names in os.walk(root):
                    for name in names:
                        if name.lower().endswith((".ttf", ".otf")):
                            index.setdefault(name, os.path.join(directory, name))
            self._index = index
        return self._index

    def path(self, kind):
        index = self._scan()
        for name in FONT_FILES[kind]:
            if name in index:
                return index[name]
        raise RuntimeError(
            "Font TTF tidak ditemukan. Pasang fonts-dejavu-core dan fonts-liberation, "
            "atau berikan --font-dir /path/ke/font"
        )

    def get(self, kind, size):
        key = (kind, int(size))
        if key not in self._cache:
            self._cache[key] = ImageFont.truetype(self.path(kind), int(size))
        return self._cache[key]

    def regular(self, size):
        return self.get("regular", size)

    def bold(self, size):
        return self.get("bold", size)

    def mono(self, size):
        return self.get("mono", size)


def wrap_text(text, font, max_width):
    if not text:
        return [""]
    rows = []
    current = ""
    for word in text.split():
        candidate = f"{current} {word}".strip()
        if font.getlength(candidate) <= max_width or not current:
            current = candidate
        else:
            rows.append(current)
            current = word
    if current:
        rows.append(current)
    result = []
    for row in rows:
        if font.getlength(row) <= max_width:
            result.append(row)
            continue
        piece = ""
        for char in row:
            if font.getlength(piece + char) > max_width and piece:
                result.append(piece)
                piece = char
            else:
                piece += char
        if piece:
            result.append(piece)
    return result or [""]


def fit_text(text, font, max_width):
    if font.getlength(text) <= max_width:
        return text
    shortened = text
    while shortened and font.getlength(shortened + "…") > max_width:
        shortened = shortened[:-1]
    return shortened + "…"


class BaseTheme:
    NAME = "base"

    def __init__(self, meta, lines, font_dir=None):
        self.meta = meta
        self.lines = lines
        self.fonts = FontBook(font_dir)
        self._background = None
        self._frame = None

    def background(self):
        if self._background is None:
            self._background = self.build_background()
        return self._background

    def render(self, time_seconds, context):
        if self._frame is None:
            self._frame = Image.new("RGB", (WIDTH, HEIGHT))
        self._frame.paste(self.background())
        self.draw(self._frame, time_seconds, context)
        return self._frame

    def build_background(self):
        raise NotImplementedError

    def draw(self, frame, time_seconds, context):
        raise NotImplementedError
