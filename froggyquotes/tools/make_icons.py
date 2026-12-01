"""Make every FroggyQuotes image from the logo the ink engine draws (branding/icon_0.jpg, the frame from ?icon=1):
launcher icons (legacy, round, adaptive foreground), the Play Store icon and the feature graphic. All original artwork.
usage: python make_icons.py <branding_dir> <android res dir> <amiri font>"""
import sys, os
from PIL import Image, ImageDraw, ImageFont

BR, RES, FONT = sys.argv[1:4]
PAPER = (242, 236, 222)
im = Image.open(os.path.join(BR, 'icon_0.jpg')).convert('RGB')
logo = im.crop((0, 640, 1080, 1720))                      # 1080 × 1080 around his face
logo.save(os.path.join(BR, 'logo_1080.png'))
logo.resize((512, 512), Image.LANCZOS).save(os.path.join(BR, 'playstore_icon_512.png'))
os.makedirs(os.path.join(RES, 'drawable-nodpi'), exist_ok=True)
logo.resize((256, 256), Image.LANCZOS).save(os.path.join(RES, 'drawable-nodpi', 'logo.png'))      # the logo on the app's first screen

def circle(img):
    m = Image.new('L', img.size, 0); ImageDraw.Draw(m).ellipse((0, 0, img.size[0] - 1, img.size[1] - 1), fill=255)
    out = Image.new('RGBA', img.size, (0, 0, 0, 0)); out.paste(img, (0, 0), m); return out

DENS = {'mdpi': 1, 'hdpi': 1.5, 'xhdpi': 2, 'xxhdpi': 3, 'xxxhdpi': 4}
for name, k in DENS.items():
    d = os.path.join(RES, f'mipmap-{name}'); os.makedirs(d, exist_ok=True)
    s = round(48 * k)
    logo.resize((s, s), Image.LANCZOS).save(os.path.join(d, 'ic_launcher.png'))
    circle(logo.resize((s, s), Image.LANCZOS)).save(os.path.join(d, 'ic_launcher_round.png'))
    # adaptive foreground: 108 dp layer, the logo inside the 72 dp safe circle; the background is the paper colour (values/colors.xml)
    f = round(108 * k); inner = round(72 * k)
    fg = Image.new('RGBA', (f, f), (0, 0, 0, 0))
    fg.paste(circle(logo.resize((inner, inner), Image.LANCZOS)), ((f - inner) // 2, (f - inner) // 2))
    fg.save(os.path.join(d, 'ic_launcher_foreground.png'))

# feature graphic for the Play Store (1024 × 500): the logo on paper, the name in Amiri Bold
fgph = Image.new('RGB', (1024, 500), PAPER)
fgph.paste(logo.resize((440, 440), Image.LANCZOS), (40, 30))
dr = ImageDraw.Draw(fgph)
dr.text((520, 150), 'FroggyQuotes', fill=(30, 26, 22), font=ImageFont.truetype(FONT, 76))
dr.text((524, 262), 'Your quotes, written in ink', fill=(70, 62, 54), font=ImageFont.truetype(FONT, 34))
dr.rectangle((524, 330, 584, 336), fill=(176, 46, 34))
fgph.save(os.path.join(BR, 'feature_graphic_1024x500.png'))
print('icons and graphics written')
