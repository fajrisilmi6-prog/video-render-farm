"""Minimalist notes theme."""

from datetime import datetime

from PIL import Image, ImageDraw

from .base import BaseTheme, HEIGHT, WIDTH, fit_text, mix, wrap_text

BG = (250, 248, 245)
INK = (30, 30, 30)
FADED = (95, 92, 86)
RULE = (231, 227, 220)


class Theme(BaseTheme):
    NAME = "notes"

    def __init__(self, meta, lines, font_dir=None):
        super().__init__(meta, lines, font_dir)
        self.title_font = self.fonts.bold(52)
        self.body_font = self.fonts.regular(60)
        self.active_font = self.fonts.bold(66)
        self.small = self.fonts.regular(30)
        today = datetime.now()
        days = ("Senin", "Selasa", "Rabu", "Kamis", "Jumat", "Sabtu", "Minggu")
        months = ("", "Januari", "Februari", "Maret", "April", "Mei", "Juni",
                  "Juli", "Agustus", "September", "Oktober", "November", "Desember")
        self.date = f"{days[today.weekday()]}, {today.day} {months[today.month]} {today.year}"
        self.wrapped = [wrap_text(text, self.body_font, 830) for _, text in self.lines]

    def build_background(self):
        image = Image.new("RGB", (WIDTH, HEIGHT), BG)
        draw = ImageDraw.Draw(image)
        draw.text((110, 110), "Catatan", font=self.small, fill=(130, 125, 118))
        draw.line((110, 190, WIDTH - 110, 190), fill=RULE, width=3)
        for y in range(430, HEIGHT - 180, 132):
            draw.line((110, y, WIDTH - 110, y), fill=RULE, width=2)
        return image

    def draw(self, frame, time_seconds, context):
        draw = ImageDraw.Draw(frame)
        title = fit_text(self.meta["ti"], self.title_font, 860)
        draw.text((110, 250), title, font=self.title_font, fill=INK)
        draw.text((110, 326), self.date, font=self.small, fill=(140, 134, 126))

        active = context["active"]
        first = max(0, active - 3)
        base_y = 1280

        for index in range(first, active + 1):
            is_active = index == active
            font = self.active_font if is_active else self.body_font
            text = context["visible"] if is_active else self.lines[index][1]
            y = base_y - (active - index) * 168
            color = INK if is_active else mix(FADED, BG, min(0.28, (active - index) * 0.09))
            rows = wrap_text(text, font, 830)[:2] if is_active else self.wrapped[index][:2]
            top = y - (len(rows) - 1) * 78
            if is_active:
                long_row = max(rows, key=lambda item: font.getlength(item))
                highlight_x = min(WIDTH - 150, 150 + int(font.getlength(long_row)) + 44)
                draw.rounded_rectangle((136, top - 12, highlight_x, y + 92), radius=14,
                                       fill=(244, 234, 208))
            for row, line in enumerate(rows):
                draw.text((150, top + row * 78), line, font=font, fill=color)

        if active < 0:
            draw.text((150, base_y), "...", font=self.body_font, fill=FADED)

        page = f"{max(0, active) + 1} / {len(self.lines)}"
        draw.text((WIDTH - 150, HEIGHT - 110), page, font=self.small,
                  fill=(110, 105, 98), anchor="ra")
