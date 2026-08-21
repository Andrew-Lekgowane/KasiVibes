from __future__ import annotations

import re
from pathlib import Path
from xml.sax.saxutils import escape

from reportlab.lib import colors
from reportlab.lib.enums import TA_CENTER, TA_LEFT
from reportlab.lib.pagesizes import A4
from reportlab.lib.styles import ParagraphStyle, getSampleStyleSheet
from reportlab.lib.units import mm
from reportlab.platypus import (
    BaseDocTemplate,
    Frame,
    PageTemplate,
    PageBreak,
    Paragraph,
    Preformatted,
    Spacer,
    Table,
    TableStyle,
)


ROOT = Path(__file__).resolve().parents[1]
OUT_DIR = ROOT / "output" / "pdf"

DOCS = [
    (ROOT / "docs" / "waterdrops-documentation-package-index.md", "waterdrops-documentation-package-index.pdf"),
    (ROOT / "docs" / "product-exploration" / "phase-1-exploration-notes.md", "waterdrops-phase-1-exploration-notes.pdf"),
    (ROOT / "docs" / "technical" / "waterdrops-technical-documentation.md", "waterdrops-technical-documentation.pdf"),
    (ROOT / "docs" / "product-exploration" / "phase-3-screenshot-catalog.md", "waterdrops-phase-3-screenshot-catalog.pdf"),
    (ROOT / "docs" / "funding" / "waterdrops-product-evidence-nyda.md", "waterdrops-product-evidence-nyda.pdf"),
    (ROOT / "docs" / "business" / "waterdrops-business-plan.md", "waterdrops-business-plan.pdf"),
]


def clean_inline(text: str) -> str:
    text = text.replace("`", "")
    text = re.sub(r"\*\*(.*?)\*\*", r"\1", text)
    text = re.sub(r"\[(.*?)\]\((.*?)\)", r"\1 (\2)", text)
    return escape(text)


def make_styles():
    base = getSampleStyleSheet()
    return {
        "title": ParagraphStyle(
            "WaterDropsTitle",
            parent=base["Title"],
            fontName="Helvetica-Bold",
            fontSize=24,
            leading=30,
            alignment=TA_CENTER,
            textColor=colors.HexColor("#0B1D45"),
            spaceAfter=14,
        ),
        "subtitle": ParagraphStyle(
            "WaterDropsSubtitle",
            parent=base["Normal"],
            fontName="Helvetica",
            fontSize=10,
            leading=14,
            alignment=TA_CENTER,
            textColor=colors.HexColor("#4B5563"),
            spaceAfter=18,
        ),
        "h1": ParagraphStyle(
            "WaterDropsH1",
            parent=base["Heading1"],
            fontName="Helvetica-Bold",
            fontSize=16,
            leading=20,
            textColor=colors.HexColor("#0B1D45"),
            spaceBefore=13,
            spaceAfter=7,
        ),
        "h2": ParagraphStyle(
            "WaterDropsH2",
            parent=base["Heading2"],
            fontName="Helvetica-Bold",
            fontSize=13,
            leading=17,
            textColor=colors.HexColor("#0A69F2"),
            spaceBefore=10,
            spaceAfter=5,
        ),
        "body": ParagraphStyle(
            "WaterDropsBody",
            parent=base["BodyText"],
            fontName="Helvetica",
            fontSize=9.4,
            leading=13,
            alignment=TA_LEFT,
            textColor=colors.HexColor("#111827"),
            spaceAfter=5,
        ),
        "bullet": ParagraphStyle(
            "WaterDropsBullet",
            parent=base["BodyText"],
            fontName="Helvetica",
            fontSize=9.2,
            leading=12.4,
            leftIndent=14,
            firstLineIndent=-8,
            textColor=colors.HexColor("#111827"),
            spaceAfter=3,
        ),
        "code": ParagraphStyle(
            "WaterDropsCode",
            parent=base["Code"],
            fontName="Courier",
            fontSize=7.6,
            leading=9.4,
            textColor=colors.HexColor("#111827"),
            backColor=colors.HexColor("#F3F7FA"),
            borderPadding=6,
            spaceBefore=4,
            spaceAfter=7,
        ),
        "table": ParagraphStyle(
            "WaterDropsTable",
            parent=base["BodyText"],
            fontName="Helvetica",
            fontSize=7.4,
            leading=9.2,
            textColor=colors.HexColor("#111827"),
        ),
    }


