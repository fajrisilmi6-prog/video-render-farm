"""WhatsApp dark chat theme."""

from datetime import datetime, timedelta

from PIL import Image, ImageDraw

from .base import BaseTheme, HEIGHT, WIDTH, ease_out, fit_text, mix, wrap_text

STATUS_H = 56
HEADER_H = 150
FOOTER_H = 174
BG = (11, 20, 26)
BAR = (31, 44, 52)
BUBBLE = (0, 92, 75)
GREEN = (0, 168, 132)
TEXT = (225, 234, 234)
MUTED = (150, 165, 170)
BLUE = (83, 189, 235)


class Theme(BaseTheme):
    NAME = "whatsapp"

    def __init__(self, meta, lines, font_dir=None):
        super().__init__(meta, lines, font_dir)
        self.bubble_font = self.fonts.regular(54)
        self.title_font = self.fonts.bold(42)
        self.status_font = self.fonts.regular(28)
        self.stamp_font = self.fonts.regular(26)
        self.input_font = self.fonts.regular(38)
        self.wrapped = [wrap_text(text, self.bubble_font, 790) for _, text in self.lines]
        self.heights = [78 + len(rows) * 66 for rows in self.wrapped]
        self.clock_base = datetime.now()

    def build_background(self):
        image = Image.new("RGB", (WIDTH, HEIGHT), BG)
        draw = ImageDraw.Draw(image)
        faint = (15, 27, 33)
        for y in range(STATUS_H + HEADER_H + 40, HEIGHT - FOOTER_H - 40, 150):
            for x in range(40, WIDTH - 40, 150):
                draw.ellipse((x + 20, y + 14, x + 62, y + 56), outline=faint, width=2)
                draw.line((x + 80, y + 30, x + 116, y + 30), fill=faint, width=2)
                draw.line((x + 98, y + 12, x + 98, y + 48), fill=faint, width=2)
        return image

    def draw(self, frame, time_seconds, context):
        draw = ImageDraw.Draw(frame)
        self._draw_header(draw, context["typing"])
        self._draw_bubbles(draw, context)
        self._draw_footer(draw)

    def _draw_header(self, draw, typing):
        draw.rectangle((0, 0, WIDTH, STATUS_H), fill=(9, 16, 20))
        clock = datetime.now().strftime("%H:%M")
        draw.text((62, STATUS_H // 2), clock, font=self.status_font,
                  fill=(225, 235, 235), anchor="lm")
        for index, height in enumerate((10, 16, 22)):
            x = 906 + index * 22
            draw.rectangle((x, STATUS_H - 16 - height, x + 13, STATUS_H - 16), fill=(225, 235, 235))
        draw.arc((968, STATUS_H - 34, 1006, STATUS_H - 4), 190, 350,
                 fill=(225, 235, 235), width=5)
        draw.rounded_rectangle((1018, STATUS_H - 32, 1060, STATUS_H - 10), radius=5,
                               outline=(225, 235, 235), width=4, fill=(9, 16, 20))
        draw.rectangle((1024, STATUS_H - 27, 1042, STATUS_H - 15), fill=(225, 235, 235))
        draw.rectangle((1062, STATUS_H - 25, 1068, STATUS_H - 17), fill=(225, 235, 235))

        draw.rectangle((0, STATUS_H, WIDTH, STATUS_H + HEADER_H), fill=BAR)
        draw.line([(68, STATUS_H + 66), (42, STATUS_H + 90), (68, STATUS_H + 114)],
                  fill=(186, 202, 205), width=8, joint="curve")

        source = self.meta["ti"].strip()
        initials = "".join(word[0] for word in source.split()[:2]).upper() or "♪"
        draw.ellipse((96, STATUS_H + 24, 204, STATUS_H + 132), fill=(62, 84, 94))
        draw.text((150, STATUS_H + 78), initials, font=self.fonts.bold(46),
                  fill=(240, 248, 248), anchor="mm")

        title = fit_text(self.meta["ti"], self.title_font, 690)
        draw.text((232, STATUS_H + 54), title, font=self.title_font,
                  fill=(235, 242, 242), anchor="lm")
        status = "sedang mengetik..." if typing else "online"
        draw.text((232, STATUS_H + 112), status, font=self.status_font,
                  fill=GREEN if typing else MUTED, anchor="lm")

        for index in range(3):
            x = 986 + index * 30
            draw.ellipse((x - 6, STATUS_H + 83, x + 6, STATUS_H + 95),
                         fill=(186, 202, 205))

    def _draw_bubbles(self, draw, context):
        active = context["active"]
        if active < 0:
            return
        first = max(0, active - 3)
        anchor = HEIGHT - FOOTER_H - 76
        bottoms = {}
        cursor = anchor
        for index in range(active, first - 1, -1):
            bottoms[index] = cursor
            cursor -= self.heights[index] + 28

        settle = ease_out(context["elapsed"] / 0.35)
        for index in range(first, active + 1):
            is_active = index == active
            bottom = bottoms[index]
            if is_active:
                bottom += int((1.0 - settle) * 26)
            else:
                bottom += int((1.0 - settle) * (self.heights[active] + 28))
            fade = 0.0 if is_active else min(0.42, (active - index) * 0.14)
            fill = mix(BUBBLE, BG, fade)
            self._draw_bubble(draw, index, bottom, context if is_active else None,
                              fill, fade, is_active)

    def _draw_bubble(self, draw, index, bottom, context, fill, fade, tail=False):
        full = self.wrapped[index]
        width = max(310, min(920, int(max(self.bubble_font.getlength(row) for row in full)) + 76))
        height = self.heights[index]
        left = WIDTH - 54 - width
        top = bottom - height

        draw.rounded_rectangle((left, top, left + width, bottom), radius=32, fill=fill)
        if tail:
            draw.polygon(
                [(left + width - 12, bottom - 34),
                 (left + width + 26, bottom + 4),
                 (left + width - 6, bottom - 6)],
                fill=fill,
            )

        if context is None:
            visible = full
        else:
            visible = wrap_text(context["visible"], self.bubble_font, 790)[:len(full)]
        color = mix(TEXT, BG, fade)
        for row, line in enumerate(visible):
            draw.text((left + 36, top + 28 + row * 66), line,
                      font=self.bubble_font, fill=color)

        stamp = (self.clock_base + timedelta(seconds=self.lines[index][0])).strftime("%H:%M")
        draw.text((left + width - 178, bottom - 34), stamp,
                  font=self.stamp_font, fill=mix((177, 199, 197), BG, fade), anchor="lm")
        check_color = mix(BLUE, BG, fade)
        self._check(draw, left + width - 100, bottom - 39, check_color)
        self._check(draw, left + width - 74, bottom - 39, check_color)

    @staticmethod
    def _check(draw, x, y, color):
        draw.line([(x, y + 6), (x + 7, y + 13), (x + 19, y - 3)],
                  fill=color, width=5, joint="curve")

    def _draw_footer(self, draw):
        top = HEIGHT - FOOTER_H
        draw.rectangle((0, top, WIDTH, HEIGHT), fill=BAR)
        draw.line((0, top, WIDTH, top), fill=(48, 64, 72), width=3)
        draw.rounded_rectangle((30, top + 28, WIDTH - 152, top + 136), radius=54,
                               fill=(35, 48, 56))
        icon = (150, 165, 170)
        draw.ellipse((72, top + 70, 106, top + 104), outline=icon, width=5)
        draw.ellipse((81, top + 81, 85, top + 85), fill=icon)
        draw.ellipse((93, top + 81, 97, top + 85), fill=icon)
        draw.arc((81, top + 84, 97, top + 100), 0, 180, fill=icon, width=4)
        draw.line([(114, top + 100), (126, top + 64), (134, top + 64),
                   (122, top + 100), (130, top + 107), (142, top + 74)],
                  fill=icon, width=5, joint="curve")
        draw.text((266, top + 82), "Ketik pesan...", font=self.input_font,
                  fill=MUTED, anchor="lm")

        center_x, center_y = WIDTH - 80, top + 82
        draw.ellipse((center_x - 54, center_y - 54, center_x + 54, center_y + 54), fill=GREEN)
        draw.rounded_rectangle((center_x - 14, center_y - 30, center_x + 14, center_y + 8),
                               radius=14, fill=(255, 255, 255))
        draw.arc((center_x - 26, center_y - 18, center_x + 26, center_y + 34),
                 0, 180, fill=(255, 255, 255), width=6)
        draw.line((center_x, center_y + 8, center_x, center_y + 30),
                  fill=(255, 255, 255), width=6)
