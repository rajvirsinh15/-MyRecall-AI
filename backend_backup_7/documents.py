"""Local document parsers. No cloud calls."""

import io
import sys
import xml.etree.ElementTree as ET
import zipfile
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parents[1] / "vendor"))


def extract(data, ext):
    if ext == "pdf":
        try:
            from pypdf import PdfReader
        except ImportError:
            raise ValueError(
                "For PDF import run python -m pip install pypdf, then retry."
            )
        reader = PdfReader(io.BytesIO(data))
        if len(reader.pages) > 100:
            raise ValueError("Choose a PDF of 100 pages or fewer.")
        return "\n".join(
            f"[Page {i}] {s}"
            for i, p in enumerate(reader.pages, 1)
            if (s := p.extract_text().strip())
        )
    if ext == "docx":
        with zipfile.ZipFile(io.BytesIO(data)) as z:
            if z.getinfo("word/document.xml").file_size > 8000000:
                raise ValueError("Document too large.")
            root = ET.fromstring(z.read("word/document.xml"))
            return "\n".join(
                "".join(t.text or "" for t in p.iter() if t.tag.endswith("}t"))
                for p in root.iter()
                if p.tag.endswith("}p")
            )
    if ext in ("pptx", "xlsx"):
        import re

        with zipfile.ZipFile(io.BytesIO(data)) as z:
            if sum(i.file_size for i in z.infolist()) > 30000000:
                raise ValueError("Office file too large.")

            def texts(el):
                return " ".join(n.text or "" for n in el.iter() if n.tag.endswith("}t"))

            shared = []
            if "xl/sharedStrings.xml" in z.namelist():
                shared = [
                    texts(e) for e in ET.fromstring(z.read("xl/sharedStrings.xml"))
                ]
            parts = []
            for name in sorted(
                z.namelist(), key=lambda s: int((re.findall(r"[0-9]+", s) or ["0"])[-1])
            ):
                if not re.fullmatch(
                    r"(ppt/slides/slide|xl/worksheets/sheet)[0-9]+[.]xml", name
                ):
                    continue
                tree = ET.fromstring(z.read(name))
                parts.append("[" + Path(name).stem + "]")
                if ext == "pptx":
                    parts.append(texts(tree))
                    continue
                for row in tree.findall(".//{*}row"):
                    cells = []
                    for c in row.findall("{*}c"):
                        v = c.findtext("{*}v") or texts(c)
                        cells.append(shared[int(v)] if c.get("t") == "s" else v)
                    parts.append(" | ".join(cells))
            return "\n".join(parts)
    raise ValueError("Unsupported document")
