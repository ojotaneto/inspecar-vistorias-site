"""Process PDFs over pipes only. Never write customer documents to a temp file."""
import io
import logging
import os
import resource
import struct
import sys

resource.setrlimit(resource.RLIMIT_AS, (512*1024**2,)*2)
resource.setrlimit(resource.RLIMIT_CPU, (12, 12))
resource.setrlimit(resource.RLIMIT_CORE, (0, 0))
logging.disable(logging.CRITICAL)
package = os.path.join(os.path.dirname(__file__), 'scanner-lib.zip')
if os.path.isfile(package):
    sys.path.insert(0, package)
from pypdf import PdfReader, PdfWriter, __version__
from pypdf.generic import StreamObject

if __version__ != '6.21.4':
    sys.exit(10)


def document(data, attachment):
    pdf = PdfReader(io.BytesIO(data), strict=False)
    if pdf.is_encrypted:
        sys.exit(3)
    count = len(pdf.pages)
    if not count or (attachment and count > 100):
        sys.exit(4)
    return pdf


def copy_pages(writer, pdf, attachment):
    for page in pdf.pages:
        if attachment:
            # Retain the original page geometry and graphic resources. Never import
            # actions, external links, embedded files, forms or document scripts.
            if not (0 < page.mediabox.width <= 14400 and 0 < page.mediabox.height <= 14400):
                sys.exit(2)
            if not page.get('/Contents'):
                sys.exit(2)
            for ref in (page["/Annots"] if page.get("/Annots") else []):
                if ref.get_object().get('/Subtype') != '/Link':
                    sys.exit(5)
            for key in list(page):
                if key not in {'/Type','/Parent','/MediaBox','/CropBox','/Rotate','/UserUnit',
                               '/Resources','/Contents','/Group','/TrimBox','/BleedBox','/ArtBox'}:
                    del page[key]
        writer.add_page(page)


def main():
    mode = sys.argv[1]
    if mode == 'check':
        w = PdfWriter()
        w.add_blank_page(100,100)
        out = io.BytesIO()
        w.write(out)
        document(out.getvalue(), False)
        return
    src = sys.stdin.buffer
    writer = PdfWriter()
    writer.pdf_header = '%PDF-1.7'
    total = 0
    # Length-prefixed inputs. The first input in merge mode is the trusted report.
    readers = []
    while header := src.read(4):
        size, = struct.unpack('>I', header)
        data = src.read(size)
        if len(data) != size:
            sys.exit(2)
        attachment = mode != 'merge' or bool(readers)
        pdf = document(data, attachment)
        readers.append(pdf)
        total += len(pdf.pages)
        copy_pages(writer, pdf, attachment)
    if not total:
        sys.exit(2)
    for obj in writer._objects:
        if isinstance(obj, StreamObject) and '/F' in obj:
            sys.exit(2)
        if isinstance(obj, dict) and (obj.get('/Type') in ('/Action','/Filespec','/EmbeddedFile')
                or any(k in obj for k in ('/JS','/JavaScript','/Launch','/OpenAction','/AA','/RichMediaContent'))):
            sys.exit(2)
    out = io.BytesIO()
    writer.write(out)
    if out.tell() > (112 if mode == 'merge' else 16)*1024**2:
        sys.exit(4)
    if mode == 'validate':
        print(total)
    else:
        sys.stdout.buffer.write(out.getbuffer())


try:
    main()
except Exception:
    sys.exit(2)
