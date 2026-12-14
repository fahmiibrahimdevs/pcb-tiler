import io
import math
import pymupdf as fitz  # PyMuPDF
from PIL import Image, ImageOps, ImageFilter
from docx import Document
from docx.shared import Mm, Pt
from docx.enum.text import WD_ALIGN_PARAGRAPH
from docx.enum.table import WD_TABLE_ALIGNMENT, WD_ALIGN_VERTICAL
from docx.oxml import OxmlElement, parse_xml
from docx.oxml.ns import nsdecls, qn
from reportlab.lib.pagesizes import A4, landscape
from reportlab.lib import colors
from reportlab.pdfgen import canvas
from reportlab.lib.units import mm as reportlab_mm

# A4 Constants in mm
A4_WIDTH_MM = 210.0
A4_HEIGHT_MM = 297.0

# Margin Narrow in mm (0.5 inch = 12.7 mm)
DEFAULT_MARGIN_MM = 12.7
DEFAULT_THRESHOLD = 220


def _clamp_threshold(threshold: int) -> int:
    try:
        val = int(threshold)
    except (TypeError, ValueError):
        val = DEFAULT_THRESHOLD
    return max(50, min(250, val))


def _normalize_rotation(rotation: int) -> int:
    try:
        rot = int(rotation) % 360
    except (TypeError, ValueError):
        rot = 0
    return rot if rot in (0, 90, 180, 270) else 0


def _format_dim_mm(val: float) -> str:
    rounded = round(float(val), 1)
    if rounded.is_integer():
        return str(int(rounded))
    return f"{rounded:.1f}"


def _apply_trace_boldness(img_bw: Image.Image, bold_px: int) -> Image.Image:
    """Dilate dark copper traces at 600 DPI (1 px ≈ 0.04 mm, 2 px ≈ 0.08 mm)."""
    try:
        px = int(bold_px)
    except (TypeError, ValueError):
        px = 0
    if px <= 0:
        return img_bw
    filter_size = 3 if px == 1 else 5
    return img_bw.convert("L").filter(ImageFilter.MinFilter(filter_size)).convert("1")


def _mm_to_twips(mm_val: float) -> int:
    """Convert millimeters to Word twips (1/20th of a point)."""
    return max(0, int(round(mm_val * 56.6929133858)))


def _set_cell_width_twips(cell, twips: int):
    tcPr = cell._tc.get_or_add_tcPr()
    for child in list(tcPr):
        if child.tag == qn('w:tcW'):
            tcPr.remove(child)
    tcW = OxmlElement('w:tcW')
    tcW.set(qn('w:w'), str(twips))
    tcW.set(qn('w:type'), 'dxa')
    tcPr.append(tcW)


def _set_cell_margins_zero(cell):
    tcPr = cell._tc.get_or_add_tcPr()
    for child in list(tcPr):
        if child.tag == qn('w:tcMar'):
            tcPr.remove(child)
    tcMar = OxmlElement('w:tcMar')
    for side in ('top', 'left', 'bottom', 'right'):
        node = OxmlElement(f'w:{side}')
        node.set(qn('w:w'), '0')
        node.set(qn('w:type'), 'dxa')
        tcMar.append(node)
    tcPr.append(tcMar)


def _clear_table_borders(table):
    tblPr = table._tbl.tblPr
    for child in list(tblPr):
        if child.tag in (qn('w:tblBorders'), qn('w:tblCellMar'), qn('w:tblLayout')):
            tblPr.remove(child)

    tblLayout = OxmlElement('w:tblLayout')
    tblLayout.set(qn('w:type'), 'fixed')
    tblPr.append(tblLayout)

    tblBorders = parse_xml(
        f'<w:tblBorders {nsdecls("w")}>'
        '<w:top w:val="none" w:sz="0" w:space="0" w:color="auto"/>'
        '<w:left w:val="none" w:sz="0" w:space="0" w:color="auto"/>'
        '<w:bottom w:val="none" w:sz="0" w:space="0" w:color="auto"/>'
        '<w:right w:val="none" w:sz="0" w:space="0" w:color="auto"/>'
        '<w:insideH w:val="none" w:sz="0" w:space="0" w:color="auto"/>'
        '<w:insideV w:val="none" w:sz="0" w:space="0" w:color="auto"/>'
        '</w:tblBorders>'
    )
    tblPr.append(tblBorders)

    tblCellMar = parse_xml(
        f'<w:tblCellMar {nsdecls("w")}>'
        '<w:top w:w="0" w:type="dxa"/>'
        '<w:left w:w="0" w:type="dxa"/>'
        '<w:bottom w:w="0" w:type="dxa"/>'
        '<w:right w:w="0" w:type="dxa"/>'
        '</w:tblCellMar>'
    )
    tblPr.append(tblCellMar)


def _set_cell_dashed_right_border(cell):
    tcPr = cell._tc.get_or_add_tcPr()
    for child in list(tcPr):
        if child.tag == qn('w:tcBorders'):
            tcPr.remove(child)
    tcBorders = parse_xml(
        f'<w:tcBorders {nsdecls("w")}>'
        '<w:top w:val="none" w:sz="0" w:space="0" w:color="auto"/>'
        '<w:left w:val="none" w:sz="0" w:space="0" w:color="auto"/>'
        '<w:bottom w:val="none" w:sz="0" w:space="0" w:color="auto"/>'
        '<w:right w:val="dashed" w:sz="2" w:space="0" w:color="0F172A"/>'
        '</w:tcBorders>'
    )
    tcPr.append(tcBorders)


