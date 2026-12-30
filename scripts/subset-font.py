"""从本机的思源黑体可变字体裁出标题用的字，输出 src/assets/title.woff2。
只在新增标题用字时需要重跑：python scripts/subset-font.py（要装 fonttools 和 brotli）。字体许可：SIL OFL 1.1。"""
import pathlib, re, sys
from fontTools import subset
from fontTools.ttLib import TTFont
from fontTools.varLib.instancer import instantiateVariableFont

root = pathlib.Path(__file__).resolve().parent.parent
font = pathlib.Path(sys.argv[1] if len(sys.argv) > 1 else r'C:\Windows\Fonts\NotoSansSC-VF.ttf')
src = ''.join(p.read_text('utf8') for p in (root / 'src').rglob('*.js'))
src = re.sub(r'//.*|/\*[\s\S]*?\*/', '', src)  # 注释里的字不算
chars = sorted({c for c in src if ord(c) > 0x2000} | {chr(i) for i in range(32, 127)})
f = TTFont(font)
f = instantiateVariableFont(f, {'wght': 900})
o = subset.Options(); o.flavor = 'woff2'; o.layout_features = ['kern']; o.name_IDs = [0, 1, 2, 13, 14]
s = subset.Subsetter(o); s.populate(text=''.join(chars)); s.subset(f)
out = root / 'src/assets/title.woff2'
f.flavor = 'woff2'; f.save(out)
print(len(chars), '个字', out.stat().st_size // 1024, 'KB')
