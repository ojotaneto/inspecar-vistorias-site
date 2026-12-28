"""Processamento isolado em memória. A prévia é a única versão com redução de pixels."""
from PIL import Image, ImageOps
import io, sys, struct, warnings
if sys.platform != "win32":
    import resource

    resource.setrlimit(resource.RLIMIT_CPU, (23, 24))
    resource.setrlimit(resource.RLIMIT_AS, (1152 << 20, 1152 << 20))
Image.MAX_IMAGE_PIXELS = 50_000_000
warnings.simplefilter('error', Image.DecompressionBombWarning)

def encode(im, fmt, **opts):
    out = io.BytesIO()
    im.save(out, fmt, **opts)
    return out.getvalue()

def strip_jpeg(data, orientation):
    # Conservar os coeficientes JPEG originais e somente a orientação, ICC e Adobe.
    parts = [data[:2]]
    if 2 <= orientation <= 8:
        tag = Image.Exif()
        tag[274] = orientation
        raw = tag.tobytes()
        parts.append(b'\xff\xe1' + struct.pack('>H', len(raw)+2) + raw)
    i = 2
    while i < len(data):
        if data[i] != 255:
            raise ValueError()
        while data[i+1] == 255:
            i += 1
        marker = data[i+1]
        if marker == 218:
            if not data.endswith(b'\xff\xd9'):
                raise ValueError()
            return b''.join(parts) + data[i:]
        size = int.from_bytes(data[i+2:i+4], 'big')
        if size < 2 or i + size + 2 > len(data):
            raise ValueError()
        block = data[i:i+size+2]
        if (marker < 224 or marker == 238 or
                (marker == 226 and block[4:].startswith(b'ICC_PROFILE\0'))):
            parts.append(block)
        i += size + 2
    raise ValueError()

def webp_clean(data):
    # Preservar os blocos de imagem originais sem GPS, EXIF ou XMP.
    i, blocks = 12, []
    while i+8 <= len(data):
        key = data[i:i+4]
        n = int.from_bytes(data[i+4:i+8], 'little')
        end = i+8+n+(n%2)
        if end>len(data):
            raise ValueError()
        block = data[i:end]
        if key == b'VP8X':
            block = block[:8]+bytes([block[8] & 0xf3])+block[9:]
        if key in (b'VP8X',b'ICCP',b'VP8 ',b'VP8L',b'ALPH'):
            blocks.append(block)
        i = end
    body = b'WEBP'+b''.join(blocks)
    return b'RIFF'+struct.pack('<I',len(body))+body

def process():
    data = sys.stdin.buffer.read((32 << 20) + 1)
    if len(data) > 32 << 20:
        raise ValueError()
    im = Image.open(io.BytesIO(data), formats=['JPEG','PNG','WEBP'])
    if im.width * im.height > Image.MAX_IMAGE_PIXELS or max(im.size) > 16000 or getattr(im,'is_animated',False):
        raise ValueError()
    if im.mode not in ('RGB','L','RGBA','LA','P','CMYK'):
        raise ValueError()
    im.load()
    fmt, orientation = im.format, im.getexif().get(274, 1)
    if fmt == 'JPEG':
        main = strip_jpeg(data, orientation)
        mime = 0
        if not Image.open(io.BytesIO(main)).size == im.size:
            raise ValueError()
        im.thumbnail((1440,1440), Image.Resampling.LANCZOS)
        im = ImageOps.exif_transpose(im)
    elif fmt == 'WEBP' and orientation == 1:
        main, mime = webp_clean(data), 2
        Image.open(io.BytesIO(main)).load()
        im.thumbnail((1440,1440), Image.Resampling.LANCZOS)
    else:
        im = ImageOps.exif_transpose(im)
        if im.mode == 'P':
            im = im.convert('RGBA' if 'transparency' in im.info else 'RGB')
        profile = im.info.get('icc_profile',b'')
        if 'transparency' in im.info:
            im = im.convert('RGBA')
        im.info.clear()
        main, mime = encode(im,'PNG',compress_level=5,icc_profile=profile), 1
        if im.mode == 'RGB' and im.width * im.height <= 16_000_000:
            candidate = encode(im,'WEBP',lossless=True,method=3,icc_profile=profile)
            if len(candidate)<len(main):
                main, mime = candidate, 2
        im.thumbnail((1440,1440), Image.Resampling.LANCZOS)
    if len(main)>32 << 20:
        raise ValueError()
    if 'A' in im.getbands():
        white = Image.new('RGB',im.size,'white')
        white.paste(im,mask=im.getchannel('A'))
        im = white
    im = im.convert('RGB')
    for quality in (86,78,70,62):
        preview = encode(im,'JPEG',quality=quality,optimize=True)
        if len(preview) <= 350000:
            break
    if len(preview)>350000:
        im.thumbnail((900,900))
        preview = encode(im,'JPEG',quality=76,optimize=True)
    out = sys.stdout.buffer
    out.write(struct.pack('>BI',mime,len(preview)))
    out.write(preview)
    out.write(main)

if __name__ == '__main__':
    try:
        process()
    except Exception:
        sys.exit(2)
