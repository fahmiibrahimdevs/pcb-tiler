import os
import io
import re
import hashlib
import base64
import tempfile
from flask import Flask, render_template, request, jsonify, send_file
from pcb_processor import PCBProcessor, DEFAULT_THRESHOLD

app = Flask(__name__)
app.config['MAX_CONTENT_LENGTH'] = 64 * 1024 * 1024  # 64MB max upload limit

# In-memory + disk-backed temp cache so Flask reloader restarts don't drop uploaded sessions
UPLOAD_CACHE = {}
CACHE_DIR = os.path.join(tempfile.gettempdir(), 'pcb_layout_tiler_cache')
os.makedirs(CACHE_DIR, exist_ok=True)


def _make_file_id(filename: str, pdf_bytes: bytes) -> str:
    stem = re.sub(r'[^a-zA-Z0-9_-]+', '_', os.path.splitext(filename)[0]).strip('_') or 'pcb'
    digest = hashlib.sha256(pdf_bytes).hexdigest()[:12]
    return f"{stem[:40]}_{len(pdf_bytes)}_{digest}"


def _save_cached_pdf(file_id: str, pdf_bytes: bytes):
    UPLOAD_CACHE[file_id] = pdf_bytes
    safe_id = re.sub(r'[^a-zA-Z0-9_-]', '', file_id)
    cache_path = os.path.join(CACHE_DIR, f"{safe_id}.pdf")
    if not os.path.exists(cache_path):
        with open(cache_path, 'wb') as f:
            f.write(pdf_bytes)


def _load_cached_pdf(file_id: str):
    if file_id in UPLOAD_CACHE:
        return UPLOAD_CACHE[file_id]
    safe_id = re.sub(r'[^a-zA-Z0-9_-]', '', str(file_id or ''))
    if not safe_id:
        return None
    cache_path = os.path.join(CACHE_DIR, f"{safe_id}.pdf")
    if os.path.exists(cache_path):
        with open(cache_path, 'rb') as f:
            data = f.read()
        UPLOAD_CACHE[file_id] = data
        return data
    return None


def _sanitize_output_filename(raw_name: str, export_format: str) -> str:
    ext = '.docx' if export_format == 'docx' else '.pdf'
    name = (raw_name or '').strip()
    name = re.sub(r'[\\/:*?"<>|]+', '_', name)
    if name.lower().endswith('.pdf') or name.lower().endswith('.docx'):
        name = os.path.splitext(name)[0]
    name = name.strip(' .')
    if not name:
        name = 'PROD_PCB_Layout_Tiled_A4'
    return f"{name}{ext}"


@app.route('/')
def index():
    return render_template('index.html')


@app.route('/api/inspect', methods=['POST'])
def inspect_endpoint():
    """
    Receives PDF files, extracts pages, bounding box dimensions (mm), and base64 preview images.
    """
    if 'pdf_files' not in request.files:
        return jsonify({'error': 'Tidak ada file PDF yang diunggah.'}), 400

    files = request.files.getlist('pdf_files')
    if not files or files[0].filename == '':
        return jsonify({'error': 'File PDF tidak boleh kosong.'}), 400

    try:
        threshold = int(request.form.get('threshold', DEFAULT_THRESHOLD))
    except (TypeError, ValueError):
        threshold = DEFAULT_THRESHOLD

    try:
        trace_bold_px = int(request.form.get('trace_bold_px', 0))
    except (TypeError, ValueError):
        trace_bold_px = 0

    results = []

    for file in files:
        if not file.filename.lower().endswith('.pdf'):
            continue

        try:
            pdf_bytes = file.read()
            file_id = _make_file_id(file.filename, pdf_bytes)
            _save_cached_pdf(file_id, pdf_bytes)

            inspect_data = PCBProcessor.inspect_pdf(pdf_bytes, threshold=threshold, trace_bold_px=trace_bold_px)

            pages_list = []
            for p in inspect_data['pages']:
                b64_img = base64.b64encode(p['png_bytes']).decode('utf-8')
                pages_list.append({
                    'page': p['page'],
                    'page_width_mm': p['page_width_mm'],
                    'page_height_mm': p['page_height_mm'],
                    'detected_width_mm': p['detected_width_mm'],
                    'detected_height_mm': p['detected_height_mm'],
                    'preview_b64': f"data:image/png;base64,{b64_img}"
                })

            results.append({
                'file_id': file_id,
                'filename': file.filename,
                'total_pages': inspect_data['total_pages'],
                'pages': pages_list
            })

        except Exception as e:
            return jsonify({'error': f"Gagal membaca PDF {file.filename}: {str(e)}"}), 500

    return jsonify({
        'success': True,
        'files': results
    })


