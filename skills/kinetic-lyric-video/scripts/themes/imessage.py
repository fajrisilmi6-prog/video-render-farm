"""iOS iMessage chat theme (light mode, blue outgoing bubbles)."""

import math
from datetime import datetime

from PIL import Image, ImageDraw

from .base import BaseTheme, HEIGHT, WIDTH, ease_out, fit_text, mix, wrap_text

STATUS_H = 66
NAV_H = 150
FOOTER_H = 190
BG = (255, 255, 255)
BLUE = (0, 122, 255)
GRAY_BUBBLE = (216, 216, 221)
MUTED = (142, 142, 147)
SEPARATOR = (200, 200, 205)
FIELD = (242, 242, 247)
BLACK = (17, 17, 17)
WHITE = (255, 255, 255)
LINE_H = 62
BUBBLE_TEXT_W = 660
BUBBLE_PAD_BOTTOM = 38
TEXT_LEFT_PAD = 52


class Theme(BaseTheme):
    NAME = "imessage"

    def __init__(self, meta, lines, font_dir=None):
        super().__init__(meta, lines, font_dir)
        self.bubble_font = self.fonts.regular(50)
        self.name_font = self.fonts.bold(38)
        self.sub_font = self.fonts.regular(25)
        self.status_font = self.fonts.bold(31)
        self.stamp_font = self.fonts.regular(24)
        self.input_font = self.fonts.regular(36)
        self.contact = (self.meta.get("ar") or self.meta.get("ti") or "").strip()
        self.initials = "".join(word[0] for word in self.contact.split()[:2]).upper() or "♪"
        self.wrapped = [wrap_text(text, self.bubble_font, BUBBLE_TEXT_W)
                        for _, text in self.lines]
        self.heights = [34 + len(rows) * LINE_H + BUBBLE_PAD_BOTTOM
                        for rows in self.wrapped]
        self.clock_base = datetime.now()

    def build_background(self):
        image = Image.new("RGB", (WIDTH, HEIGHT), BG)
        draw = ImageDraw.Draw(image)
        draw.text((WIDTH // 2, STATUS_H + NAV_H + 66), "Today 9:41",
                  font=self.sub_font, fill=MUTED, anchor="mm")
        return image

    def draw(self, frame, time_seconds, context):
        draw = ImageDraw.Draw(frame)
        self._draw_status(draw)
        self._draw_nav(draw)
        if context["active"] < 0:
            self._draw_empty_state(draw)
        self._draw_bubbles(draw, time_seconds, context)
        self._draw_footer(draw)

    def _draw_empty_state(self, draw):
        center_y = STATUS_H + NAV_H + 360
        draw.ellipse((WIDTH // 2 - 70, center_y - 70,
                      WIDTH // 2 + 70, center_y + 70), fill=(226, 229, 234))
        draw.text((WIDTH // 2, center_y + 2), self.initials,
                  font=self.fonts.bold(56), fill=(128, 134, 144), anchor="mm")
        draw.text((WIDTH // 2, center_y + 112),
                  fit_text(self.contact, self.fonts.bold(46), 860),
                  font=self.fonts.bold(46), fill=(60, 60, 67), anchor="mm")
        draw.text((WIDTH // 2, center_y + 166),
                  fit_text("iMessage · " + self.meta["ti"], self.sub_font, 860),
                  font=self.sub_font, fill=MUTED, anchor="mm")

    def _draw_status(self, draw):
        draw.text((72, STATUS_H // 2 + 2), "9:41", font=self.status_font,
                  fill=BLACK, anchor="lm")
        draw.rounded_rectangle((436, 12, 644, 50), radius=19, fill=(0, 0, 0))
        draw.ellipse((612, 24, 626, 38), fill=(24, 26, 32))
        for index, height in enumerate((12, 20, 28, 36)):
            x = 852 + index * 20
            draw.rounded_rectangle((x, STATUS_H - 18 - height, x + 12, STATUS_H - 18),
                                   radius=3, fill=BLACK)
        cx, cy = 972, STATUS_H - 24
        for radius in (11, 22, 33):
            draw.arc((cx - radius, cy - radius, cx + radius, cy + radius),
                     205, 335, fill=BLACK, width=5)
        draw.ellipse((cx - 5, cy - 2, cx + 5, cy + 8), fill=BLACK)
        draw.rounded_rectangle((1016, STATUS_H - 34, 1066, STATUS_H - 14),
                               radius=6, outline=BLACK, width=2)
        draw.rounded_rectangle((1022, STATUS_H - 29, 1052, STATUS_H - 19),
                               radius=3, fill=BLACK)
        draw.rectangle((1069, STATUS_H - 27, 1073, STATUS_H - 19), fill=BLACK)

    def _draw_nav(self, draw):
        top = STATUS_H
        draw.line((0, top + NAV_H, WIDTH, top + NAV_H), fill=SEPARATOR, width=2)
        mid = top + 58
        draw.line([(76, mid - 16), (58, mid), (76, mid + 16)],
                  fill=BLUE, width=6, joint="curve")
        draw.text((92, mid), "Messages", font=self.fonts.regular(34),
                  fill=BLUE, anchor="lm")
        name = fit_text(self.contact or self.meta["ti"], self.name_font, 560)
        name_width = draw.textlength(name, font=self.name_font)
        group = 62 + 16 + name_width
        start = (WIDTH - group) / 2
        draw.ellipse((start, mid - 31, start + 62, mid + 31), fill=(174, 180, 190))
        draw.text((start + 31, mid + 1), self.initials, font=self.fonts.bold(30),
                  fill=WHITE, anchor="mm")
        draw.text((start + 78, mid + 1), name, font=self.name_font,
                  fill=BLACK, anchor="lm")
        subtitle = fit_text("iMessage · " + self.meta["ti"], self.sub_font, 560)
        draw.text((WIDTH // 2, top + 116), subtitle, font=self.sub_font,
                  fill=MUTED, anchor="mm")
        draw.rounded_rectangle((902, mid - 22, 956, mid + 22), radius=10,
                               outline=BLUE, width=5)
        draw.polygon([(958, mid - 6), (978, mid - 18), (978, mid + 18), (958, mid + 6)],
                     fill=BLUE)
        draw.ellipse((1010, mid - 26, 1062, mid + 26), outline=BLUE, width=5)
        draw.text((1036, mid - 2), "i", font=self.fonts.bold(34),
                  fill=BLUE, anchor="mm")

    def _draw_bubbles(self, draw, time_seconds, context):
        active = context["active"]
        if active < 0:
            return
        first = max(0, active - 3)
        anchor = HEIGHT - FOOTER_H - 96
        bottoms = {}
        cursor = anchor
        for index in range(active, first - 1, -1):
            bottoms[index] = cursor
            cursor -= self.heights[index] + 20

        settle = ease_out(context["elapsed"] / 0.35)
        for index in range(first, active + 1):
            is_active = index == active
            block_bottom = bottoms[index]
            if is_active:
                block_bottom += int((1.0 - settle) * 28)
            else:
                block_bottom += int((1.0 - settle) * (self.heights[active] + 20))
            fade = 0.0 if is_active else min(0.22, (active - index) * 0.07)
            self._draw_bubble(draw, index, block_bottom,
                              context if is_active else None, fade)

        if context["typing"]:
            self._draw_typing(draw, time_seconds, anchor + 56)

    def _draw_bubble(self, draw, index, block_bottom, context, fade):
        full = self.wrapped[index]
        widest = max(self.bubble_font.getlength(row) for row in full)
        width = max(180, min(780, int(widest) + 2 * TEXT_LEFT_PAD))
        bubble_bottom = block_bottom - BUBBLE_PAD_BOTTOM
        height = self.heights[index] - BUBBLE_PAD_BOTTOM
        left = WIDTH - 52 - width
        top = bubble_bottom - height

        fill = mix(BLUE, BG, fade)
        draw.rounded_rectangle((left, top, left + width, bubble_bottom),
                               radius=37, fill=fill)
        # tail starts inside the bubble body so it merges into the corner
        draw.polygon([(left + width - 32, bubble_bottom - 42),
                      (left + width - 4, bubble_bottom - 18),
                      (left + width + 16, bubble_bottom + 2),
                      (left + width - 30, bubble_bottom - 10)], fill=fill)

        rows = full if context is None else wrap_text(
            context["visible"], self.bubble_font, BUBBLE_TEXT_W)[:len(full)]
        color = mix(WHITE, BG, fade)
        for row, line in enumerate(rows):
            draw.text((left + TEXT_LEFT_PAD, top + 22 + row * LINE_H), line,
                      font=self.bubble_font, fill=color)

        if context is not None:
            draw.text((left + width - 22, block_bottom - 6), "Delivered",
                      font=self.stamp_font, fill=mix(MUTED, BG, fade), anchor="rm")

    def _draw_typing(self, draw, time_seconds, bottom):
        left, top = 52, bottom - 82
        draw.rounded_rectangle((left, top, left + 122, bottom - 10),
                               radius=34, fill=GRAY_BUBBLE)
        draw.polygon([(left + 18, bottom - 40),
                      (left - 20, bottom - 8),
                      (left + 36, bottom - 16)], fill=GRAY_BUBBLE)
        center_y = bottom - 46
        for index in range(3):
            pulse = (math.sin(time_seconds * 6 + index * 1.1) + 1) / 2
            radius = int(7 + pulse * 4)
            cx = left + 32 + index * 30
            draw.ellipse((cx - radius, center_y - radius,
                          cx + radius, center_y + radius), fill=(104, 104, 110))

    def _draw_footer(self, draw):
        top = HEIGHT - FOOTER_H
        draw.line((0, top, WIDTH, top), fill=SEPARATOR, width=2)
        # camera: solid body, top viewfinder bump, single light lens, flash dot
        draw.polygon([(78, top + 57), (84, top + 48), (100, top + 48), (106, top + 57)],
                     fill=MUTED)
        draw.rounded_rectangle((62, top + 57, 122, top + 99), radius=12, fill=MUTED)
        draw.ellipse((84, top + 66, 102, top + 90), fill=FIELD)
        draw.ellipse((110, top + 64, 116, top + 70), fill=FIELD)
        draw.rounded_rectangle((144, top + 36, 946, top + 150), radius=56, fill=FIELD)
        draw.text((186, top + 93), "iMessage", font=self.input_font,
                  fill=MUTED, anchor="lm")
        cx, cy = 1000, top + 93
        draw.ellipse((cx - 52, cy - 52, cx + 52, cy + 52), fill=BLUE)
        draw.polygon([(cx, cy - 22), (cx - 22, cy + 2), (cx + 22, cy + 2)], fill=WHITE)
        draw.rounded_rectangle((cx - 7, cy + 2, cx + 7, cy + 18), radius=3, fill=WHITE)
        draw.rounded_rectangle((355, HEIGHT - 26, 725, HEIGHT - 18),
                               radius=4, fill=(0, 0, 0))
