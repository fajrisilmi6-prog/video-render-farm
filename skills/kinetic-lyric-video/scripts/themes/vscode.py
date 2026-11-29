"""VS Code editor theme."""

import math
import random

from PIL import Image, ImageDraw

from .base import BaseTheme, HEIGHT, WIDTH, wrap_text

BG = (30, 30, 30)
CHROME = (37, 37, 38)
ACTIVITY = (24, 24, 24)
SIDEBAR = (37, 37, 38)
FG = (212, 212, 212)
DIM = (110, 118, 129)
STRING = (206, 145, 120)
KEYWORD = (86, 156, 214)
VARIABLE = (156, 220, 254)
STATUS = (0, 122, 204)


class Theme(BaseTheme):
    NAME = "vscode"

    def __init__(self, meta, lines, font_dir=None):
        super().__init__(meta, lines, font_dir)
        self.font = self.fonts.mono(48)
        self.small = self.fonts.regular(32)
        self.tab_font = self.fonts.regular(34)
        self.wrapped = [wrap_text(text, self.font, 600) for _, text in self.lines]
        generator = random.Random(11)
        self.stars = [
            (generator.randint(420, WIDTH - 40),
             generator.randint(220, HEIGHT - 260),
             generator.randint(1, 2),
             generator.random() * 6.28)
            for _ in range(50)
        ]

    def build_background(self):
        image = Image.new("RGB", (WIDTH, HEIGHT), BG)
        draw = ImageDraw.Draw(image)

        draw.rectangle((0, 0, 88, HEIGHT), fill=ACTIVITY)
        for index, y in enumerate((160, 260, 360, 460)):
            shade = 200 if index == 0 else 90
            draw.rounded_rectangle((28, y, 60, y + 32), radius=7,
                                   outline=(shade, shade, shade), width=4)
            draw.line((34, y + 11, 54, y + 11), fill=(shade, shade, shade), width=3)
            draw.line((34, y + 21, 49, y + 21), fill=(shade, shade, shade), width=3)

        draw.rectangle((88, 0, 340, HEIGHT), fill=SIDEBAR)
        draw.rectangle((338, 0, 342, HEIGHT), fill=(58, 58, 58))
        draw.text((120, 140), "PENJELAJAH", font=self.small, fill=DIM)
        draw.text((120, 200), ">  KINETIC", font=self.small, fill=FG)
        draw.text((152, 260), "negoro_angin.js", font=self.small, fill=(220, 220, 220))
        draw.text((152, 310), "lirik.lrc", font=self.small, fill=DIM)
        draw.text((152, 360), "package.json", font=self.small, fill=DIM)

        draw.rectangle((340, 0, WIDTH, 86), fill=CHROME)
        draw.rectangle((356, 10, 760, 86), fill=BG)
        draw.rectangle((356, 10, 760, 14), fill=STATUS)
        draw.text((378, 48), "JS", font=self.small, fill=(225, 205, 90), anchor="lm")
        draw.text((422, 48), "negoro_angin.js", font=self.tab_font,
                  fill=(235, 235, 235), anchor="lm")
        draw.text((728, 48), "x", font=self.tab_font, fill=DIM, anchor="lm")
        draw.text((790, 48), "package.json", font=self.tab_font, fill=DIM, anchor="lm")

        draw.rectangle((0, HEIGHT - 64, WIDTH, HEIGHT), fill=STATUS)
        draw.text((110, HEIGHT - 32), "main", font=self.small,
                  fill=(240, 240, 240), anchor="lm")
        status_text = "Ln 1, Col 1    UTF-8    JavaScript    Spasi: 2"
        draw.text((370, HEIGHT - 32), status_text, font=self.small,
                  fill=(240, 240, 240), anchor="lm")
        return image

    def draw(self, frame, time_seconds, context):
        draw = ImageDraw.Draw(frame)
        for x, y, radius, phase in self.stars:
            glow = int(45 + 25 * (1 + math.sin(time_seconds * 1.6 + phase)) / 2)
            draw.ellipse((x - radius, y - radius, x + radius, y + radius),
                         fill=(glow, glow, min(120, glow + 20)))

        active = context["active"]
        first = max(0, active - 3)
        code_y = 820
        base_y = 1380
        step = 124

        if active < 0:
            draw.text((380, code_y), "1", font=self.small, fill=DIM, anchor="ra")
            draw.text((410, code_y), "const lyric = ``;", font=self.font, fill=STRING)
            return

        draw.text((380, code_y), "1", font=self.small, fill=DIM, anchor="ra")
        draw.text((410, code_y), "const", font=self.font, fill=KEYWORD)
        draw.text((410 + self.font.getlength("const "), code_y), "lyric",
                  font=self.font, fill=VARIABLE)
        draw.text((410 + self.font.getlength("const lyric "), code_y), "=",
                  font=self.font, fill=FG)
        draw.text((410 + self.font.getlength("const lyric = "), code_y), "`",
                  font=self.font, fill=STRING)

        rows = wrap_text(context["visible"], self.font, 600)
        number = 2
        for index in range(first, active + 1):
            is_active = index == active
            color = STRING if is_active else (70, 76, 84)
            y = base_y - (active - index) * step
            number_color = DIM if is_active else (55, 58, 62)
            line_rows = rows if is_active else self.wrapped[index]
            line_top = y - (min(2, len(line_rows)) - 1) * 62
            for row, line in enumerate(line_rows[:2]):
                row_y = line_top + row * 62
                draw.text((410, row_y), line, font=self.font, fill=color)
                draw.text((380, row_y), str(number + row), font=self.small,
                          fill=number_color, anchor="ra")
            number += max(1, len(line_rows[:2]))

        last_x = 410 + self.font.getlength(rows[-1]) + 8
        draw.text((last_x, base_y), "`;", font=self.font, fill=STRING)
