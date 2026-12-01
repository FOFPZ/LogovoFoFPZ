"""Постер «Банк симулятор 2.0 — что нового» (рисуется в 2x и уменьшается для гладкости)."""
import numpy as np
from PIL import Image, ImageDraw, ImageFont, ImageFilter

K = 2                          # суперсэмплинг
W, H = 1080, 1520
BG = (15, 17, 21)
CARD = (27, 30, 36)
LINE = (42, 46, 54)
TEXT = (242, 243, 245)
HINT = (139, 145, 156)

BOLD = "/usr/share/fonts/opentype/noto/NotoSansCJK-Bold.ttc"
REG = "/usr/share/fonts/opentype/noto/NotoSansCJK-Regular.ttc"
EMOJI = "/usr/share/fonts/truetype/noto/NotoColorEmoji.ttf"


def f(path, size):
    return ImageFont.truetype(path, size * K, index=0 if "CJK" not in path else 0)


def s(v):
    return int(v * K)


img = Image.new("RGB", (W * K, H * K), BG)
d = ImageDraw.Draw(img)

# мягкие цветные пятна на фоне
glow = Image.new("RGB", img.size, BG)
gd = ImageDraw.Draw(glow)
for (x, y, r, c) in [(180, 380, 260, (33, 160, 56)), (560, 300, 240, (242, 182, 0)),
                     (920, 420, 260, (42, 91, 240))]:
    gd.ellipse([s(x - r), s(y - r), s(x + r), s(y + r)], fill=c)
glow = glow.filter(ImageFilter.GaussianBlur(s(150)))
img = Image.blend(img, glow, 0.28)
d = ImageDraw.Draw(img)


def grad(w, h, c1, c2):
    """диагональный градиент"""
    xs = np.linspace(0, 1, w)[None, :]
    ys = np.linspace(0, 1, h)[:, None]
    t = (xs * 0.6 + ys * 0.4)
    t = t / t.max()
    a = np.array(c1)[None, None, :] * (1 - t[..., None]) + np.array(c2)[None, None, :] * t[..., None]
    return Image.fromarray(a.astype("uint8"), "RGB")


def rmask(w, h, r):
    m = Image.new("L", (w, h), 0)
    ImageDraw.Draw(m).rounded_rectangle([0, 0, w - 1, h - 1], radius=r, fill=255)
    return m


def emoji(ch, size):
    fe = ImageFont.truetype(EMOJI, 109)
    tmp = Image.new("RGBA", (160, 160), (0, 0, 0, 0))
    ImageDraw.Draw(tmp).text((80, 80), ch, font=fe, embedded_color=True, anchor="mm")
    bb = tmp.getbbox()
    tmp = tmp.crop(bb)
    sc = s(size) / max(tmp.size)
    return tmp.resize((max(1, int(tmp.width * sc)), max(1, int(tmp.height * sc))), Image.LANCZOS)