def table_from_block(lines: list[str], styles) -> Table | None:
    rows: list[list[str]] = []
    for line in lines:
        stripped = line.strip()
        if not stripped.startswith("|"):
            continue
        cells = [c.strip() for c in stripped.strip("|").split("|")]
        if all(re.fullmatch(r":?-{3,}:?", c or "") for c in cells):
            continue
        rows.append(cells)

    if not rows:
        return None

    max_cols = max(len(row) for row in rows)
    normalized = [row + [""] * (max_cols - len(row)) for row in rows]
    data = [[Paragraph(clean_inline(cell), styles["table"]) for cell in row] for row in normalized]
    available_width = A4[0] - 36 * mm
    col_widths = [available_width / max_cols] * max_cols
    table = Table(data, colWidths=col_widths, repeatRows=1, hAlign="LEFT")
    table.setStyle(
        TableStyle(
            [
                ("BACKGROUND", (0, 0), (-1, 0), colors.HexColor("#EAF6FF")),
                ("TEXTCOLOR", (0, 0), (-1, 0), colors.HexColor("#0B1D45")),
                ("FONTNAME", (0, 0), (-1, 0), "Helvetica-Bold"),
                ("GRID", (0, 0), (-1, -1), 0.35, colors.HexColor("#C9D4E5")),
                ("VALIGN", (0, 0), (-1, -1), "TOP"),
                ("ROWBACKGROUNDS", (0, 1), (-1, -1), [colors.white, colors.HexColor("#F8FAFC")]),
                ("LEFTPADDING", (0, 0), (-1, -1), 4),
                ("RIGHTPADDING", (0, 0), (-1, -1), 4),
                ("TOPPADDING", (0, 0), (-1, -1), 4),
                ("BOTTOMPADDING", (0, 0), (-1, -1), 4),
            ]
        )
    )
    return table


def markdown_to_story(markdown: str):
    styles = make_styles()
    story = []
    lines = markdown.splitlines()
    i = 0
    in_code = False
    code_lines: list[str] = []

    while i < len(lines):
        line = lines[i]
        stripped = line.strip()

        if stripped.startswith("```"):
            if not in_code:
                in_code = True
                code_lines = []
            else:
                in_code = False
                story.append(Preformatted("\n".join(code_lines), styles["code"]))
            i += 1
            continue

        if in_code:
            code_lines.append(line)
            i += 1
            continue

        if not stripped:
            story.append(Spacer(1, 4))
            i += 1
            continue

        if stripped.startswith("|"):
            table_lines = []
            while i < len(lines) and lines[i].strip().startswith("|"):
                table_lines.append(lines[i])
                i += 1
            table = table_from_block(table_lines, styles)
            if table:
                story.append(table)
                story.append(Spacer(1, 8))
            continue

        if stripped.startswith("# "):
            title = stripped[2:].strip()
            story.append(Paragraph(clean_inline(title), styles["title"]))
            i += 1
            # Pull short metadata lines after title into centered subtitle.
            meta_lines = []
            while i < len(lines) and lines[i].strip() and not lines[i].startswith("#"):
                meta_lines.append(lines[i].strip().rstrip("  "))
                i += 1
                if len(meta_lines) >= 3:
                    break
            if meta_lines:
                story.append(Paragraph("<br/>".join(clean_inline(x) for x in meta_lines), styles["subtitle"]))
            story.append(Spacer(1, 8))
            continue

        if stripped.startswith("## "):
            story.append(Paragraph(clean_inline(stripped[3:].strip()), styles["h1"]))
            i += 1
            continue

        if stripped.startswith("### "):
            story.append(Paragraph(clean_inline(stripped[4:].strip()), styles["h2"]))
            i += 1
            continue

        if stripped.startswith("- "):
            story.append(Paragraph("- " + clean_inline(stripped[2:].strip()), styles["bullet"]))
            i += 1
            continue

        if re.match(r"^\d+\.\s+", stripped):
            story.append(Paragraph(clean_inline(stripped), styles["bullet"]))
            i += 1
            continue

        story.append(Paragraph(clean_inline(stripped), styles["body"]))
        i += 1

    return story


class WaterDropsDoc(BaseDocTemplate):
    def __init__(self, filename: str, title: str):
        super().__init__(
            filename,
            pagesize=A4,
            leftMargin=18 * mm,
            rightMargin=18 * mm,
            topMargin=17 * mm,
            bottomMargin=17 * mm,
            title=title,
        )
        frame = Frame(
            self.leftMargin,
            self.bottomMargin + 8 * mm,
            self.width,
            self.height - 12 * mm,
            id="normal",
        )
        template = PageTemplate(id="waterdrops", frames=[frame], onPage=self.draw_page)
        self.addPageTemplates([template])

    def draw_page(self, canvas, doc):
        canvas.saveState()
        canvas.setStrokeColor(colors.HexColor("#D5E7F5"))
        canvas.setLineWidth(0.6)
        canvas.line(18 * mm, A4[1] - 12 * mm, A4[0] - 18 * mm, A4[1] - 12 * mm)
        canvas.setFont("Helvetica", 7.5)
        canvas.setFillColor(colors.HexColor("#64748B"))
        canvas.drawString(18 * mm, 10 * mm, "WaterDrops documentation package")
        canvas.drawRightString(A4[0] - 18 * mm, 10 * mm, f"Page {doc.page}")
        canvas.restoreState()


def build_pdf(source: Path, output_name: str) -> Path:
    markdown = source.read_text(encoding="utf-8")
    title = source.stem.replace("-", " ").title()
    story = markdown_to_story(markdown)
    if story and not isinstance(story[-1], PageBreak):
        story.append(Spacer(1, 12))
    output = OUT_DIR / output_name
    doc = WaterDropsDoc(str(output), title)
    doc.build(story)
    return output


def main() -> None:
    OUT_DIR.mkdir(parents=True, exist_ok=True)
    for source, output_name in DOCS:
        output = build_pdf(source, output_name)
        print(output)


if __name__ == "__main__":
    main()
