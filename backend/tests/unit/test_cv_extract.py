import asyncio
from pathlib import Path

import pytest

from app.services.cv_extract import PdfUnreadable, extract_text


def build_pdf(path: Path, text: str) -> None:
    content = f"BT /F1 12 Tf 72 720 Td ({text}) Tj ET".encode("latin-1")
    objects = [
        b"<< /Type /Catalog /Pages 2 0 R >>",
        b"<< /Type /Pages /Kids [3 0 R] /Count 1 >>",
        b"<< /Type /Page /Parent 2 0 R /MediaBox [0 0 612 792] "
        b"/Resources << /Font << /F1 5 0 R >> >> /Contents 4 0 R >>",
        b"<< /Length " + str(len(content)).encode() + b" >>\nstream\n" + content + b"\nendstream",
        b"<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica >>",
    ]
    out = bytearray(b"%PDF-1.4\n")
    offsets = []
    for index, obj in enumerate(objects, start=1):
        offsets.append(len(out))
        out += f"{index} 0 obj\n".encode() + obj + b"\nendobj\n"
    xref = len(out)
    out += f"xref\n0 {len(objects) + 1}\n0000000000 65535 f \n".encode()
    for offset in offsets:
        out += f"{offset:010d} 00000 n \n".encode()
    out += f"trailer\n<< /Size {len(objects) + 1} /Root 1 0 R >>\nstartxref\n{xref}\n%%EOF\n".encode()
    path.write_bytes(bytes(out))


def test_text_pdf_is_extracted(tmp_path: Path) -> None:
    target = tmp_path / "cv.pdf"
    build_pdf(target, "Developpeur Python avec 5 ans experience")
    assert asyncio.run(extract_text(target)) == "Developpeur Python avec 5 ans experience"


def test_pdf_without_text_layer_returns_empty_string(tmp_path: Path) -> None:
    target = tmp_path / "scan.pdf"
    build_pdf(target, "")
    assert asyncio.run(extract_text(target)) == ""


def test_corrupt_pdf_is_reported_as_unreadable(tmp_path: Path) -> None:
    target = tmp_path / "broken.pdf"
    target.write_bytes(b"%PDF-1.4\nnot a real pdf")
    with pytest.raises(PdfUnreadable):
        asyncio.run(extract_text(target))