def paste_emoji(ch, cx, cy, size):
    e = emoji(ch, size)
    img.paste(e, (s(cx) - e.width // 2, s(cy) - e.height // 2), e)


def bank_card(x, y, w, h, c1, c2, fg, name, label, angle, rub=True, wolf=False):
    cw, ch = s(w), s(h)
    card = grad(cw, ch, c1, c2).convert("RGBA")
    cd = ImageDraw.Draw(card)
    # блик
    shine = Image.new("L", (cw, ch), 0)
    sd = ImageDraw.Draw(shine)
    sd.polygon([(cw * 0.35, 0), (cw * 0.55, 0), (cw * 0.35, ch), (cw * 0.15, ch)], fill=45)
    white = Image.new("RGBA", (cw, ch), (255, 255, 255, 255))
    card = Image.composite(white, card, shine)
    cd = ImageDraw.Draw(card)
    # чип
    cd.rounded_rectangle([s(22), s(70), s(22 + 50), s(70 + 37)], radius=s(8), fill=(232, 199, 96))
    cd.rounded_rectangle([s(22), s(70), s(22 + 50), s(70 + 37)], radius=s(8), outline=(170, 135, 40), width=s(1.5))
    cd.text((s(22), s(18)), name, font=f(BOLD, 24), fill=fg)
    cd.text((cw - s(22), s(24)), label, font=f(BOLD, 13), fill=fg, anchor="ra")
    cd.text((s(22), ch - s(26)), "•••• 2026", font=f(BOLD, 18), fill=fg, anchor="ls")
    if rub:
        cd.text((cw - s(20), ch - s(14)), "₽", font=ImageFont.truetype("/usr/share/fonts/truetype/dejavu/DejaVuSans-Bold.ttf", s(62)), fill=fg, anchor="rs")
    card.putalpha(rmask(cw, ch, s(22)))
    # тень
    pad = s(40)
    sh = Image.new("RGBA", (cw + pad * 2, ch + pad * 2), (0, 0, 0, 0))
    ImageDraw.Draw(sh).rounded_rectangle([pad, pad + s(14), pad + cw, pad + ch + s(14)], radius=s(22), fill=(0, 0, 0, 150))
    sh = sh.filter(ImageFilter.GaussianBlur(s(16)))
    sh.paste(card, (pad, pad), card)
    sh = sh.rotate(angle, resample=Image.BICUBIC, expand=True)
    img.paste(sh, (s(x) - sh.width // 2, s(y) - sh.height // 2), sh)


# ── Шапка ──
pill_font = f(BOLD, 18)
txt = "ОБНОВЛЕНИЕ"
tw = d.textlength(txt, font=pill_font)
px0 = W * K // 2 - tw // 2 - s(18)
d.rounded_rectangle([px0, s(70), px0 + tw + s(36), s(70 + 40)], radius=s(20), fill=(33, 160, 56))
d.text((W * K // 2, s(90)), txt, font=pill_font, fill=(255, 255, 255), anchor="mm")

d.text((W * K // 2, s(168)), "Банк симулятор 2.0", font=f(BOLD, 72), fill=TEXT, anchor="mm")
d.text((W * K // 2, s(232)), "Большое обновление игры в Mini App «Логово FoFPZ»", font=f(REG, 26), fill=HINT, anchor="mm")

# ── Три банка (веер карт) ──
bank_card(270, 470, 330, 208, (39, 184, 70), (13, 122, 43), (255, 255, 255), "SbyrBank", "БАНК 1", 9)
bank_card(810, 470, 330, 208, (42, 91, 240), (10, 40, 150), (255, 255, 255), "ФТБ", "БАНК 3", -9)
bank_card(540, 450, 350, 220, (255, 225, 70), (242, 182, 0), (21, 21, 21), "FBank", "БАНК 2", 0)

d = ImageDraw.Draw(img)
d.text((W * K // 2, s(640)), "SbyrBank  →  FBank  →  ФТБ", font=f(BOLD, 30), fill=TEXT, anchor="mm")

# ── Плитки ──
FEATURES = [
    ("👑", "3 банка", ["Начинаешь в SbyrBank, растёшь", "до FBank и ФТБ · доход до ×10"]),
    ("🎨", "+5 скинов карты", ["Золотая, Платиновая, Неон,", "Black и Логово · до +200% к тапу"]),
    ("🔔", "Уведомления банка", ["Пополнения, списания, новости", "биржи · история в колокольчике"]),
    ("🏦", "Кредиты и рейтинг", ["Рейтинг 300–900 решает ставку.", "Просрочил — придут коллекторы"]),
    ("📈", "Биржа", ["Каждые 3 минуты новая случайная", "компания · живой график цены"]),
    ("🌙", "Оффлайн-доход", ["Бизнесы работают до 24 часов,", "пока тебя нет · облачное сохранение"]),
]
cols, gx, gy = 2, 48, 700
tw_, th_ = 480, 196
gap = 24
for i, (ico, title, lines) in enumerate(FEATURES):
    c, r = i % cols, i // cols
    x = gx + c * (tw_ + gap)
    y = gy + r * (th_ + gap)
    d.rounded_rectangle([s(x), s(y), s(x + tw_), s(y + th_)], radius=s(24), fill=CARD, outline=LINE, width=s(1.5))
    # иконка
    d.rounded_rectangle([s(x + 26), s(y + 28), s(x + 26 + 64), s(y + 28 + 64)], radius=s(16), fill=(38, 42, 50))
    paste_emoji(ico, x + 26 + 32, y + 28 + 32, 38)
    d = ImageDraw.Draw(img)
    d.text((s(x + 108), s(y + 60)), title, font=f(BOLD, 30), fill=TEXT, anchor="lm")
    for j, ln in enumerate(lines):
        d.text((s(x + 28), s(y + 124 + j * 34)), ln, font=f(REG, 22), fill=HINT, anchor="lm")


# ── Подвал ──
fy = gy + 3 * (th_ + gap) + 20
ftxt = "Прогресс из 1.0 переносится автоматически"
ff = f(REG, 24)
fw = d.textlength(ftxt, font=ff) / K
fx = W / 2 - fw / 2 + 20
d.text((s(fx), s(fy + 18)), ftxt, font=ff, fill=HINT, anchor="lm")
paste_emoji("💾", fx - 24, fy + 18, 26)
d = ImageDraw.Draw(img)
d.text((W * K // 2, s(fy + 66)), "t.me/LogovoFoFPZ", font=f(BOLD, 28), fill=(249, 115, 22), anchor="mm")

out = img.resize((W, H), Image.LANCZOS)
out.save("/home/user/logovo-miniapp/promo/update-2.0.png", optimize=True)
print("saved", out.size)
