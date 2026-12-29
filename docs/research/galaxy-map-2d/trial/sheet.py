import sys
from PIL import Image, ImageDraw
from kit import font
R = __import__('os').environ.get('G2D', '/tmp/g2d') + '/'
def sheet(out, title, note, panels, cols, pw, ph, pre='out-'):
    rows = (len(panels) + cols - 1) // cols; gap, cap, top, m = 36, 92, 150, 44; W = m * 2 + cols * pw + (cols - 1) * gap; H = top + rows * (ph + cap) + (rows - 1) * 10 + 30
    s = Image.new('RGB', (W, H), (250, 250, 249)); d = ImageDraw.Draw(s); d.text((m, 52), title, font=font('inter', 40, 600), fill=(22, 24, 28), anchor='lm'); d.text((m, 104), note, font=font('inter', 23), fill=(96, 100, 108), anchor='lm')
    for i, (name, head, line) in enumerate(panels):
        x, y = m + (i % cols) * (pw + gap), top + (i // cols) * (ph + cap + 10); im = Image.open(R + f'{pre}{name}.png').convert('RGB')
        if im.size != (pw, ph): im = im.resize((pw, ph), Image.LANCZOS)
        s.paste(im, (x, y)); d.rectangle((x - 1, y - 1, x + pw, y + ph), outline=(170, 174, 180)); d.text((x, y + ph + 30), head, font=font('inter', 28, 600), fill=(22, 24, 28), anchor='lm'); d.text((x, y + ph + 66), line, font=font('inter', 21), fill=(80, 84, 92), anchor='lm')
    s.save(out, quality=90); print(out, s.size)
if __name__ == '__main__':
    note = 'The same galaxy, the same five example powers and four lanes in each. Sketches drawn by hand-written scripts to show the direction: not the app’s drawing.'
    sheet(R + 'galaxy-2d-designs-1.jpg', '2D galaxy maps: eight ways to draw the galaxy (1 to 4)', note, [
        ('photograph', '1  Photograph (what there is today)', 'The galaxy’s own picture from straight above, the borders laid over it.'),
        ('luminous', '2  Luminous', 'The galaxy redrawn as calm light in a chosen palette, without grain. For a map that should be beautiful.'),
        ('atlas', '3  Atlas', 'Paper. Tints and level lines show where stars are dense, as an atlas shows heights. For reading who holds what.'),
        ('relief', '4  Relief', 'Star density as terrain: the arms stand as ridges, dust lies in valleys, the emptiness around is the sea.')], 2, 1500, 1060)
    sheet(R + 'galaxy-2d-designs-2.jpg', '2D galaxy maps: eight ways to draw the galaxy (5 to 8)', note, [
        ('antique', '5  Antique chart', 'Parchment, the stars engraved as fine dots, watercolour along the borders, a compass ring in degrees.'),
        ('command', '6  Command table', 'A lit display: the galaxy as glowing level lines, sectors with their codes, the powers hatched.'),
        ('diagram', '7  Route diagram', 'The lanes are the subject, each in its own colour with its stops; the galaxy only a pale shape behind.'),
        ('schematic', '8  Schematic', 'The galaxy’s build as clean flat shapes, drawn from its arms’ own lines: disc, arms, bar, middle.')], 2, 1500, 1060)