def _set_cell_dashed_left_border(cell):
    tcPr = cell._tc.get_or_add_tcPr()
    for child in list(tcPr):
        if child.tag == qn('w:tcBorders'):
            tcPr.remove(child)
    tcBorders = parse_xml(
        f'<w:tcBorders {nsdecls("w")}>'
        '<w:top w:val="none" w:sz="0" w:space="0" w:color="auto"/>'
        '<w:left w:val="dashed" w:sz="2" w:space="0" w:color="0F172A"/>'
        '<w:bottom w:val="none" w:sz="0" w:space="0" w:color="auto"/>'
        '<w:right w:val="none" w:sz="0" w:space="0" w:color="auto"/>'
        '</w:tcBorders>'
    )
    tcPr.append(tcBorders)


def _set_row_height_twips(row, twips: int):
    trPr = row._tr.get_or_add_trPr()
    for child in list(trPr):
        if child.tag == qn('w:trHeight'):
            trPr.remove(child)
    trHeight = OxmlElement('w:trHeight')
    trHeight.set(qn('w:val'), str(twips))
    trHeight.set(qn('w:hRule'), 'atLeast')
    trPr.append(trHeight)


def _set_paragraph_dashed_bottom_border(paragraph):
    pPr = paragraph._p.get_or_add_pPr()
    for child in list(pPr):
        if child.tag == qn('w:pBdr'):
            pPr.remove(child)
    pBdr = parse_xml(
        f'<w:pBdr {nsdecls("w")}>'
        '<w:bottom w:val="dashed" w:sz="2" w:space="1" w:color="0F172A"/>'
        '</w:pBdr>'
    )
    pPr.append(pBdr)


