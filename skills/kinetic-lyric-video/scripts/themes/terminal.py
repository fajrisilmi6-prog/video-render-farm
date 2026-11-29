"""Linux terminal CRT theme."""

from PIL import Image, ImageDraw

from .base import BaseTheme, HEIGHT, WIDTH, wrap_text

BG = (5, 8, 5)
SCAN = (13, 26, 13)
GREEN = (51, 255, 102)
DIM = (46, 150, 78)
MID = (52, 185, 96)


class Theme(BaseTheme):
    NAME = "terminal"

    def __init__(self, meta, lines, font_dir=None):
        super().__init__(meta, lines, font_dir)
        self.font = self.fonts.mono(54)
        self.small = self.fonts.mono(34)
        self.wrapped = [wrap_text(text, self.font, 930) for _, text in self.lines]

    def build_background(self):
        image = Image.new("RGB", (WIDTH, HEIGHT), BG)
        draw = ImageDraw.Draw(image)
        for y in range(0, HEIGHT, 4):
            draw.line((0, y, WIDTH, y), fill=SCAN, width=1)

        draw.rectangle((0, 0, WIDTH, 90), fill=(10, 20, 10))
        draw.text((40, 45), "fajri@debian: ~  bash", font=self.small,
                  fill=DIM, anchor="lm")

        draw.rectangle((0, HEIGHT - 104, WIDTH, HEIGHT), fill=(12, 24, 12))
        draw.line((0, HEIGHT - 104, WIDTH, HEIGHT - 104), fill=(30, 80, 42), width=2)
        draw.rectangle((22, HEIGHT - 88, 250, HEIGHT - 20), fill=(36, 170, 80))
        draw.text((40, HEIGHT - 54), "0:bash*", font=self.small,
                  fill=(5, 20, 5), anchor="lm")
        draw.text((278, HEIGHT - 54), "1:lyrics", font=self.small,
                  fill=MID, anchor="lm")
        return image

    def draw(self, frame, time_seconds, context):
        draw = ImageDraw.Draw(frame)
        draw.text((60, 150), "fajri@debian:~$", font=self.font, fill=MID, anchor="lm")

        active = context["active"]
        first = active - 4
        slot_top = 420
        step = 148

        for index in range(max(0, first), active + 1):
            is_active = index == active
            font = self.font
            color = GREEN if is_active else DIM
            y = slot_top + (index - first) * step
            prefix = "> " if is_active else "  "
            rows = (wrap_text(context["visible"], self.font, 930)[:2]
                    if is_active else self.wrapped[index][:2])
            for row, line in enumerate(rows):
                draw.text((80, y + row * 62), prefix + line if row == 0 else line,
                          font=font, fill=color)
            if is_active and not context["typing"] and int(time_seconds * 2) % 2 == 0:
                x = 80 + font.getlength(prefix + rows[0]) if rows else 80
                draw.rectangle((x + 4, y + 4, x + 30, y + 54), fill=GREEN)

        if active < 0:
            draw.text((80, slot_top + step), "_", font=self.font, fill=DIM)

        seconds = int(time_seconds)
        clock = f"{seconds // 60:02d}:{seconds % 60:02d}  UTF-8"
        draw.text((WIDTH - 40, HEIGHT - 54), clock, font=self.small,
                  fill=MID, anchor="rm")