@app.route('/api/inspect_full_page', methods=['POST'])
def inspect_full_page_endpoint():
    """
    Returns full uncropped PDF page preview and original page dimensions (mm)
    for interactive region cropping.
    """
    try:
        data = request.get_json() or {}
        file_id = data.get('file_id')
        page_num = int(data.get('page_num', 1))
        pdf_bytes = _load_cached_pdf(file_id)
        if pdf_bytes is None:
            return jsonify({'error': f'File session {file_id} tidak ditemukan. Silakan upload ulang file.'}), 400

        full_info = PCBProcessor.inspect_full_page(pdf_bytes, page_num=page_num, dpi=150)
        b64_img = base64.b64encode(full_info['png_bytes']).decode('utf-8')
        return jsonify({
            'success': True,
            'page': full_info['page'],
            'page_width_mm': full_info['page_width_mm'],
            'page_height_mm': full_info['page_height_mm'],
            'preview_b64': f"data:image/png;base64,{b64_img}"
        })
    except Exception as e:
        return jsonify({'error': f"Gagal memuat halaman penuh: {str(e)}"}), 500


@app.route('/api/reinspect', methods=['POST'])
def reinspect_endpoint():
    """
    Re-extracts cropped preview images and detected bounding boxes for already uploaded items
    when the user changes binarization threshold, trace boldness, or region crop_box.
    """
    try:
        data = request.get_json() or {}
        threshold = int(data.get('threshold', DEFAULT_THRESHOLD))
        trace_bold_px = int(data.get('trace_bold_px', 0))
        items = data.get('items', [])

        updated = []
        for entry in items:
            file_id = entry.get('file_id')
            page_num = int(entry.get('page_num', 1))
            crop_box = entry.get('crop_box', None)
            snap_to_content = bool(entry.get('snap_to_content', True))

            pdf_bytes = _load_cached_pdf(file_id)
            if pdf_bytes is None:
                return jsonify({'error': f'File session {file_id} tidak ditemukan. Silakan upload ulang file.'}), 400

            p = PCBProcessor.inspect_pdf_page(
                pdf_bytes,
                page_num=page_num,
                threshold=threshold,
                trace_bold_px=trace_bold_px,
                crop_box=crop_box,
                snap_to_content=snap_to_content
            )
            b64_img = base64.b64encode(p['png_bytes']).decode('utf-8')
            updated.append({
                'item_id': entry.get('id'),
                'detected_width_mm': p['detected_width_mm'],
                'detected_height_mm': p['detected_height_mm'],
                'preview_b64': f"data:image/png;base64,{b64_img}"
            })

        return jsonify({'success': True, 'items': updated})
    except Exception as e:
        return jsonify({'error': f"Gagal memperbarui threshold: {str(e)}"}), 500