class PCBProcessor:
    """
    Core Engine for PCB PDF Extraction, Dimension Detection,
    Grid Layout Tiling, Ultra-Sharp 600 DPI Binarization,
    Universal Multi-Pair Patterning (Item 0 & 1, Item 2 & 3, Item 4 & 5...),
    Horizontal Auto-Centering, Row/Tab Spacing, Rotation, Calibration Ruler, and Cut Line Generation.
    """

    @staticmethod
    def get_page_size_mm(paper_orientation: str = "portrait") -> tuple:
        if str(paper_orientation).lower() == "landscape":
            return A4_HEIGHT_MM, A4_WIDTH_MM
        return A4_WIDTH_MM, A4_HEIGHT_MM

    @staticmethod
    def _normalize_crop_box(crop_box) -> tuple | None:
        if not isinstance(crop_box, (list, tuple)) or len(crop_box) != 4:
            return None
        try:
            x0, y0, x1, y1 = [float(v) for v in crop_box]
        except (TypeError, ValueError):
            return None
        x0 = max(0.0, min(1.0, x0))
        y0 = max(0.0, min(1.0, y0))
        x1 = max(0.0, min(1.0, x1))
        y1 = max(0.0, min(1.0, y1))
        if x1 <= x0 + 0.005 or y1 <= y0 + 0.005:
            return None
        return (x0, y0, x1, y1)

    @staticmethod
    def _extract_cropped_pil(
        page,
        threshold: int = DEFAULT_THRESHOLD,
        crop_box=None,
        snap_to_content: bool = True,
        crop_content: bool = True
    ) -> tuple:
        thresh = _clamp_threshold(threshold)
        rect = page.rect
        page_w_mm = round(rect.width * 25.4 / 72.0, 2)
        page_h_mm = round(rect.height * 25.4 / 72.0, 2)

        matrix = fitz.Matrix(600 / 72.0, 600 / 72.0)
        pix = page.get_pixmap(matrix=matrix)
        img = Image.open(io.BytesIO(pix.tobytes("png")))

        w_mm = page_w_mm
        h_mm = page_h_mm

        norm_box = PCBProcessor._normalize_crop_box(crop_box)
        if norm_box is not None:
            x0, y0, x1, y1 = norm_box
            px_l = max(0, min(img.width - 2, int(round(x0 * img.width))))
            px_t = max(0, min(img.height - 2, int(round(y0 * img.height))))
            px_r = max(px_l + 2, min(img.width, int(round(x1 * img.width))))
            px_b = max(px_t + 2, min(img.height, int(round(y1 * img.height))))
            img = img.crop((px_l, px_t, px_r, px_b))
            w_mm = round(((px_r - px_l) / 600.0) * 25.4, 2)
            h_mm = round(((px_b - px_t) / 600.0) * 25.4, 2)

        if crop_content and (norm_box is None or snap_to_content):
            gray = img.convert("L")
            bw = gray.point(lambda p: 255 if p < thresh else 0)
            bbox = bw.getbbox()
            if bbox:
                left, top, right, bottom = bbox
                w_mm = round(((right - left) / 600.0) * 25.4, 2)
                h_mm = round(((bottom - top) / 600.0) * 25.4, 2)
                img = img.crop(bbox)

        return img, page_w_mm, page_h_mm, w_mm, h_mm

    @staticmethod
    def _inspect_single_page(
        page,
        page_num: int,
        threshold: int = DEFAULT_THRESHOLD,
        trace_bold_px: int = 0,
        crop_box=None,
        snap_to_content: bool = True
    ) -> dict:
        thresh = _clamp_threshold(threshold)
        cropped_img, page_w_mm, page_h_mm, crop_w_mm, crop_h_mm = PCBProcessor._extract_cropped_pil(
            page,
            threshold=thresh,
            crop_box=crop_box,
            snap_to_content=snap_to_content,
            crop_content=True
        )

        cropped_gray = cropped_img.convert("L")
        cropped_bw = cropped_gray.point(lambda p: 0 if p < thresh else 255, mode="1")
        cropped_bw = _apply_trace_boldness(cropped_bw, trace_bold_px)

        buffer = io.BytesIO()
        cropped_bw.save(buffer, format="PNG")
        img_png_bytes = buffer.getvalue()

        return {
            "page": page_num + 1,
            "page_width_mm": page_w_mm,
            "page_height_mm": page_h_mm,
            "content_width_mm": crop_w_mm,
            "content_height_mm": crop_h_mm,
            "detected_width_mm": crop_w_mm,
            "detected_height_mm": crop_h_mm,
            "png_bytes": img_png_bytes
        }

    @staticmethod
    def inspect_full_page(pdf_bytes: bytes, page_num: int = 1, dpi: int = 150) -> dict:
        """Render the full uncropped PDF page for interactive region selection in the Crop Modal."""
        doc = fitz.open(stream=pdf_bytes, filetype="pdf")
        if page_num < 1 or page_num > len(doc):
            page_num = 1
        page = doc[page_num - 1]
        rect = page.rect
        page_w_mm = round(rect.width * 25.4 / 72.0, 2)
        page_h_mm = round(rect.height * 25.4 / 72.0, 2)

        matrix = fitz.Matrix(dpi / 72.0, dpi / 72.0)
        pix = page.get_pixmap(matrix=matrix)
        png_bytes = pix.tobytes("png")
        doc.close()

        return {
            "page": page_num,
            "page_width_mm": page_w_mm,
            "page_height_mm": page_h_mm,
            "png_bytes": png_bytes
        }

    @staticmethod
    def inspect_pdf(pdf_bytes: bytes, threshold: int = DEFAULT_THRESHOLD, trace_bold_px: int = 0) -> dict:
        doc = fitz.open(stream=pdf_bytes, filetype="pdf")
        pages_info = []
        for page_num in range(len(doc)):
            pages_info.append(
                PCBProcessor._inspect_single_page(
                    doc[page_num], page_num, threshold=threshold, trace_bold_px=trace_bold_px
                )
            )
        doc.close()
        return {
            "total_pages": len(pages_info),
            "pages": pages_info
        }

    @staticmethod
    def inspect_pdf_page(
        pdf_bytes: bytes,
        page_num: int = 1,
        threshold: int = DEFAULT_THRESHOLD,
        trace_bold_px: int = 0,
        crop_box=None,
        snap_to_content: bool = True
    ) -> dict:
        doc = fitz.open(stream=pdf_bytes, filetype="pdf")
        if page_num < 1 or page_num > len(doc):
            page_num = 1
        info = PCBProcessor._inspect_single_page(
            doc[page_num - 1],
            page_num - 1,
            threshold=threshold,
            trace_bold_px=trace_bold_px,
            crop_box=crop_box,
            snap_to_content=snap_to_content
        )
        doc.close()
        return info

    @staticmethod
    def render_pcb_image(
        pdf_bytes: bytes,
        page_num: int = 1,
        crop_content: bool = True,
        crop_box=None,
        snap_to_content: bool = True,
        reverse_layout: bool = False,
        mirror_y: bool = False,
        invert_colors: bool = False,
        trace_bold_px: int = 0,
        rotation: int = 0,
        threshold: int = DEFAULT_THRESHOLD
    ) -> tuple:
        thresh = _clamp_threshold(threshold)
        rot = _normalize_rotation(rotation)

        doc = fitz.open(stream=pdf_bytes, filetype="pdf")
        if page_num < 1 or page_num > len(doc):
            page_num = 1
        page = doc[page_num - 1]

        img, _pw, _ph, w_mm, h_mm = PCBProcessor._extract_cropped_pil(
            page,
            threshold=thresh,
            crop_box=crop_box,
            snap_to_content=snap_to_content,
            crop_content=crop_content
        )

        img_gray = img.convert("L")
        img_bw = img_gray.point(lambda p: 0 if p < thresh else 255, mode="1")

        # Canonical order: 1) Clockwise rotation, 2) Horizontal mirror, 3) Invert colors
        if rot == 90:
            img_bw = img_bw.transpose(Image.Transpose.ROTATE_270)
            w_mm, h_mm = h_mm, w_mm
        elif rot == 180:
            img_bw = img_bw.transpose(Image.Transpose.ROTATE_180)
        elif rot == 270:
            img_bw = img_bw.transpose(Image.Transpose.ROTATE_90)
            w_mm, h_mm = h_mm, w_mm

        if reverse_layout:
            img_bw = ImageOps.mirror(img_bw)

        if mirror_y:
            img_bw = ImageOps.flip(img_bw)

        img_bw = _apply_trace_boldness(img_bw, trace_bold_px)

        if invert_colors:
            img_bw = img_bw.point(lambda p: 255 if p == 0 else 0, mode="1")

        doc.close()
        return img_bw, round(w_mm, 2), round(h_mm, 2)

    @staticmethod
    def _build_sequence(items: list, layout_mode: str, slots_visibility: list = None) -> list:
        sequence = []
        slot_idx = 0

        if layout_mode == "pair_top_bot":
            pairs_list = []
            idx = 0
            while idx < len(items):
                item_a = items[idx]
                if idx + 1 < len(items):
                    item_b = items[idx + 1]
                    idx += 2
                else:
                    item_b = None
                    idx += 1
                pairs_list.append((item_a, item_b))

            for item_a, item_b in pairs_list:
                copies_a = item_a.get("copies", 1)
                copies_b = item_b.get("copies", 1) if item_b else 0
                max_c = max(copies_a, copies_b)

                for c in range(max_c):
                    if c < copies_a:
                        vis_a = True if slots_visibility is None or slot_idx >= len(slots_visibility) else bool(slots_visibility[slot_idx])
                        sequence.append({
                            "item": item_a,
                            "is_pair_start": (item_b is not None),
                            "is_pair_end": False,
                            "visible": vis_a,
                            "slot_index": slot_idx
                        })
                        slot_idx += 1

                    if item_b and c < copies_b:
                        vis_b = True if slots_visibility is None or slot_idx >= len(slots_visibility) else bool(slots_visibility[slot_idx])
                        sequence.append({
                            "item": item_b,
                            "is_pair_start": False,
                            "is_pair_end": True,
                            "visible": vis_b,
                            "slot_index": slot_idx
                        })
                        slot_idx += 1
        else:
            for item in items:
                for _c in range(item.get("copies", 1)):
                    vis = True if slots_visibility is None or slot_idx >= len(slots_visibility) else bool(slots_visibility[slot_idx])
                    sequence.append({
                        "item": item,
                        "is_pair_start": False,
                        "is_pair_end": False,
                        "visible": vis,
                        "slot_index": slot_idx
                    })
                    slot_idx += 1

        return sequence

    @staticmethod
    def _group_sequence_into_rows(
        sequence: list,
        layout_mode: str,
        printable_w_mm: float,
        gap_spaces: int = 7,
        tab_gap_mm: float = 15.0
    ) -> list:
        pair_gap_mm = (gap_spaces / 7.0) * 5.0
        unit_gap_mm = max(0.0, float(tab_gap_mm))

        rows = []
        current_row = []
        current_w = 0.0

        for entry in sequence:
            item = entry["item"]
            w_mm = item["width_mm"]

            gap_before = 0.0
            if current_w > 0:
                if layout_mode == "pair_top_bot" and not entry["is_pair_start"]:
                    gap_before = pair_gap_mm
                else:
                    gap_before = unit_gap_mm

            if current_row and (current_w + gap_before + w_mm > printable_w_mm + 0.1):
                rows.append(current_row)
                current_row = []
                current_w = 0.0
                gap_before = 0.0

            entry_data = dict(entry)
            entry_data["gap_before"] = gap_before
            current_row.append(entry_data)
            current_w += (gap_before + w_mm)

        if current_row:
            rows.append(current_row)

        return rows

    @staticmethod
    def _paginate_rows(
        rows: list,
        page_h_mm: float,
        margin_mm: float,
        row_gap_mm: float,
        top_label_pad_mm: float = 0.0,
        bottom_label_pad_mm: float = 0.0
    ) -> list:
        """Split rows into pages identically for both PDF and DOCX."""
        pages = []
        current_page = []
        curr_y_mm = page_h_mm - margin_mm - top_label_pad_mm

        for row in rows:
            row_h_mm = max(entry["item"]["height_mm"] for entry in row)
            if current_page and (curr_y_mm - row_h_mm - bottom_label_pad_mm < margin_mm - 0.1):
                pages.append(current_page)
                current_page = []
                curr_y_mm = page_h_mm - margin_mm - top_label_pad_mm

            current_page.append((row, row_h_mm))
            curr_y_mm -= (row_h_mm + row_gap_mm)

        if current_page:
            pages.append(current_page)

        return pages

    @staticmethod
    def _draw_pdf_calibration_ruler(c: canvas.Canvas, margin_mm: float):
        """
        Draw a 50 mm x 50 mm L-shaped 1:1 physical ruler in the bottom-left
        margin area with 1mm, 5mm, 10mm ticks and 1cm-5cm labels on each cm mark.
        """
        origin_x = max(4.0, min(margin_mm * 0.45, 7.0))
        origin_y = max(4.5, min(margin_mm * 0.45, 7.0))
        length_mm = 50.0

        c.saveState()
        c.setStrokeColor(colors.HexColor('#0f172a'))
        c.setFillColor(colors.HexColor('#0f172a'))

        # Main L-axis lines
        c.setLineWidth(0.85)
        c.line(origin_x * reportlab_mm, origin_y * reportlab_mm,
               (origin_x + length_mm) * reportlab_mm, origin_y * reportlab_mm)
        c.line(origin_x * reportlab_mm, origin_y * reportlab_mm,
               origin_x * reportlab_mm, (origin_y + length_mm) * reportlab_mm)

        # Horizontal ruler ticks (1mm, 5mm, 10mm) + 1cm..5cm labels
        for tick_mm in range(0, 51):
            tx = (origin_x + tick_mm) * reportlab_mm
            if tick_mm % 10 == 0:
                tick_len = 3.6
                c.setLineWidth(0.8)
            elif tick_mm % 5 == 0:
                tick_len = 2.4
                c.setLineWidth(0.6)
            else:
                tick_len = 1.3
                c.setLineWidth(0.4)

            c.line(tx, origin_y * reportlab_mm, tx, (origin_y + tick_len) * reportlab_mm)

            if tick_mm > 0 and tick_mm % 10 == 0:
                c.setFont("Helvetica-Bold", 5.5)
                c.drawCentredString(tx, (origin_y + 4.2) * reportlab_mm, f"{tick_mm // 10}cm")

        # Vertical ruler ticks (1mm, 5mm, 10mm) + 1cm..5cm labels
        for tick_mm in range(0, 51):
            ty = (origin_y + tick_mm) * reportlab_mm
            if tick_mm % 10 == 0:
                tick_len = 3.6
                c.setLineWidth(0.8)
            elif tick_mm % 5 == 0:
                tick_len = 2.4
                c.setLineWidth(0.6)
            else:
                tick_len = 1.3
                c.setLineWidth(0.4)

            c.line(origin_x * reportlab_mm, ty, (origin_x + tick_len) * reportlab_mm, ty)

            if tick_mm > 0 and tick_mm % 10 == 0:
                c.setFont("Helvetica-Bold", 5.5)
                c.drawString((origin_x + 4.1) * reportlab_mm, ty - (0.7 * reportlab_mm), f"{tick_mm // 10}cm")

        # Origin & scale badge below baseline so it never overlaps 1cm ticks
        c.setFont("Helvetica-Bold", 5)
        c.drawString(origin_x * reportlab_mm, max(1.5, origin_y - 2.6) * reportlab_mm, "CAL 1:1 (0-5cm)")
        c.restoreState()

    @staticmethod
    def _build_docx_ruler_png(width_mm: float = 50.0, height_mm: float = 8.0) -> bytes:
        """Render a crisp 600 DPI horizontal 5cm calibration ruler PNG for DOCX footer."""
        from PIL import ImageDraw, ImageFont
        dpi = 600.0
        px_per_mm = dpi / 25.4
        w_px = int(round((width_mm + 4.0) * px_per_mm))
        h_px = int(round(height_mm * px_per_mm))
        margin_px = int(round(2.0 * px_per_mm))

        img = Image.new("RGB", (w_px, h_px), (255, 255, 255))
        draw = ImageDraw.Draw(img)
        base_y = h_px - int(round(1.0 * px_per_mm))
        end_x = margin_px + int(round(width_mm * px_per_mm))

        draw.line([(margin_px, base_y), (end_x, base_y)], fill=(15, 23, 42), width=4)

        try:
            font = ImageFont.truetype("/usr/share/fonts/truetype/dejavu/DejaVuSans-Bold.ttf", int(round(1.9 * px_per_mm)))
        except OSError:
            font = ImageFont.load_default()

        for tick_mm in range(0, 51):
            tx = margin_px + int(round(tick_mm * px_per_mm))
            if tick_mm % 10 == 0:
                t_len = int(round(3.6 * px_per_mm))
                lw = 4
            elif tick_mm % 5 == 0:
                t_len = int(round(2.4 * px_per_mm))
                lw = 3
            else:
                t_len = int(round(1.3 * px_per_mm))
                lw = 2
            draw.line([(tx, base_y), (tx, base_y - t_len)], fill=(15, 23, 42), width=lw)

            if tick_mm > 0 and tick_mm % 10 == 0:
                label = f"{tick_mm // 10}cm"
                bbox = draw.textbbox((0, 0), label, font=font)
                tw = bbox[2] - bbox[0]
                th = bbox[3] - bbox[1]
                draw.text((tx - tw // 2, base_y - t_len - th - int(round(0.4 * px_per_mm))), label, fill=(15, 23, 42), font=font)

        buf = io.BytesIO()
        img.save(buf, format="PNG")
        return buf.getvalue()

    @staticmethod
    def _draw_pdf_alignment_target(c: canvas.Canvas, cx_mm: float, cy_mm: float):
        """Draw a hairline precision alignment crosshair target (circle + cross) for 2-layer pin registration."""
        r_mm = 0.85
        arm_mm = 1.45
        c.saveState()
        c.setStrokeColor(colors.HexColor('#0f172a'))
        c.setLineWidth(0.3)
        c.circle(cx_mm * reportlab_mm, cy_mm * reportlab_mm, r_mm * reportlab_mm, stroke=1, fill=0)
        c.line((cx_mm - arm_mm) * reportlab_mm, cy_mm * reportlab_mm,
               (cx_mm + arm_mm) * reportlab_mm, cy_mm * reportlab_mm)
        c.line(cx_mm * reportlab_mm, (cy_mm - arm_mm) * reportlab_mm,
               cx_mm * reportlab_mm, (cy_mm + arm_mm) * reportlab_mm)
        c.restoreState()

    @staticmethod
    def generate_docx(
        items: list,
        gap_spaces: int = 7,
        tab_gap_mm: float = 15.0,
        row_gap_mm: float = 12.0,
        margin_mm: float = DEFAULT_MARGIN_MM,
        layout_mode: str = "pair_top_bot",
        paper_orientation: str = "portrait",
        show_cut_lines: bool = True,
        cut_margin_mm: float = 6.0,
        cut_line_style: str = "full",
        show_calibration: bool = True,
        show_alignment_marks: bool = False,
        show_size_label: bool = True,
        show_name_label: bool = True,
        auto_center: bool = True,
        vertical_center: bool = True,
        slots_visibility: list = None
    ) -> bytes:
        doc = Document()
        page_w_mm, page_h_mm = PCBProcessor.get_page_size_mm(paper_orientation)

        section = doc.sections[0]
        section.page_width = Mm(page_w_mm)
        section.page_height = Mm(page_h_mm)
        section.top_margin = Mm(margin_mm)
        section.bottom_margin = Mm(margin_mm)
        section.left_margin = Mm(margin_mm)
        section.right_margin = Mm(margin_mm)

        if vertical_center:
            sectPr = section._sectPr
            for child in list(sectPr):
                if child.tag == qn('w:vAlign'):
                    sectPr.remove(child)
            vAlign = OxmlElement('w:vAlign')
            vAlign.set(qn('w:val'), 'center')
            sectPr.append(vAlign)

        # Normal style minimal spacing so tables align cleanly
        normal_style = doc.styles['Normal']
        normal_style.paragraph_format.space_before = Pt(0)
        normal_style.paragraph_format.space_after = Pt(0)

        sequence = PCBProcessor._build_sequence(items, layout_mode, slots_visibility=slots_visibility)
        printable_w_mm = page_w_mm - (2 * margin_mm)
        rows = PCBProcessor._group_sequence_into_rows(
            sequence, layout_mode, printable_w_mm, gap_spaces=gap_spaces, tab_gap_mm=tab_gap_mm
        )
        safe_cut_margin = max(1.0, min(10.0, float(cut_margin_mm)))
        top_pad_mm = max(4.5 if show_name_label else 0.0, (safe_cut_margin + 0.5) if show_cut_lines else 0.0)
        bottom_pad_mm = max(4.0 if show_size_label else 0.0, (safe_cut_margin + 0.5) if show_cut_lines else 0.0)
        pages = PCBProcessor._paginate_rows(
            rows, page_h_mm, margin_mm, row_gap_mm,
            top_label_pad_mm=top_pad_mm, bottom_label_pad_mm=bottom_pad_mm
        )

        for page_idx, page_rows in enumerate(pages):
            if page_idx > 0:
                doc.add_page_break()

            if show_cut_lines:
                p_top_cut = doc.add_paragraph()
                p_top_cut.paragraph_format.space_before = Pt(0)
                p_top_cut.paragraph_format.space_after = Pt(safe_cut_margin * 2.83465)
                p_top_cut.paragraph_format.line_spacing = 1.0
                _set_paragraph_dashed_bottom_border(p_top_cut)
                p_top_cut.add_run("").font.size = Pt(1)

            for row_idx, (row, row_h_mm) in enumerate(page_rows):
                # Build flat column spec: optional outer cut gutters + PCB cells + internal gaps
                col_specs = []
                if show_cut_lines:
                    col_specs.append({"type": "cut_outer_left", "width_mm": safe_cut_margin})

                for entry_idx, entry in enumerate(row):
                    gap_before = entry["gap_before"]
                    is_start = entry["is_pair_start"]
                    if entry_idx > 0 and gap_before > 0:
                        if show_cut_lines and (layout_mode != "pair_top_bot" or is_start):
                            half_gap = gap_before / 2.0
                            col_specs.append({"type": "cut_left", "width_mm": half_gap})
                            col_specs.append({"type": "spacer", "width_mm": half_gap})
                        else:
                            col_specs.append({"type": "spacer", "width_mm": gap_before})
                    col_specs.append({"type": "pcb", "entry": entry, "width_mm": entry["item"]["width_mm"]})

                if show_cut_lines:
                    col_specs.append({"type": "cut_outer_right", "width_mm": safe_cut_margin})

                table = doc.add_table(rows=1, cols=len(col_specs))
                table.autofit = False
                table.alignment = WD_TABLE_ALIGNMENT.CENTER if auto_center else WD_TABLE_ALIGNMENT.LEFT
                _clear_table_borders(table)

                # Explicit tblGrid column widths for exact mm layout in Word & LibreOffice
                tblGrid = table._tbl.tblGrid
                for child in list(tblGrid):
                    tblGrid.remove(child)
                for spec in col_specs:
                    gridCol = OxmlElement('w:gridCol')
                    gridCol.set(qn('w:w'), str(_mm_to_twips(spec["width_mm"])))
                    tblGrid.append(gridCol)

                tr = table.rows[0]
                _set_row_height_twips(tr, _mm_to_twips(row_h_mm))

                for c_idx, spec in enumerate(col_specs):
                    cell = tr.cells[c_idx]
                    _set_cell_width_twips(cell, _mm_to_twips(spec["width_mm"]))
                    _set_cell_margins_zero(cell)
                    cell.vertical_alignment = WD_ALIGN_VERTICAL.CENTER

                    p_cell = cell.paragraphs[0]
                    p_cell.paragraph_format.space_before = Pt(0)
                    p_cell.paragraph_format.space_after = Pt(0)
                    p_cell.paragraph_format.line_spacing = 1.0

                    if spec["type"] == "cut_left":
                        _set_cell_dashed_right_border(cell)
                    elif spec["type"] == "cut_outer_left":
                        _set_cell_dashed_left_border(cell)
                    elif spec["type"] == "cut_outer_right":
                        _set_cell_dashed_right_border(cell)
                    elif spec["type"] == "pcb":
                        entry = spec["entry"]
                        item = entry["item"]
                        if entry.get("visible", True):
                            custom_name = str(item.get("custom_name", "") or "").strip()
                            if show_name_label and custom_name:
                                p_cell.alignment = WD_ALIGN_PARAGRAPH.CENTER
                                p_cell.paragraph_format.space_after = Pt(1.5)
                                r_name = p_cell.add_run(custom_name)
                                r_name.font.size = Pt(7.5)
                                r_name.font.bold = True

                                p_img = cell.add_paragraph()
                                p_img.alignment = WD_ALIGN_PARAGRAPH.CENTER
                                p_img.paragraph_format.space_before = Pt(0)
                                p_img.paragraph_format.space_after = Pt(0)
                                p_img.paragraph_format.line_spacing = 1.0
                                run_img = p_img.add_run()
                            else:
                                p_cell.alignment = WD_ALIGN_PARAGRAPH.CENTER
                                run_img = p_cell.add_run()

                            img_buf = io.BytesIO()
                            item["image"].save(img_buf, format="PNG")
                            img_buf.seek(0)
                            run_img.add_picture(
                                img_buf,
                                width=Mm(item["width_mm"]),
                                height=Mm(item["height_mm"])
                            )
                            if show_size_label:
                                p_lbl = cell.add_paragraph()
                                p_lbl.alignment = WD_ALIGN_PARAGRAPH.CENTER
                                p_lbl.paragraph_format.space_before = Pt(1.5)
                                p_lbl.paragraph_format.space_after = Pt(0)
                                p_lbl.paragraph_format.line_spacing = 1.0
                                r_lbl = p_lbl.add_run(f"Uk: {_format_dim_mm(item['width_mm'])}mm x {_format_dim_mm(item['height_mm'])}mm")
                                r_lbl.font.size = Pt(7.5)
                                r_lbl.font.bold = True

                # Row gap / horizontal cut line between rows on the same page
                if row_idx < len(page_rows) - 1:
                    if show_cut_lines:
                        half_gap_pt = (row_gap_mm / 2.0) * 2.83465
                        p_cut = doc.add_paragraph()
                        p_cut.paragraph_format.space_before = Pt(half_gap_pt)
                        p_cut.paragraph_format.space_after = Pt(half_gap_pt)
                        p_cut.paragraph_format.line_spacing = 1.0
                        _set_paragraph_dashed_bottom_border(p_cut)
                        run_dummy = p_cut.add_run("")
                        run_dummy.font.size = Pt(1)
                    elif row_gap_mm > 0:
                        p_sp = doc.add_paragraph()
                        p_sp.paragraph_format.space_before = Pt(row_gap_mm * 2.83465)
                        p_sp.paragraph_format.space_after = Pt(0)
                        p_sp.paragraph_format.line_spacing = 1.0
                        run_dummy = p_sp.add_run("")
                        run_dummy.font.size = Pt(1)
                elif show_cut_lines:
                    p_bot_cut = doc.add_paragraph()
                    p_bot_cut.paragraph_format.space_before = Pt(safe_cut_margin * 2.83465)
                    p_bot_cut.paragraph_format.space_after = Pt(0)
                    p_bot_cut.paragraph_format.line_spacing = 1.0
                    _set_paragraph_dashed_bottom_border(p_bot_cut)
                    p_bot_cut.add_run("").font.size = Pt(1)

        if show_calibration:
            section.footer_distance = Mm(max(2.5, min(margin_mm * 0.3, 5.5)))
            footer = section.footer
            p_cal = footer.paragraphs[0]
            p_cal.alignment = WD_ALIGN_PARAGRAPH.LEFT
            p_cal.paragraph_format.space_before = Pt(0)
            p_cal.paragraph_format.space_after = Pt(0)
            ruler_png = PCBProcessor._build_docx_ruler_png(width_mm=50.0, height_mm=8.0)
            r_cal = p_cal.add_run()
            r_cal.add_picture(io.BytesIO(ruler_png), width=Mm(54.0), height=Mm(8.0))

        output_buf = io.BytesIO()
        doc.save(output_buf)
        return output_buf.getvalue()

    @staticmethod
    def generate_pdf(
        items: list,
        gap_spaces: int = 7,
        tab_gap_mm: float = 15.0,
        row_gap_mm: float = 12.0,
        margin_mm: float = DEFAULT_MARGIN_MM,
        layout_mode: str = "pair_top_bot",
        paper_orientation: str = "portrait",
        show_cut_lines: bool = True,
        cut_margin_mm: float = 6.0,
        cut_line_style: str = "full",
        show_calibration: bool = True,
        show_alignment_marks: bool = False,
        show_size_label: bool = True,
        show_name_label: bool = True,
        auto_center: bool = True,
        vertical_center: bool = True,
        slots_visibility: list = None
    ) -> bytes:
        output_buf = io.BytesIO()
        page_w_mm, page_h_mm = PCBProcessor.get_page_size_mm(paper_orientation)
        pagesize = landscape(A4) if str(paper_orientation).lower() == "landscape" else A4
        c = canvas.Canvas(output_buf, pagesize=pagesize)

        safe_cut_margin = max(1.0, min(10.0, float(cut_margin_mm)))
        style_mode = "corners" if str(cut_line_style).lower() == "corners" else "full"

        sequence = PCBProcessor._build_sequence(items, layout_mode, slots_visibility=slots_visibility)
        printable_w_mm = page_w_mm - (2 * margin_mm)
        printable_h_mm = page_h_mm - (2 * margin_mm)
        rows = PCBProcessor._group_sequence_into_rows(
            sequence, layout_mode, printable_w_mm, gap_spaces=gap_spaces, tab_gap_mm=tab_gap_mm
        )
        top_pad_mm = max(
            4.5 if show_name_label else 0.0,
            (safe_cut_margin + 0.5) if show_cut_lines else 0.0,
            3.5 if show_alignment_marks else 0.0
        )
        bottom_pad_mm = max(
            4.0 if show_size_label else 0.0,
            (safe_cut_margin + 0.5) if show_cut_lines else 0.0,
            3.5 if show_alignment_marks else 0.0
        )
        pages = PCBProcessor._paginate_rows(
            rows, page_h_mm, margin_mm, row_gap_mm,
            top_label_pad_mm=top_pad_mm, bottom_label_pad_mm=bottom_pad_mm
        )

        from reportlab.lib.utils import ImageReader

        for page_idx, page_rows in enumerate(pages):
            if page_idx > 0:
                c.showPage()

            if show_calibration and page_idx == 0:
                PCBProcessor._draw_pdf_calibration_ruler(c, margin_mm)

            total_page_h_mm = (
                top_pad_mm
                + sum(rh for _, rh in page_rows)
                + max(0, len(page_rows) - 1) * row_gap_mm
                + bottom_pad_mm
            )
            if vertical_center and total_page_h_mm < printable_h_mm:
                top_offset_mm = (printable_h_mm - total_page_h_mm) / 2.0
                curr_y_mm = page_h_mm - margin_mm - top_offset_mm - top_pad_mm
            else:
                curr_y_mm = page_h_mm - margin_mm - top_pad_mm

            page_min_x_mm = None
            page_max_x_mm = None
            page_top_y_mm = curr_y_mm
            page_bot_y_mm = curr_y_mm
            internal_vert_cuts = []
            internal_horiz_cuts = []

            for row_idx, (row, row_h_mm) in enumerate(page_rows):
                total_row_w_mm = sum(entry["gap_before"] + entry["item"]["width_mm"] for entry in row)

                if auto_center and total_row_w_mm < page_w_mm:
                    curr_x_mm = (page_w_mm - total_row_w_mm) / 2.0
                else:
                    curr_x_mm = margin_mm

                row_start_x_mm = curr_x_mm
                row_end_x_mm = curr_x_mm + total_row_w_mm
                page_min_x_mm = row_start_x_mm if page_min_x_mm is None else min(page_min_x_mm, row_start_x_mm)
                page_max_x_mm = row_end_x_mm if page_max_x_mm is None else max(page_max_x_mm, row_end_x_mm)

                draw_y_mm = curr_y_mm - row_h_mm
                page_bot_y_mm = draw_y_mm

                for entry_idx, entry in enumerate(row):
                    item = entry["item"]
                    is_start = entry["is_pair_start"]
                    visible = entry.get("visible", True)
                    img = item["image"]
                    w_mm = item["width_mm"]
                    h_mm = item["height_mm"]
                    gap_before = entry["gap_before"]

                    if show_cut_lines and entry_idx > 0 and (layout_mode != "pair_top_bot" or is_start):
                        cut_x_mm = curr_x_mm + (gap_before / 2.0)
                        internal_vert_cuts.append((cut_x_mm, draw_y_mm, curr_y_mm))

                    curr_x_mm += gap_before

                    if visible:
                        img_buf = io.BytesIO()
                        img.save(img_buf, format="PNG")
                        img_buf.seek(0)
                        rl_img = ImageReader(img_buf)

                        # Vertically center items inside row height if heights differ
                        item_y_mm = draw_y_mm + ((row_h_mm - h_mm) / 2.0)

                        c.drawImage(
                            rl_img,
                            curr_x_mm * reportlab_mm,
                            item_y_mm * reportlab_mm,
                            width=w_mm * reportlab_mm,
                            height=h_mm * reportlab_mm,
                            mask='auto'
                        )

                        custom_name = str(item.get("custom_name", "") or "").strip()
                        if show_name_label and custom_name:
                            c.saveState()
                            c.setFillColor(colors.HexColor('#0f172a'))
                            c.setFont("Helvetica-Bold", 7.5)
                            c.drawCentredString(
                                (curr_x_mm + (w_mm / 2.0)) * reportlab_mm,
                                (item_y_mm + h_mm + 1.6) * reportlab_mm,
                                custom_name
                            )
                            c.restoreState()

                        if show_size_label:
                            c.saveState()
                            c.setFillColor(colors.HexColor('#0f172a'))
                            c.setFont("Helvetica-Bold", 7.5)
                            label_text = f"Uk: {_format_dim_mm(w_mm)}mm x {_format_dim_mm(h_mm)}mm"
                            c.drawCentredString(
                                (curr_x_mm + (w_mm / 2.0)) * reportlab_mm,
                                (item_y_mm - 3.3) * reportlab_mm,
                                label_text
                            )
                            c.restoreState()

                        if show_alignment_marks:
                            mark_x_off = 1.8
                            mark_y_off = 1.8
                            for mx in (curr_x_mm - mark_x_off, curr_x_mm + w_mm + mark_x_off):
                                for my in (item_y_mm - mark_y_off, item_y_mm + h_mm + mark_y_off):
                                    PCBProcessor._draw_pdf_alignment_target(c, mx, my)

                    curr_x_mm += w_mm

                if show_cut_lines and row_idx < len(page_rows) - 1:
                    internal_horiz_cuts.append(draw_y_mm - (row_gap_mm / 2.0))

                curr_y_mm -= (row_h_mm + row_gap_mm)

            if show_cut_lines and page_min_x_mm is not None and page_max_x_mm is not None:
                pad_mm = safe_cut_margin
                left_cut_x = page_min_x_mm - pad_mm
                right_cut_x = page_max_x_mm + pad_mm
                top_cut_y = page_top_y_mm + pad_mm
                bot_cut_y = page_bot_y_mm - pad_mm

                c.saveState()
                c.setStrokeColor(colors.HexColor('#0f172a'))
                c.setLineWidth(0.3)

                if style_mode == "corners":
                    tick_mm = 3.5
                    x_coords = sorted(set([round(left_cut_x, 3), round(right_cut_x, 3)] + [round(cx, 3) for cx, _, _ in internal_vert_cuts]))
                    y_coords = sorted(set([round(top_cut_y, 3), round(bot_cut_y, 3)] + [round(cy, 3) for cy in internal_horiz_cuts]))
                    for cx in x_coords:
                        for cy in y_coords:
                            c.line((cx - tick_mm) * reportlab_mm, cy * reportlab_mm,
                                   (cx + tick_mm) * reportlab_mm, cy * reportlab_mm)
                            c.line(cx * reportlab_mm, (cy - tick_mm) * reportlab_mm,
                                   cx * reportlab_mm, (cy + tick_mm) * reportlab_mm)
                else:
                    c.setDash(3.5, 2.5)

                    # Outer Left & Right vertical cut lines (full paper height)
                    c.line(left_cut_x * reportlab_mm, 0,
                           left_cut_x * reportlab_mm, page_h_mm * reportlab_mm)
                    c.line(right_cut_x * reportlab_mm, 0,
                           right_cut_x * reportlab_mm, page_h_mm * reportlab_mm)

                    # Outer Top & Bottom horizontal cut lines (full paper width)
                    c.line(0, top_cut_y * reportlab_mm,
                           page_w_mm * reportlab_mm, top_cut_y * reportlab_mm)
                    c.line(0, bot_cut_y * reportlab_mm,
                           page_w_mm * reportlab_mm, bot_cut_y * reportlab_mm)

                    # Internal horizontal row dividers (full paper width)
                    for cut_y in internal_horiz_cuts:
                        c.line(0, cut_y * reportlab_mm,
                               page_w_mm * reportlab_mm, cut_y * reportlab_mm)

                    # Internal vertical pair/unit dividers extending to paper edges on top/bottom rows
                    for cut_x, row_bot_y, row_top_y in internal_vert_cuts:
                        y0 = 0.0 if abs(row_bot_y - page_bot_y_mm) < 0.05 else row_bot_y - (row_gap_mm / 2.0)
                        y1 = page_h_mm if abs(row_top_y - page_top_y_mm) < 0.05 else row_top_y + (row_gap_mm / 2.0)
                        c.line(cut_x * reportlab_mm, y0 * reportlab_mm, cut_x * reportlab_mm, y1 * reportlab_mm)

                c.restoreState()

        c.setTitle("PCB Layout Tiler A4 1:1")
        c.save()

        pdf_doc = fitz.open(stream=output_buf.getvalue(), filetype="pdf")
        pdf_doc.xref_set_key(
            pdf_doc.pdf_catalog(),
            "ViewerPreferences",
            "<</PrintScaling /None /PickTrayByPDFSize true>>"
        )
        final_bytes = pdf_doc.tobytes(deflate=True)
        pdf_doc.close()
        return final_bytes