@app.route('/api/generate', methods=['POST'])
def generate_endpoint():
    """
    Generates PDF or DOCX layout document with 600 DPI binarization, cut lines,
    rotation, A4 portrait/landscape, 1:1 calibration ruler, and optional fixed-position slots_visibility.
    """
    try:
        data = request.get_json() or {}
        export_format = str(data.get('export_format', 'pdf')).lower()
        layout_mode = data.get('layout_mode', 'pair_top_bot')
        paper_orientation = str(data.get('paper_orientation', 'portrait')).lower()

        gap_spaces = int(data.get('gap_spaces', 7))
        tab_gap_mm = float(data.get('tab_gap_mm', 15.0))
        row_gap_mm = float(data.get('row_gap_mm', 12.0))
        margin_mm = float(data.get('margin_mm', 12.7))
        threshold = int(data.get('threshold', DEFAULT_THRESHOLD))
        trace_bold_px = int(data.get('trace_bold_px', 0))
        show_cut_lines = bool(data.get('show_cut_lines', True))
        cut_margin_mm = float(data.get('cut_margin_mm', 6.0))
        cut_line_style = str(data.get('cut_line_style', 'full')).lower()
        show_calibration = bool(data.get('show_calibration', True))
        show_alignment_marks = bool(data.get('show_alignment_marks', False))
        show_size_label = bool(data.get('show_size_label', True))
        show_name_label = bool(data.get('show_name_label', True))
        auto_center = bool(data.get('auto_center', True))
        vertical_center = bool(data.get('vertical_center', True))
        preview_inline = bool(data.get('preview_inline', False))
        slots_visibility = data.get('slots_visibility', None)
        download_name = _sanitize_output_filename(data.get('output_filename', ''), export_format)

        items_config = data.get('items', [])

        if not items_config:
            return jsonify({'error': 'Tidak ada item PCB yang dipilih.'}), 400

        processed_items = []

        for item in items_config:
            file_id = item.get('file_id')
            page_num = int(item.get('page_num', 1))
            override_w = float(item.get('width_mm', 0))
            override_h = float(item.get('height_mm', 0))
            copies = int(item.get('copies', 1))
            crop_content = bool(item.get('crop_content', True))
            crop_box = item.get('crop_box', None)
            snap_to_content = bool(item.get('snap_to_content', True))
            reverse_layout = bool(item.get('reverse_layout', False) or item.get('is_mirrored', False))
            mirror_y = bool(item.get('mirror_y', False))
            invert_colors = bool(item.get('invert_colors', False))
            rotation = int(item.get('rotation', 0))

            pdf_bytes = _load_cached_pdf(file_id)
            if pdf_bytes is None:
                return jsonify({'error': f'File session {file_id} tidak ditemukan. Silakan upload ulang file.'}), 400

            pil_img, detected_w, detected_h = PCBProcessor.render_pcb_image(
                pdf_bytes=pdf_bytes,
                page_num=page_num,
                crop_content=crop_content,
                crop_box=crop_box,
                snap_to_content=snap_to_content,
                reverse_layout=reverse_layout,
                mirror_y=mirror_y,
                invert_colors=invert_colors,
                trace_bold_px=trace_bold_px,
                rotation=rotation,
                threshold=threshold
            )

            final_w = override_w if override_w > 0 else detected_w
            final_h = override_h if override_h > 0 else detected_h

            processed_items.append({
                'image': pil_img,
                'width_mm': final_w,
                'height_mm': final_h,
                'copies': copies,
                'label': item.get('filename', 'PCB'),
                'custom_name': str(item.get('custom_name', '') or '').strip()
            })

        if export_format == 'docx':
            docx_bytes = PCBProcessor.generate_docx(
                processed_items,
                gap_spaces=gap_spaces,
                tab_gap_mm=tab_gap_mm,
                row_gap_mm=row_gap_mm,
                margin_mm=margin_mm,
                layout_mode=layout_mode,
                paper_orientation=paper_orientation,
                show_cut_lines=show_cut_lines,
                cut_margin_mm=cut_margin_mm,
                cut_line_style=cut_line_style,
                show_calibration=show_calibration,
                show_alignment_marks=show_alignment_marks,
                show_size_label=show_size_label,
                show_name_label=show_name_label,
                auto_center=auto_center,
                vertical_center=vertical_center,
                slots_visibility=slots_visibility
            )
            return send_file(
                io.BytesIO(docx_bytes),
                mimetype='application/vnd.openxmlformats-officedocument.wordprocessingml.document',
                as_attachment=True,
                download_name=download_name
            )
        else:
            pdf_bytes = PCBProcessor.generate_pdf(
                processed_items,
                gap_spaces=gap_spaces,
                tab_gap_mm=tab_gap_mm,
                row_gap_mm=row_gap_mm,
                margin_mm=margin_mm,
                layout_mode=layout_mode,
                paper_orientation=paper_orientation,
                show_cut_lines=show_cut_lines,
                cut_margin_mm=cut_margin_mm,
                cut_line_style=cut_line_style,
                show_calibration=show_calibration,
                show_alignment_marks=show_alignment_marks,
                show_size_label=show_size_label,
                show_name_label=show_name_label,
                auto_center=auto_center,
                vertical_center=vertical_center,
                slots_visibility=slots_visibility
            )
            return send_file(
                io.BytesIO(pdf_bytes),
                mimetype='application/pdf',
                as_attachment=not preview_inline,
                download_name=download_name
            )

    except Exception as e:
        return jsonify({'error': f"Gagal meng-generate dokumen: {str(e)}"}), 500


if __name__ == '__main__':
    port = int(os.environ.get('PORT', 5050))
    print(f"🚀 PCB Layout Tiler running on http://127.0.0.1:{port}")
    app.run(host='0.0.0.0', port=port, debug=True)
