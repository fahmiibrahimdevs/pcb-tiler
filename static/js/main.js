document.addEventListener('DOMContentLoaded', () => {
    // DOM Elements
    const dropzone = document.getElementById('dropzone');
    const pdfFileInput = document.getElementById('pdfFileInput');

    const itemsCard = document.getElementById('itemsCard');
    const itemsContainer = document.getElementById('itemsContainer');
    const btnAutoPairItems = document.getElementById('btnAutoPairItems');
    const btnClearAllItems = document.getElementById('btnClearAllItems');
    const settingsCard = document.getElementById('settingsCard');

    const btnTabFinal = document.getElementById('btnTabFinal');
    const btnTabTest = document.getElementById('btnTabTest');
    const modeFinalView = document.getElementById('modeFinalView');
    const modeTestView = document.getElementById('modeTestView');

    const slotsContainer = document.getElementById('slotsContainer');
    const btnSelectSlot1 = document.getElementById('btnSelectSlot1');
    const btnSelectAllSlots = document.getElementById('btnSelectAllSlots');
    const btnClearAllSlots = document.getElementById('btnClearAllSlots');

    const orientationCards = document.querySelectorAll('.orientation-card');
    const layoutModeSelect = document.getElementById('layoutMode');

    const rowGapMmSlider = document.getElementById('rowGapMm');
    const rowGapVal = document.getElementById('rowGapVal');

    const gapSpacesSlider = document.getElementById('gapSpaces');
    const gapSpacesVal = document.getElementById('gapSpacesVal');

    const tabGapMmSlider = document.getElementById('tabGapMm');
    const tabGapVal = document.getElementById('tabGapVal');

    const marginMmSlider = document.getElementById('marginMm');
    const marginMmVal = document.getElementById('marginMmVal');

    const thresholdSlider = document.getElementById('thresholdSlider');
    const thresholdVal = document.getElementById('thresholdVal');
    const boldnessPills = document.querySelectorAll('.boldness-pill');
    const presetPills = document.querySelectorAll('.preset-pill');
    const btnResetSettings = document.getElementById('btnResetSettings');

    const zoomPaperSlider = document.getElementById('zoomPaperSlider');
    const zoomPaperVal = document.getElementById('zoomPaperVal');
    const btnResetZoom = document.getElementById('btnResetZoom');
    const btnFitZoom = document.getElementById('btnFitZoom');

    const autoCenterCheck = document.getElementById('autoCenter');
    const verticalCenterCheck = document.getElementById('verticalCenter');
    const showCutLinesCheck = document.getElementById('showCutLines');
    const cutOptionsBox = document.getElementById('cutOptionsBox');
    const cutMarginMmSlider = document.getElementById('cutMarginMm');
    const cutMarginVal = document.getElementById('cutMarginVal');
    const cutStylePills = document.querySelectorAll('.cut-style-pill');
    const showAlignmentMarksCheck = document.getElementById('showAlignmentMarks');
    const showCalibrationCheck = document.getElementById('showCalibration');
    const showNameLabelCheck = document.getElementById('showNameLabel');
    const showSizeLabelCheck = document.getElementById('showSizeLabel');
    const btnAutoMaxPage = document.getElementById('btnAutoMaxPage');

    const outputFilenameInput = document.getElementById('outputFilename');
    const outputExtBadge = document.getElementById('outputExtBadge');
    const btnResetFilename = document.getElementById('btnResetFilename');

    const formatCards = document.querySelectorAll('.format-card');
    const btnPreviewPdf = document.getElementById('btnPreviewPdf');
    const btnPreviewPdfLabel = btnPreviewPdf ? btnPreviewPdf.querySelector('.btn-label') : null;
    const btnGenerate = document.getElementById('btnGenerate');
    const btnGenerateLabel = btnGenerate.querySelector('.btn-label');

    // Crop Modal Elements
    const cropModal = document.getElementById('cropModal');
    const cropModalTitle = document.getElementById('cropModalTitle');
    const cropModalSubtitle = document.getElementById('cropModalSubtitle');
    const cropSelDims = document.getElementById('cropSelDims');
    const cropImageWrap = document.getElementById('cropImageWrap');
    const cropFullImage = document.getElementById('cropFullImage');
    const cropSelectionBox = document.getElementById('cropSelectionBox');
    const cropSnapCheck = document.getElementById('cropSnapCheck');
    const btnCloseCropModal = document.getElementById('btnCloseCropModal');
    const btnCropReset = document.getElementById('btnCropReset');
    const btnCropCancel = document.getElementById('btnCropCancel');
    const btnCropApply = document.getElementById('btnCropApply');

    // Preview Elements
    const canvasBody = document.getElementById('canvasBody');
    const previewEmpty = document.getElementById('previewEmpty');
    const a4PagesWrapper = document.getElementById('a4PagesWrapper');
    const statPages = document.getElementById('statPages');
    const statCapacity = document.getElementById('statCapacity');
    const statEfficiency = document.getElementById('statEfficiency');
    const statOverflow = document.getElementById('statOverflow');
    const statPattern = document.getElementById('statPattern');

    // App State
    let loadedItems = [];
    let activeMode = 'final'; // 'final' or 'test'
    let slotVisibilityByKey = {}; // { [slotKey]: boolean }
    let isFilenameCustomEdited = false;
    let thresholdTimer = null;

    // SweetAlert2 Dark Notification Helper
    function showAlert(title, text, icon = 'info') {
        if (typeof Swal !== 'undefined') {
            Swal.fire({
                title,
                text,
                icon,
                background: '#0b0f19',
                color: '#f8fafc',
                confirmButtonColor: icon === 'error' ? '#f43f5e' : '#06b6d4'
            });
        } else {
            alert(`${title}: ${text}`);
        }
    }

    function getPaperOrientation() {
        const checked = document.querySelector('input[name="paperOrientation"]:checked');
        return checked ? checked.value : 'portrait';
    }

    function getExportFormat() {
        const checked = document.querySelector('input[name="exportFormat"]:checked');
        return checked ? checked.value : 'pdf';
    }

    function getCutLineStyle() {
        const checked = document.querySelector('input[name="cutLineStyle"]:checked');
        return checked ? checked.value : 'full';
    }

    function getTraceBoldPx() {
        const checked = document.querySelector('input[name="traceBoldPx"]:checked');
        return checked ? (parseInt(checked.value, 10) || 0) : 0;
    }

    function setTraceBoldPx(val) {
        const target = String(val);
        boldnessPills.forEach(pill => {
            const radio = pill.querySelector('input');
            const match = radio && radio.value === target;
            pill.classList.toggle('active', Boolean(match));
            if (radio) radio.checked = Boolean(match);
        });
    }

    function setCutLineStyle(val) {
        cutStylePills.forEach(pill => {
            const radio = pill.querySelector('input');
            const match = radio && radio.value === val;
            pill.classList.toggle('active', Boolean(match));
            if (radio) radio.checked = Boolean(match);
        });
    }

    function clearActivePreset() {
        presetPills.forEach(p => p.classList.remove('active'));
    }

    function getPageSizeMm() {
        return getPaperOrientation() === 'landscape'
            ? { width: 297.0, height: 210.0 }
            : { width: 210.0, height: 297.0 };
    }

    function updateControlLabels() {
        const gapSpaces = parseInt(gapSpacesSlider.value, 10) || 7;
        const pairGapMm = ((gapSpaces / 7.0) * 5.0).toFixed(1);
        rowGapVal.textContent = `${rowGapMmSlider.value} mm`;
        gapSpacesVal.textContent = `${gapSpaces} Spasi · ${pairGapMm} mm`;
        tabGapVal.textContent = `${tabGapMmSlider.value} mm`;
        marginMmVal.textContent = `${marginMmSlider.value} mm`;
        cutMarginVal.textContent = `${cutMarginMmSlider.value} mm`;
        if (cutOptionsBox) cutOptionsBox.classList.toggle('is-disabled', !showCutLinesCheck.checked);
        thresholdVal.textContent = `${thresholdSlider.value}`;
        zoomPaperVal.textContent = `${zoomPaperSlider.value}%`;
        outputExtBadge.textContent = getExportFormat() === 'docx' ? '.docx' : '.pdf';
        statPattern.textContent = layoutModeSelect.value === 'pair_top_bot'
            ? 'Pola: Pasangan'
            : 'Pola: Grid';
    }

    function formatDimMm(val) {
        const rounded = Math.round(Number(val) * 10) / 10;
        return Number.isInteger(rounded) ? String(rounded) : rounded.toFixed(1);
    }

    function suggestDefaultPcbName(filename) {
        let base = String(filename || '').replace(/\.pdf$/i, '').trim();
        base = base.replace(/^(?:REV_|TS_|TOP_|BOT_|BOTTOM_|TEST_|PROD_|READY_|BM_|TM_|MASK_)+/i, '');
        base = base.replace(/[_-]\d{4}-\d{2}-\d{2}$/, '');
        base = base.replace(/[_]+/g, ' ').trim();
        return base || 'PCB';
    }

    function resetToDefaultSettings() {
        try {
            Object.keys(localStorage).forEach(k => {
                if (k.startsWith('pcb_tiler_')) localStorage.removeItem(k);
            });
        } catch (_err) {
            // Ignore storage access restrictions
        }

        zoomPaperSlider.value = 100;
        orientationCards.forEach(card => {
            const radio = card.querySelector('input');
            const isDefault = radio && radio.value === 'portrait';
            card.classList.toggle('active', Boolean(isDefault));
            if (radio) radio.checked = Boolean(isDefault);
        });
        layoutModeSelect.value = 'pair_top_bot';
        rowGapMmSlider.value = 12;
        gapSpacesSlider.value = 7;
        tabGapMmSlider.value = 15;
        marginMmSlider.value = 12.7;
        thresholdSlider.value = 220;
        setTraceBoldPx(0);
        clearActivePreset();
        autoCenterCheck.checked = true;
        verticalCenterCheck.checked = true;
        showCutLinesCheck.checked = true;
        cutMarginMmSlider.value = 6;
        setCutLineStyle('full');
        showAlignmentMarksCheck.checked = false;
        showCalibrationCheck.checked = true;
        showNameLabelCheck.checked = true;
        showSizeLabelCheck.checked = true;
        formatCards.forEach(card => {
            const radio = card.querySelector('input');
            const isDefault = radio && radio.value === 'pdf';
            card.classList.toggle('active', Boolean(isDefault));
            if (radio) radio.checked = Boolean(isDefault);
        });
        updateControlLabels();
    }

    resetToDefaultSettings();

    // Generate PROD_ output filename from loaded files
    // e.g. TS_PCB_ECHOVIA_2_2026-12-14.pdf + BOT_PCB_ECHOVIA_2_2026-12-14.pdf -> PROD_PCB_ECHOVIA_2_2026-12-14
    function buildDefaultProdFilename() {
        if (loadedItems.length === 0) return 'PROD_PCB_Layout_Tiled_A4';

        const cleanStem = (filename) => {
            let base = String(filename || '').replace(/\.pdf$/i, '').trim();
            // Strip common layer/status prefixes iteratively (TS_, TOP_, BOT_, TEST_, PROD_, REV_, etc.)
            const prefixRegex = /^(?:REV_|TS_|TOP_|BOT_|BOTTOM_|TEST_|PROD_|READY_|BM_|TM_|MASK_)+/i;
            base = base.replace(prefixRegex, '').replace(/^[_-]+/, '');
            return base || String(filename || 'PCB').replace(/\.pdf$/i, '');
        };

        const stems = loadedItems.map(it => cleanStem(it.filename));
        const chosenStem = stems[0] || 'PCB_Layout_Tiled_A4';
        return `PROD_${chosenStem}`;
    }

    function syncOutputFilename(force = false) {
        if (force || !isFilenameCustomEdited) {
            outputFilenameInput.value = buildDefaultProdFilename();
            if (force) isFilenameCustomEdited = false;
        }
    }

    outputFilenameInput.addEventListener('input', () => {
        isFilenameCustomEdited = outputFilenameInput.value.trim().length > 0;
    });

    if (btnResetFilename) {
        btnResetFilename.addEventListener('click', () => {
            syncOutputFilename(true);
        });
    }

    // Transform base_preview_b64 via offscreen canvas (canonical: 1) rotate CW, 2) mirror X, 3) mirror Y, 4) invert)
    function refreshItemPreviewImage(item) {
        const rot = ((item.rotation || 0) % 360 + 360) % 360;
        const mirror = Boolean(item.reverse_layout);
        const mirrorY = Boolean(item.mirror_y);
        const invert = Boolean(item.invert_colors);

        if (rot === 0 && !mirror && !mirrorY && !invert) {
            item.preview_b64 = item.base_preview_b64;
            return Promise.resolve();
        }

        return new Promise((resolve) => {
            const img = new Image();
            img.onload = () => {
                const canvas = document.createElement('canvas');
                const swapDims = (rot === 90 || rot === 270);
                canvas.width = swapDims ? img.height : img.width;
                canvas.height = swapDims ? img.width : img.height;

                const ctx = canvas.getContext('2d');
                ctx.save();
                ctx.translate(canvas.width / 2, canvas.height / 2);
                ctx.scale(mirror ? -1 : 1, mirrorY ? -1 : 1);
                ctx.rotate((rot * Math.PI) / 180);
                ctx.drawImage(img, -img.width / 2, -img.height / 2);
                ctx.restore();

                if (invert) {
                    const imgData = ctx.getImageData(0, 0, canvas.width, canvas.height);
                    const px = imgData.data;
                    for (let i = 0; i < px.length; i += 4) {
                        px[i] = 255 - px[i];
                        px[i + 1] = 255 - px[i + 1];
                        px[i + 2] = 255 - px[i + 2];
                    }
                    ctx.putImageData(imgData, 0, 0);
                }

                item.preview_b64 = canvas.toDataURL('image/png');
                resolve();
            };
            img.onerror = () => {
                item.preview_b64 = item.base_preview_b64;
                resolve();
            };
            img.src = item.base_preview_b64;
        });
    }

    // Zoom Paper Controls
    zoomPaperSlider.addEventListener('input', () => {
        updateControlLabels();
        updateLiveA4Preview();
    });

    btnResetZoom.addEventListener('click', () => {
        zoomPaperSlider.value = 100;
        updateControlLabels();
        updateLiveA4Preview();
    });

    if (btnFitZoom) {
        btnFitZoom.addEventListener('click', () => {
            const page = getPageSizeMm();
            const baseSheetWidthPx = 560;
            const baseSheetHeightPx = baseSheetWidthPx * (page.height / page.width);
            const availW = Math.max(280, canvasBody.clientWidth - 72);
            const availH = Math.max(320, canvasBody.clientHeight - 88);
            const fitScale = Math.min(availW / baseSheetWidthPx, availH / baseSheetHeightPx);
            const snapped = Math.max(50, Math.min(220, Math.round((fitScale * 100) / 5) * 5));
            zoomPaperSlider.value = snapped;
            updateControlLabels();
            updateLiveA4Preview();
        });
    }

    // Orientation Selector Listener
    orientationCards.forEach(card => {
        card.addEventListener('click', () => {
            orientationCards.forEach(c => c.classList.remove('active'));
            card.classList.add('active');
            const radio = card.querySelector('input');
            if (radio) radio.checked = true;
            updateLiveA4Preview();
        });
    });

    // Mode Switcher Listener
    btnTabFinal.addEventListener('click', () => {
        activeMode = 'final';
        btnTabFinal.classList.add('active');
        btnTabTest.classList.remove('active');
        modeFinalView.classList.remove('hidden');
        modeTestView.classList.add('hidden');
        updateControlLabels();
        updateLiveA4Preview();
    });

    btnTabTest.addEventListener('click', () => {
        activeMode = 'test';
        btnTabTest.classList.add('active');
        btnTabFinal.classList.remove('active');
        modeTestView.classList.remove('hidden');
        modeFinalView.classList.add('hidden');
        showCutLinesCheck.checked = false;
        updateControlLabels();
        renderSlotsList();
        updateLiveA4Preview();
    });

    // Quick Actions for TEST Mode Slots
    function getSlotVisible(slotKey) {
        return slotVisibilityByKey[slotKey] !== false;
    }

    if (btnSelectSlot1) {
        btnSelectSlot1.addEventListener('click', () => {
            const seq = buildSequence();
            seq.forEach((entry, idx) => {
                slotVisibilityByKey[entry.slotKey] = (idx === 0);
            });
            renderSlotsList();
            updateLiveA4Preview();
        });
    }

    if (btnSelectAllSlots) {
        btnSelectAllSlots.addEventListener('click', () => {
            const seq = buildSequence();
            seq.forEach(entry => {
                slotVisibilityByKey[entry.slotKey] = true;
            });
            renderSlotsList();
            updateLiveA4Preview();
        });
    }

    if (btnClearAllSlots) {
        btnClearAllSlots.addEventListener('click', () => {
            const seq = buildSequence();
            seq.forEach(entry => {
                slotVisibilityByKey[entry.slotKey] = false;
            });
            renderSlotsList();
            updateLiveA4Preview();
        });
    }

    // Format Card Radio Toggle Listener
    formatCards.forEach(card => {
        card.addEventListener('click', () => {
            formatCards.forEach(c => c.classList.remove('active'));
            card.classList.add('active');
            const radio = card.querySelector('input');
            if (radio) radio.checked = true;
            updateControlLabels();
        });
    });

    // Sliders Listeners
    rowGapMmSlider.addEventListener('input', () => {
        updateControlLabels();
        updateLiveA4Preview();
    });

    gapSpacesSlider.addEventListener('input', () => {
        updateControlLabels();
        updateLiveA4Preview();
    });

    tabGapMmSlider.addEventListener('input', () => {
        updateControlLabels();
        updateLiveA4Preview();
    });

    marginMmSlider.addEventListener('input', () => {
        updateControlLabels();
        updateLiveA4Preview();
    });

    thresholdSlider.addEventListener('input', () => {
        clearActivePreset();
        updateControlLabels();
        if (loadedItems.length === 0) return;

        clearTimeout(thresholdTimer);
        thresholdTimer = setTimeout(reinspectAllItemsForThreshold, 260);
    });

    boldnessPills.forEach(pill => {
        pill.addEventListener('click', () => {
            clearActivePreset();
            const radio = pill.querySelector('input');
            setTraceBoldPx(radio ? radio.value : '0');
            if (loadedItems.length > 0) {
                reinspectAllItemsForThreshold();
            }
        });
    });

    if (btnResetSettings) {
        btnResetSettings.addEventListener('click', async () => {
            const prevThresh = parseInt(thresholdSlider.value, 10) || 220;
            const prevBold = getTraceBoldPx();
            resetToDefaultSettings();
            if (loadedItems.length > 0) {
                const hadInverted = loadedItems.some(it => it.invert_colors);
                if (hadInverted) {
                    loadedItems.forEach(it => { it.invert_colors = false; });
                }
                if (prevThresh !== 220 || prevBold !== 0) {
                    await reinspectAllItemsForThreshold();
                } else if (hadInverted) {
                    await Promise.all(loadedItems.map(refreshItemPreviewImage));
                    renderItemsList();
                    renderSlotsList();
                    updateLiveA4Preview();
                } else {
                    updateLiveA4Preview();
                }
            }
        });
    }

    presetPills.forEach(btn => {
        btn.addEventListener('click', async () => {
            const preset = btn.dataset.preset;
            presetPills.forEach(p => p.classList.toggle('active', p === btn));

            const prevThresh = parseInt(thresholdSlider.value, 10) || 220;
            const prevBold = getTraceBoldPx();

            let nextInvert = false;
            if (preset === 'uv_film') {
                thresholdSlider.value = 220;
                setTraceBoldPx(0);
                showCutLinesCheck.checked = true;
                cutMarginMmSlider.value = 6;
                setCutLineStyle('full');
                showAlignmentMarksCheck.checked = true;
                showCalibrationCheck.checked = true;
                nextInvert = true;
            } else if (preset === 'etching') {
                thresholdSlider.value = 235;
                setTraceBoldPx(1);
                showCutLinesCheck.checked = true;
                cutMarginMmSlider.value = 6;
                setCutLineStyle('full');
                showAlignmentMarksCheck.checked = true;
                showCalibrationCheck.checked = true;
                nextInvert = false;
            } else {
                // 'toner'
                thresholdSlider.value = 220;
                setTraceBoldPx(0);
                showCutLinesCheck.checked = true;
                cutMarginMmSlider.value = 6;
                setCutLineStyle('full');
                showAlignmentMarksCheck.checked = false;
                showCalibrationCheck.checked = true;
                nextInvert = false;
            }

            updateControlLabels();

            if (loadedItems.length > 0) {
                loadedItems.forEach(it => { it.invert_colors = nextInvert; });
                const newThresh = parseInt(thresholdSlider.value, 10) || 220;
                const newBold = getTraceBoldPx();
                if (newThresh !== prevThresh || newBold !== prevBold) {
                    await reinspectAllItemsForThreshold();
                } else {
                    await Promise.all(loadedItems.map(refreshItemPreviewImage));
                    renderItemsList();
                    renderSlotsList();
                    updateLiveA4Preview();
                }
            }
        });
    });

    layoutModeSelect.addEventListener('change', () => {
        clearActivePreset();
        updateControlLabels();
        renderSlotsList();
        updateLiveA4Preview();
    });

    [autoCenterCheck, verticalCenterCheck, showCutLinesCheck, showAlignmentMarksCheck, showCalibrationCheck, showNameLabelCheck, showSizeLabelCheck].forEach(chk => {
        chk.addEventListener('change', () => {
            clearActivePreset();
            updateControlLabels();
            updateLiveA4Preview();
        });
    });

    cutMarginMmSlider.addEventListener('input', () => {
        clearActivePreset();
        updateControlLabels();
        updateLiveA4Preview();
    });

    cutStylePills.forEach(pill => {
        pill.addEventListener('click', () => {
            clearActivePreset();
            cutStylePills.forEach(p => p.classList.remove('active'));
            pill.classList.add('active');
            const radio = pill.querySelector('input');
            if (radio) radio.checked = true;
            updateLiveA4Preview();
        });
    });

    if (btnAutoMaxPage) {
        btnAutoMaxPage.addEventListener('click', calculateAutoMaxOnePage);
    }

    function parsePairingInfo(filename) {
        const noExt = String(filename || '').replace(/\.pdf$/i, '').trim();
        let layerOrder = 1;
        if (/^(?:REV_)?(?:TS|TOP|TM|F_CU|F\.Cu|FRONT)[_-]|[_-](?:TS|TOP|TM|F_CU|F\.Cu|FRONT)$/i.test(noExt)) {
            layerOrder = 0;
        } else if (/^(?:REV_)?(?:BOT|BOTTOM|BM|B_CU|B\.Cu|BACK)(?:_MASK)?[_-]|[_-](?:BOT|BOTTOM|BM|B_CU|B\.Cu|BACK)$/i.test(noExt)) {
            layerOrder = 2;
        }
        let stem = noExt
            .replace(/^(?:REV_|TS_|TOP_|BOT_|BOTTOM_|TEST_|PROD_|READY_|BM_|TM_|MASK_|F_CU_|B_CU_)+/i, '')
            .replace(/(?:_TS|_TOP|_BOT|_BOTTOM|_BM|_TM|_F_CU|_B_CU)+$/i, '')
            .toLowerCase()
            .replace(/[^a-z0-9]+/g, '');
        if (!stem) stem = noExt.toLowerCase();
        return { stem, layerOrder };
    }

    if (btnAutoPairItems) {
        btnAutoPairItems.addEventListener('click', () => {
            if (loadedItems.length < 2) return;
            const groups = new Map();
            loadedItems.forEach((item, origIdx) => {
                const { stem, layerOrder } = parsePairingInfo(item.filename);
                if (!groups.has(stem)) groups.set(stem, []);
                groups.get(stem).push({ item, layerOrder, origIdx });
            });

            const sorted = [];
            groups.forEach(list => {
                list.sort((a, b) => {
                    if (a.layerOrder !== b.layerOrder) return a.layerOrder - b.layerOrder;
                    if (a.item.page_num !== b.item.page_num) return a.item.page_num - b.item.page_num;
                    return a.origIdx - b.origIdx;
                });
                list.forEach(entry => sorted.push(entry.item));
            });

            loadedItems = sorted;
            syncOutputFilename(false);
            renderItemsList();
            renderSlotsList();
            updateLiveA4Preview();

            if (typeof Swal !== 'undefined') {
                Swal.fire({
                    toast: true,
                    position: 'top-end',
                    icon: 'success',
                    title: 'Desain berhasil dipasangkan (TOP + BOT)',
                    showConfirmButton: false,
                    timer: 1400,
                    background: '#0b0f19',
                    color: '#f8fafc'
                });
            }
        });
    }

    if (btnClearAllItems) {
        btnClearAllItems.addEventListener('click', () => {
            if (loadedItems.length === 0) return;
            if (typeof Swal !== 'undefined') {
                Swal.fire({
                    title: 'Hapus Semua Desain?',
                    text: `Semua (${loadedItems.length}) item PCB akan dihapus dari daftar.`,
                    icon: 'warning',
                    showCancelButton: true,
                    confirmButtonColor: '#f43f5e',
                    cancelButtonColor: '#1e293b',
                    confirmButtonText: 'Ya, Hapus Semua',
                    cancelButtonText: 'Batal',
                    background: '#0b0f19',
                    color: '#f8fafc'
                }).then(result => {
                    if (result.isConfirmed) {
                        loadedItems = [];
                        slotVisibilityByKey = {};
                        isFilenameCustomEdited = false;
                        renderItemsList();
                        renderSlotsList();
                        updateLiveA4Preview();
                    }
                });
            } else {
                loadedItems = [];
                slotVisibilityByKey = {};
                renderItemsList();
                renderSlotsList();
                updateLiveA4Preview();
            }
        });
    }

    // Drag & Drop Handlers for PDF Upload
    ['dragenter', 'dragover'].forEach(name => {
        dropzone.addEventListener(name, (e) => {
            e.preventDefault();
            e.stopPropagation();
            dropzone.style.borderColor = 'var(--accent-cyan-light)';
        });
    });

    ['dragleave', 'drop'].forEach(name => {
        dropzone.addEventListener(name, (e) => {
            e.preventDefault();
            e.stopPropagation();
            dropzone.style.borderColor = 'rgba(6, 182, 212, 0.35)';
        });
    });

    dropzone.addEventListener('drop', (e) => {
        if (e.dataTransfer.files.length > 0) {
            uploadPDFFiles(e.dataTransfer.files);
        }
    });

    pdfFileInput.addEventListener('change', (e) => {
        if (e.target.files.length > 0) {
            uploadPDFFiles(e.target.files);
            pdfFileInput.value = ''; // Allow re-uploading the exact same file
        }
    });

    async function reinspectAllItemsForThreshold() {
        try {
            const res = await fetch('/api/reinspect', {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({
                    threshold: parseInt(thresholdSlider.value, 10) || 220,
                    trace_bold_px: getTraceBoldPx(),
                    items: loadedItems.map(it => ({
                        id: it.id,
                        file_id: it.file_id,
                        page_num: it.page_num,
                        crop_box: it.crop_box || null,
                        snap_to_content: it.snap_to_content !== false
                    }))
                })
            });
            const data = await res.json();
            if (!data.success) return;

            const updates = new Map(data.items.map(u => [u.item_id, u]));
            const refreshTasks = [];

            loadedItems.forEach(item => {
                const u = updates.get(item.id);
                if (!u) return;
                const swapped = (item.rotation === 90 || item.rotation === 270);
                const oldDefaultW = swapped ? item.detected_h : item.detected_w;
                const oldDefaultH = swapped ? item.detected_w : item.detected_h;
                const wasUnmodified = (Math.abs(item.width_mm - oldDefaultW) < 0.05 && Math.abs(item.height_mm - oldDefaultH) < 0.05);

                item.detected_w = u.detected_width_mm;
                item.detected_h = u.detected_height_mm;
                item.base_preview_b64 = u.preview_b64;

                if (wasUnmodified) {
                    item.width_mm = swapped ? u.detected_height_mm : u.detected_width_mm;
                    item.height_mm = swapped ? u.detected_width_mm : u.detected_height_mm;
                }
                refreshTasks.push(refreshItemPreviewImage(item));
            });

            await Promise.all(refreshTasks);
            renderItemsList();
            renderSlotsList();
            updateLiveA4Preview();
        } catch (_err) {
            // Silent fallback if transient network error during slider drag
        }
    }

    // Upload & Inspect API Handler
    async function uploadPDFFiles(files) {
        const formData = new FormData();
        let validCount = 0;

        for (let i = 0; i < files.length; i++) {
            if (files[i].name.toLowerCase().endsWith('.pdf')) {
                formData.append('pdf_files', files[i]);
                validCount++;
            }
        }

        if (validCount === 0) {
            showAlert('Format Tidak Sesuai', 'Silakan pilih file berformat PDF.', 'warning');
            return;
        }

        formData.append('threshold', thresholdSlider.value || '220');
        formData.append('trace_bold_px', String(getTraceBoldPx()));

        try {
            const res = await fetch('/api/inspect', {
                method: 'POST',
                body: formData
            });

            const data = await res.json();
            if (data.success) {
                data.files.forEach(fileData => {
                    fileData.pages.forEach(pageInfo => {
                        loadedItems.push({
                            id: `${fileData.file_id}_p${pageInfo.page}_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`,
                            file_id: fileData.file_id,
                            filename: fileData.filename,
                            page_num: pageInfo.page,
                            detected_w: pageInfo.detected_width_mm,
                            detected_h: pageInfo.detected_height_mm,
                            width_mm: pageInfo.detected_width_mm,
                            height_mm: pageInfo.detected_height_mm,
                            copies: 1,
                            rotation: 0,
                            lockRatio: true,
                            reverse_layout: false,
                            mirror_y: false,
                            invert_colors: false,
                            crop_box: null,
                            snap_to_content: true,
                            custom_name: suggestDefaultPcbName(fileData.filename),
                            base_preview_b64: pageInfo.preview_b64,
                            preview_b64: pageInfo.preview_b64
                        });
                    });
                });

                syncOutputFilename(false);
                renderItemsList();
                renderSlotsList();
                updateLiveA4Preview();
            } else {
                showAlert('Error PDF', data.error || 'Gagal membaca file PDF.', 'error');
            }
        } catch (err) {
            showAlert('Gagal Upload', `Gagal membaca file PDF: ${err.message}`, 'error');
        }
    }

    let draggedItemIndex = null;

    function moveItemOrder(fromIndex, toIndex) {
        if (toIndex < 0 || toIndex >= loadedItems.length || fromIndex === toIndex) return;
        const [moved] = loadedItems.splice(fromIndex, 1);
        loadedItems.splice(toIndex, 0, moved);
        syncOutputFilename(false);
        renderItemsList();
        renderSlotsList();
        updateLiveA4Preview();
    }

    // Render Loaded PCB Items in Sidebar (Mode FINAL)
    function renderItemsList() {
        const hasItems = loadedItems.length > 0;
        btnAutoMaxPage.disabled = !hasItems;
        btnGenerate.disabled = !hasItems;
        if (btnPreviewPdf) btnPreviewPdf.disabled = !hasItems;

        if (!hasItems) {
            itemsCard.classList.add('hidden');
            previewEmpty.classList.remove('hidden');
            a4PagesWrapper.classList.add('hidden');
            statPages.textContent = '0 Halaman';
            statCapacity.textContent = '0 PCB';
            statEfficiency.textContent = 'Area: 0%';
            statOverflow.classList.add('hidden');
            return;
        }

        itemsCard.classList.remove('hidden');
        previewEmpty.classList.add('hidden');
        a4PagesWrapper.classList.remove('hidden');

        itemsContainer.innerHTML = '';

        const page = getPageSizeMm();
        const marginMm = parseFloat(marginMmSlider.value) || 0;
        const printableW = page.width - (2 * marginMm);
        const printableH = page.height - (2 * marginMm);

        loadedItems.forEach((item, index) => {
            const isOverflow = (item.width_mm > printableW + 0.1) || (item.height_mm > printableH + 0.1);
            const hasMirror = Boolean(item.reverse_layout || item.mirror_y);
            const mirrorTagText = (item.reverse_layout && item.mirror_y)
                ? 'MIR X+Y'
                : (item.reverse_layout ? 'MIRROR X' : (item.mirror_y ? 'MIRROR Y' : ''));
            const cardEl = document.createElement('div');
            cardEl.className = `item-card ${hasMirror ? 'item-card-mirrored' : ''}`;
            cardEl.dataset.index = index;
            cardEl.setAttribute('draggable', 'true');
            cardEl.innerHTML = `
                <div class="item-card-top">
                    <div class="item-drag-handle" title="Tarik & lepas untuk mengatur urutan desain">
                        <span class="item-order-badge">#${index + 1}</span>
                        <div class="item-move-btns">
                            <button type="button" class="btn-move-order btn-move-up" data-index="${index}" ${index === 0 ? 'disabled' : ''} title="Naikkan urutan">▲</button>
                            <button type="button" class="btn-move-order btn-move-down" data-index="${index}" ${index === loadedItems.length - 1 ? 'disabled' : ''} title="Turunkan urutan">▼</button>
                        </div>
                    </div>
                    <div class="item-thumb-wrapper">
                        <img src="${item.preview_b64}" class="item-thumb" alt="PCB">
                        ${item.invert_colors ? '<span class="thumb-invert-tag">INV</span>' : ''}
                        ${item.rotation ? `<span class="thumb-rotate-tag">${item.rotation}°</span>` : ''}
                        ${mirrorTagText ? `<span class="thumb-mirror-tag">${mirrorTagText}</span>` : ''}
                    </div>
                    <div class="item-header-meta">
                        <div class="item-title-row">
                            <span class="item-filename" title="${item.filename}">${item.filename}</span>
                            <span class="item-page-pill">Hal. ${item.page_num}</span>
                        </div>
                        <div class="item-quick-meta">
                            <span class="item-detected-chip" title="Ukuran deteksi asli">${item.detected_w} × ${item.detected_h} mm</span>
                            <button type="button" class="btn-delete-item" data-index="${index}" title="Hapus Desain ini">🗑️ Hapus</button>
                        </div>
                    </div>
                </div>

                <div class="item-card-controls">
                    <div class="item-name-row">
                        <label class="name-field">
                            <span>Nama</span>
                            <input type="text" class="input-text-sm input-custom-name" data-index="${index}" value="${(item.custom_name || '').replace(/"/g, '&quot;')}" placeholder="Contoh: PCB Fahmi" maxlength="60">
                        </label>
                        <button type="button" class="btn-apply-all-names" data-index="${index}" title="Terapkan nama ini ke semua item PCB">⇄ Semua</button>
                    </div>

                    <div class="item-dim-row">
                        <label class="dim-field">
                            <span>W</span>
                            <input type="number" class="input-num-sm input-width" data-index="${index}" value="${item.width_mm}" step="0.1" min="1">
                            <span class="unit">mm</span>
                        </label>
                        <label class="dim-field">
                            <span>H</span>
                            <input type="number" class="input-num-sm input-height" data-index="${index}" value="${item.height_mm}" step="0.1" min="1">
                            <span class="unit">mm</span>
                        </label>
                        <button type="button" class="btn-dim-tool btn-lock-ratio ${item.lockRatio ? 'active' : ''}" data-index="${index}" title="Kunci Rasio Aspek">${item.lockRatio ? '🔒' : '🔓'}</button>
                        <button type="button" class="btn-dim-tool btn-reset-dim" data-index="${index}" title="Reset ke ukuran deteksi asli">↺</button>
                    </div>

                    ${isOverflow ? `<div class="item-overflow-warn">⚠️ Ukuran (${item.width_mm}×${item.height_mm} mm) melebihi area cetak (${printableW.toFixed(1)}×${printableH.toFixed(1)} mm)</div>` : ''}

                    <div class="item-actions-bar">
                        <label class="copies-field">
                            <span>Kopi</span>
                            <input type="number" class="input-num-xs input-copies" data-index="${index}" value="${item.copies}" min="1" max="100">
                        </label>
                        <button type="button" class="btn-crop-item ${item.crop_box ? 'is-cropped' : ''}" data-index="${index}" title="Crop / pilih area PCB dari halaman PDF penuh">✂️ Crop</button>
                        <button type="button" class="btn-rotate-item" data-index="${index}" title="Putar 90° searah jarum jam">↻ 90°</button>
                        <button type="button" class="btn-autofill" data-index="${index}" title="Isi maksimal desain/pasangan ini dalam 1 halaman">⚡ Auto-Max</button>
                    </div>

                    <div class="item-toggles-row">
                        <label class="checkbox-pill-toggle" for="chkReverse_${index}" title="Mirror X (Cermin Horizontal Kiri ↔ Kanan)">
                            <input type="checkbox" id="chkReverse_${index}" class="chk-item-reverse" data-index="${index}" ${item.reverse_layout ? 'checked' : ''}>
                            <span>🔄 Mirror X</span>
                        </label>
                        <label class="checkbox-pill-toggle" for="chkMirrorY_${index}" title="Mirror Y (Flip Vertikal Atas ↔ Bawah)">
                            <input type="checkbox" id="chkMirrorY_${index}" class="chk-item-mirror-y" data-index="${index}" ${item.mirror_y ? 'checked' : ''}>
                            <span>⇅ Mirror Y</span>
                        </label>
                        <label class="checkbox-pill-toggle pill-invert" for="chkInvert_${index}" title="Mode Negatif / Invert Warna (UV Film)">
                            <input type="checkbox" id="chkInvert_${index}" class="chk-item-invert" data-index="${index}" ${item.invert_colors ? 'checked' : ''}>
                            <span>🌗 Invert</span>
                        </label>
                    </div>
                </div>
            `;

            // HTML5 Drag & Drop Reordering Event Handlers
            cardEl.addEventListener('dragstart', (e) => {
                if (e.target.closest('input, button, label, select')) {
                    e.preventDefault();
                    return;
                }
                draggedItemIndex = index;
                cardEl.classList.add('is-dragging');
                e.dataTransfer.effectAllowed = 'move';
                e.dataTransfer.setData('text/plain', index.toString());
            });

            cardEl.addEventListener('dragover', (e) => {
                e.preventDefault();
                e.dataTransfer.dropEffect = 'move';
                const rect = cardEl.getBoundingClientRect();
                const midY = rect.top + rect.height / 2;
                cardEl.classList.toggle('drag-over-top', e.clientY < midY);
                cardEl.classList.toggle('drag-over-bottom', e.clientY >= midY);
            });

            cardEl.addEventListener('dragleave', () => {
                cardEl.classList.remove('drag-over-top', 'drag-over-bottom');
            });

            cardEl.addEventListener('drop', (e) => {
                e.preventDefault();
                e.stopPropagation();
                cardEl.classList.remove('drag-over-top', 'drag-over-bottom');

                if (draggedItemIndex === null || draggedItemIndex === undefined || draggedItemIndex === index) return;

                const rect = cardEl.getBoundingClientRect();
                const midY = rect.top + rect.height / 2;
                const dropBefore = e.clientY < midY;

                const itemToMove = loadedItems[draggedItemIndex];
                if (!itemToMove) return;

                loadedItems.splice(draggedItemIndex, 1);

                let targetIndex = index;
                let newIndex = dropBefore ? targetIndex : targetIndex + 1;
                if (draggedItemIndex < targetIndex && dropBefore) {
                    newIndex = targetIndex - 1;
                } else if (draggedItemIndex < targetIndex && !dropBefore) {
                    newIndex = targetIndex;
                }
                newIndex = Math.max(0, Math.min(newIndex, loadedItems.length));

                loadedItems.splice(newIndex, 0, itemToMove);
                draggedItemIndex = null;

                syncOutputFilename(false);
                renderItemsList();
                renderSlotsList();
                updateLiveA4Preview();
            });

            cardEl.addEventListener('dragend', () => {
                draggedItemIndex = null;
                document.querySelectorAll('.item-card').forEach(c => {
                    c.classList.remove('is-dragging', 'drag-over-top', 'drag-over-bottom');
                });
            });

            cardEl.querySelectorAll('input, button, label').forEach(el => {
                el.setAttribute('draggable', 'false');
                el.addEventListener('mousedown', (e) => e.stopPropagation());
            });

            itemsContainer.appendChild(cardEl);
        });

        // Custom Name Input & Apply-All Listeners
        document.querySelectorAll('.input-custom-name').forEach(inp => {
            inp.addEventListener('input', (e) => {
                const idx = parseInt(e.target.dataset.index, 10);
                loadedItems[idx].custom_name = e.target.value;
                updateLiveA4Preview();
            });
        });

        document.querySelectorAll('.btn-apply-all-names').forEach(btn => {
            btn.addEventListener('click', (e) => {
                const idx = parseInt(e.currentTarget.dataset.index, 10);
                const targetName = loadedItems[idx].custom_name || '';
                loadedItems.forEach(it => {
                    it.custom_name = targetName;
                });
                renderItemsList();
                updateLiveA4Preview();
            });
        });

        // Crop Region Modal Trigger
        document.querySelectorAll('.btn-crop-item').forEach(btn => {
            btn.addEventListener('click', (e) => {
                const idx = parseInt(e.currentTarget.dataset.index, 10);
                openCropModal(idx);
            });
        });

        // Order Up/Down Listeners
        document.querySelectorAll('.btn-move-up').forEach(btn => {
            btn.addEventListener('click', (e) => {
                const idx = parseInt(e.currentTarget.dataset.index, 10);
                moveItemOrder(idx, idx - 1);
            });
        });

        document.querySelectorAll('.btn-move-down').forEach(btn => {
            btn.addEventListener('click', (e) => {
                const idx = parseInt(e.currentTarget.dataset.index, 10);
                moveItemOrder(idx, idx + 1);
            });
        });

        // Input Dimension Listeners with Lock Aspect Ratio
        document.querySelectorAll('.input-width').forEach(inp => {
            inp.addEventListener('change', (e) => {
                const idx = parseInt(e.target.dataset.index, 10);
                const item = loadedItems[idx];
                const newW = Math.max(1, parseFloat(e.target.value) || item.width_mm);
                if (item.lockRatio && item.width_mm > 0) {
                    const ratio = item.height_mm / item.width_mm;
                    item.height_mm = Math.max(1, Math.round(newW * ratio * 100) / 100);
                }
                item.width_mm = Math.round(newW * 100) / 100;
                renderItemsList();
                renderSlotsList();
                updateLiveA4Preview();
            });
        });

        document.querySelectorAll('.input-height').forEach(inp => {
            inp.addEventListener('change', (e) => {
                const idx = parseInt(e.target.dataset.index, 10);
                const item = loadedItems[idx];
                const newH = Math.max(1, parseFloat(e.target.value) || item.height_mm);
                if (item.lockRatio && item.height_mm > 0) {
                    const ratio = item.width_mm / item.height_mm;
                    item.width_mm = Math.max(1, Math.round(newH * ratio * 100) / 100);
                }
                item.height_mm = Math.round(newH * 100) / 100;
                renderItemsList();
                renderSlotsList();
                updateLiveA4Preview();
            });
        });

        document.querySelectorAll('.btn-lock-ratio').forEach(btn => {
            btn.addEventListener('click', (e) => {
                const idx = parseInt(e.currentTarget.dataset.index, 10);
                loadedItems[idx].lockRatio = !loadedItems[idx].lockRatio;
                renderItemsList();
            });
        });

        document.querySelectorAll('.btn-reset-dim').forEach(btn => {
            btn.addEventListener('click', (e) => {
                const idx = parseInt(e.currentTarget.dataset.index, 10);
                const item = loadedItems[idx];
                const swapped = (item.rotation === 90 || item.rotation === 270);
                item.width_mm = swapped ? item.detected_h : item.detected_w;
                item.height_mm = swapped ? item.detected_w : item.detected_h;
                renderItemsList();
                renderSlotsList();
                updateLiveA4Preview();
            });
        });

        // Rotate 90 deg CW Listener
        document.querySelectorAll('.btn-rotate-item').forEach(btn => {
            btn.addEventListener('click', async (e) => {
                const idx = parseInt(e.currentTarget.dataset.index, 10);
                const item = loadedItems[idx];
                item.rotation = ((item.rotation || 0) + 90) % 360;
                const oldW = item.width_mm;
                item.width_mm = item.height_mm;
                item.height_mm = oldW;
                await refreshItemPreviewImage(item);
                renderItemsList();
                renderSlotsList();
                updateLiveA4Preview();
            });
        });

        // Copy Count Listener
        document.querySelectorAll('.input-copies').forEach(inp => {
            inp.addEventListener('change', (e) => {
                const idx = parseInt(e.target.dataset.index, 10);
                loadedItems[idx].copies = Math.max(1, Math.min(100, parseInt(e.target.value, 10) || 1));
                renderSlotsList();
                updateLiveA4Preview();
            });
        });

        // Per-Item Auto-Max Listener
        document.querySelectorAll('.btn-autofill').forEach(btn => {
            btn.addEventListener('click', (e) => {
                const idx = parseInt(e.currentTarget.dataset.index, 10);
                calculateAutoFill(idx);
            });
        });

        // Reverse Layout (Mirror X) Checkbox Listener
        document.querySelectorAll('.chk-item-reverse').forEach(chk => {
            chk.addEventListener('change', async (e) => {
                const idx = parseInt(e.target.dataset.index, 10);
                const item = loadedItems[idx];
                item.reverse_layout = e.target.checked;
                await refreshItemPreviewImage(item);
                renderItemsList();
                renderSlotsList();
                updateLiveA4Preview();
            });
        });

        // Mirror Y (Vertical Flip) Checkbox Listener
        document.querySelectorAll('.chk-item-mirror-y').forEach(chk => {
            chk.addEventListener('change', async (e) => {
                const idx = parseInt(e.target.dataset.index, 10);
                const item = loadedItems[idx];
                item.mirror_y = e.target.checked;
                await refreshItemPreviewImage(item);
                renderItemsList();
                renderSlotsList();
                updateLiveA4Preview();
            });
        });

        // Invert Colors (Negative Film) Checkbox Listener
        document.querySelectorAll('.chk-item-invert').forEach(chk => {
            chk.addEventListener('change', async (e) => {
                const idx = parseInt(e.target.dataset.index, 10);
                const item = loadedItems[idx];
                item.invert_colors = e.target.checked;
                await refreshItemPreviewImage(item);
                renderItemsList();
                renderSlotsList();
                updateLiveA4Preview();
            });
        });

        // Delete Item Button Listener
        document.querySelectorAll('.btn-delete-item').forEach(btn => {
            btn.addEventListener('click', (e) => {
                const idx = parseInt(e.currentTarget.dataset.index, 10);
                const itemToDelete = loadedItems[idx];

                if (typeof Swal !== 'undefined') {
                    Swal.fire({
                        title: 'Hapus Desain PCB?',
                        html: `Apakah Anda yakin ingin menghapus <strong>"${itemToDelete.filename}"</strong> (Hal. ${itemToDelete.page_num})?`,
                        icon: 'warning',
                        showCancelButton: true,
                        confirmButtonColor: '#f43f5e',
                        cancelButtonColor: '#1e293b',
                        confirmButtonText: 'Ya, Hapus!',
                        cancelButtonText: 'Batal',
                        background: '#0b0f19',
                        color: '#f8fafc'
                    }).then((result) => {
                        if (result.isConfirmed) {
                            loadedItems.splice(idx, 1);
                            syncOutputFilename(false);
                            renderItemsList();
                            renderSlotsList();
                            updateLiveA4Preview();
                        }
                    });
                } else if (confirm(`Hapus "${itemToDelete.filename}"?`)) {
                    loadedItems.splice(idx, 1);
                    syncOutputFilename(false);
                    renderItemsList();
                    renderSlotsList();
                    updateLiveA4Preview();
                }
            });
        });
    }

    // Build Current Layout Sequence with stable slotKey per (item.id, copyIndex)
    function buildSequence() {
        const mode = layoutModeSelect.value;
        const seq = [];

        if (mode === 'pair_top_bot') {
            const pairsList = [];
            let idx = 0;
            while (idx < loadedItems.length) {
                const itemA = loadedItems[idx];
                if (idx + 1 < loadedItems.length) {
                    pairsList.push([itemA, loadedItems[idx + 1]]);
                    idx += 2;
                } else {
                    pairsList.push([itemA, null]);
                    idx += 1;
                }
            }

            pairsList.forEach(([itemA, itemB]) => {
                const copiesA = itemA.copies || 1;
                const copiesB = itemB ? (itemB.copies || 1) : 0;
                const maxC = Math.max(copiesA, copiesB);

                for (let c = 0; c < maxC; c++) {
                    if (c < copiesA) {
                        seq.push({
                            item: itemA,
                            slotKey: `${itemA.id}::${c}`,
                            is_pair_start: (itemB !== null),
                            is_pair_end: false,
                            label: `${itemA.filename} (Hal. ${itemA.page_num})${itemA.rotation ? ` [${itemA.rotation}°]` : ''}${itemA.reverse_layout ? ' [MIRROR]' : ''}`
                        });
                    }
                    if (itemB && c < copiesB) {
                        seq.push({
                            item: itemB,
                            slotKey: `${itemB.id}::${c}`,
                            is_pair_start: false,
                            is_pair_end: true,
                            label: `${itemB.filename} (Hal. ${itemB.page_num})${itemB.rotation ? ` [${itemB.rotation}°]` : ''}${itemB.reverse_layout ? ' [MIRROR]' : ''}`
                        });
                    }
                }
            });
        } else {
            loadedItems.forEach(item => {
                for (let c = 0; c < item.copies; c++) {
                    seq.push({
                        item,
                        slotKey: `${item.id}::${c}`,
                        is_pair_start: false,
                        is_pair_end: false,
                        label: `${item.filename} (Hal. ${item.page_num})${item.rotation ? ` [${item.rotation}°]` : ''}${item.reverse_layout ? ' [MIRROR]' : ''}`
                    });
                }
            });
        }

        return seq;
    }

    // Render TEST Mode Slots Checkboxes List
    function renderSlotsList() {
        if (loadedItems.length === 0) return;

        const seq = buildSequence();
        slotsContainer.innerHTML = '';

        seq.forEach((entry, idx) => {
            const isChecked = getSlotVisible(entry.slotKey);
            const slotCard = document.createElement('div');
            slotCard.className = `slot-card ${isChecked ? 'slot-active' : ''}`;
            slotCard.innerHTML = `
                <div class="slot-info">
                    <div class="slot-title">Slot #${idx + 1}: ${entry.label}</div>
                    <div class="slot-sub">${entry.item.width_mm} × ${entry.item.height_mm} mm</div>
                </div>
                <label class="checkbox-label" style="margin: 0;">
                    <input type="checkbox" class="chk-slot-vis" data-slot-key="${entry.slotKey}" ${isChecked ? 'checked' : ''}>
                    <span>👁️ Cetak</span>
                </label>
            `;
            slotsContainer.appendChild(slotCard);
        });

        document.querySelectorAll('.chk-slot-vis').forEach(chk => {
            chk.addEventListener('change', (e) => {
                const key = e.target.dataset.slotKey;
                slotVisibilityByKey[key] = e.target.checked;
                renderSlotsList();
                updateLiveA4Preview();
            });
        });
    }

    // Global Auto-Max Fill 1 Page Calculation
    function calculateAutoMaxOnePage() {
        if (loadedItems.length === 0) return;

        const page = getPageSizeMm();
        const marginMm = parseFloat(marginMmSlider.value);
        const safeMargin = Number.isFinite(marginMm) ? marginMm : 12.7;
        const printableW = page.width - (2 * safeMargin);
        const printableH = page.height - (2 * safeMargin);
        const rowGap = parseFloat(rowGapMmSlider.value) || 0;
        const mode = layoutModeSelect.value;
        const gapSpaces = parseInt(gapSpacesSlider.value, 10) || 7;
        const pairGapMm = (gapSpaces / 7.0) * 5.0;
        const tabGapMm = parseFloat(tabGapMmSlider.value);
        const unitGapMm = Number.isFinite(tabGapMm) ? tabGapMm : 15.0;

        if (mode === 'pair_top_bot' && loadedItems.length >= 2) {
            let maxW = 0;
            let maxH = 0;
            loadedItems.forEach(it => {
                if (it.width_mm > maxW) maxW = it.width_mm;
                if (it.height_mm > maxH) maxH = it.height_mm;
            });
            const pairW = (maxW * 2) + pairGapMm;
            const cols = Math.max(1, Math.floor((printableW + unitGapMm) / (pairW + unitGapMm)));
            const rows = Math.max(1, Math.floor((printableH + rowGap) / (maxH + rowGap)));
            const numPairs = Math.max(1, Math.ceil(loadedItems.length / 2));
            const maxPairsEach = Math.max(1, Math.floor((cols * rows) / numPairs));

            loadedItems.forEach(it => {
                it.copies = maxPairsEach;
            });
        } else {
            let maxW = 0;
            let maxH = 0;
            loadedItems.forEach(it => {
                if (it.width_mm > maxW) maxW = it.width_mm;
                if (it.height_mm > maxH) maxH = it.height_mm;
            });
            const cols = Math.max(1, Math.floor((printableW + unitGapMm) / (maxW + unitGapMm)));
            const rows = Math.max(1, Math.floor((printableH + rowGap) / (maxH + rowGap)));
            const eachCopies = Math.max(1, Math.floor((cols * rows) / loadedItems.length));

            loadedItems.forEach(item => {
                item.copies = eachCopies;
            });
        }

        renderItemsList();
        renderSlotsList();
        updateLiveA4Preview();
    }

    // Per-Item (or Per-Pair) Auto-Max Calculation without overwriting unrelated items
    function calculateAutoFill(idx) {
        const item = loadedItems[idx];
        if (!item) return;

        const page = getPageSizeMm();
        const marginMm = parseFloat(marginMmSlider.value);
        const safeMargin = Number.isFinite(marginMm) ? marginMm : 12.7;
        const printableW = page.width - (2 * safeMargin);
        const printableH = page.height - (2 * safeMargin);
        const rowGap = parseFloat(rowGapMmSlider.value) || 0;
        const mode = layoutModeSelect.value;
        const gapSpaces = parseInt(gapSpacesSlider.value, 10) || 7;
        const pairGapMm = (gapSpaces / 7.0) * 5.0;
        const tabGapMm = parseFloat(tabGapMmSlider.value);
        const unitGapMm = Number.isFinite(tabGapMm) ? tabGapMm : 15.0;

        if (mode === 'pair_top_bot') {
            const pairStartIdx = idx % 2 === 0 ? idx : idx - 1;
            const itemA = loadedItems[pairStartIdx];
            const itemB = loadedItems[pairStartIdx + 1] || null;
            if (itemB) {
                const pairW = itemA.width_mm + itemB.width_mm + pairGapMm;
                const pairH = Math.max(itemA.height_mm, itemB.height_mm);
                const cols = Math.max(1, Math.floor((printableW + unitGapMm) / (pairW + unitGapMm)));
                const rows = Math.max(1, Math.floor((printableH + rowGap) / (pairH + rowGap)));
                const maxPairs = Math.max(1, cols * rows);
                itemA.copies = maxPairs;
                itemB.copies = maxPairs;
            } else {
                const cols = Math.max(1, Math.floor((printableW + unitGapMm) / (itemA.width_mm + unitGapMm)));
                const rows = Math.max(1, Math.floor((printableH + rowGap) / (itemA.height_mm + rowGap)));
                itemA.copies = Math.max(1, cols * rows);
            }
        } else {
            const cols = Math.max(1, Math.floor((printableW + unitGapMm) / (item.width_mm + unitGapMm)));
            const rows = Math.max(1, Math.floor((printableH + rowGap) / (item.height_mm + rowGap)));
            item.copies = Math.max(1, cols * rows);
        }

        renderItemsList();
        renderSlotsList();
        updateLiveA4Preview();
    }

    // Group sequence into rows and paginate identically to PCBProcessor
    function computeLayoutPages() {
        const page = getPageSizeMm();
        const rawMargin = parseFloat(marginMmSlider.value);
        const marginMm = Number.isFinite(rawMargin) ? rawMargin : 12.7;
        const printableW_mm = page.width - (2 * marginMm);
        const printableH_mm = page.height - (2 * marginMm);
        const rawRowGap = parseFloat(rowGapMmSlider.value);
        const rowGapMm = Number.isFinite(rawRowGap) ? rawRowGap : 12.0;
        const mode = layoutModeSelect.value;
        const gapSpaces = parseInt(gapSpacesSlider.value, 10) || 7;
        const pairGapMm = (gapSpaces / 7.0) * 5.0;
        const rawTabGap = parseFloat(tabGapMmSlider.value);
        const tabGapMm = Number.isFinite(rawTabGap) ? rawTabGap : 15.0;

        const sequence = buildSequence();
        const rows = [];
        let currentRow = [];
        let currentW = 0;

        sequence.forEach((entry, idx) => {
            const w_mm = entry.item.width_mm;
            let gap_before = 0;
            if (currentW > 0) {
                gap_before = (mode === 'pair_top_bot' && !entry.is_pair_start) ? pairGapMm : tabGapMm;
            }

            if (currentRow.length > 0 && (currentW + gap_before + w_mm > printableW_mm + 0.1)) {
                rows.push(currentRow);
                currentRow = [];
                currentW = 0;
                gap_before = 0;
            }

            entry.gap_before = gap_before;
            entry.slot_index = idx;
            entry.visible = (activeMode === 'test') ? getSlotVisible(entry.slotKey) : true;
            currentRow.push(entry);
            currentW += (gap_before + w_mm);
        });

        if (currentRow.length > 0) {
            rows.push(currentRow);
        }

        // Paginate rows vertically
        const rawCutMargin = parseFloat(cutMarginMmSlider.value);
        const cutMarginMm = Number.isFinite(rawCutMargin) ? rawCutMargin : 6.0;
        const topLabelPadMm = Math.max(
            showNameLabelCheck.checked ? 4.5 : 0.0,
            showCutLinesCheck.checked ? (cutMarginMm + 0.5) : 0.0,
            showAlignmentMarksCheck.checked ? 3.5 : 0.0
        );
        const bottomLabelPadMm = Math.max(
            showSizeLabelCheck.checked ? 4.0 : 0.0,
            showCutLinesCheck.checked ? (cutMarginMm + 0.5) : 0.0,
            showAlignmentMarksCheck.checked ? 3.5 : 0.0
        );
        const pages = [];
        let currentPage = [];
        let currY_mm = page.height - marginMm - topLabelPadMm;

        rows.forEach(row => {
            const rowH_mm = Math.max(...row.map(e => e.item.height_mm));
            if (currentPage.length > 0 && (currY_mm - rowH_mm - bottomLabelPadMm < marginMm - 0.1)) {
                pages.push(currentPage);
                currentPage = [];
                currY_mm = page.height - marginMm - topLabelPadMm;
            }
            currentPage.push({ row, rowH_mm });
            currY_mm -= (rowH_mm + rowGapMm);
        });

        if (currentPage.length > 0) {
            pages.push(currentPage);
        }

        return {
            page,
            marginMm,
            printableW_mm,
            printableH_mm,
            rowGapMm,
            topLabelPadMm,
            bottomLabelPadMm,
            mode,
            rows,
            pages
        };
    }

    // Update Multi-Page Live A4 Sheet Canvas Preview
    function updateLiveA4Preview() {
        a4PagesWrapper.innerHTML = '';
        if (loadedItems.length === 0) return;

        const {
            page,
            marginMm,
            printableW_mm,
            printableH_mm,
            rowGapMm,
            topLabelPadMm,
            bottomLabelPadMm,
            mode,
            rows,
            pages
        } = computeLayoutPages();

        const baseSheetWidthPx = 560;
        const zoomPercent = parseInt(zoomPaperSlider.value, 10) || 100;
        const currentSheetWidthPx = baseSheetWidthPx * (zoomPercent / 100.0);
        const currentSheetHeightPx = currentSheetWidthPx * (page.height / page.width);
        const marginPx = (marginMm / page.width) * currentSheetWidthPx;
        const printableWidthPx = currentSheetWidthPx - (2 * marginPx);
        const scalePxPerMm = printableWidthPx / Math.max(1, printableW_mm);
        const rowGapPx = rowGapMm * scalePxPerMm;

        const showCutLines = showCutLinesCheck.checked;
        const rawCutMargin = parseFloat(cutMarginMmSlider.value);
        const cutMarginMm = Number.isFinite(rawCutMargin) ? rawCutMargin : 6.0;
        const cutLineStyle = getCutLineStyle();
        const showAlignmentMarks = showAlignmentMarksCheck.checked;
        const showCalibration = showCalibrationCheck.checked;
        const showNameLabel = showNameLabelCheck.checked;
        const showSizeLabel = showSizeLabelCheck.checked;
        const autoCenter = autoCenterCheck.checked;
        const verticalCenter = verticalCenterCheck.checked;

        let totalPlaced = 0;
        let totalActivePrinted = 0;
        let totalPrintedAreaMm2 = 0;
        let hasOverflow = false;

        pages.forEach((pageRows, pageIdx) => {
            const blockEl = document.createElement('div');
            blockEl.className = 'a4-page-block';

            if (pages.length > 1) {
                const pageLabel = document.createElement('div');
                pageLabel.className = 'a4-page-label';
                pageLabel.textContent = `Halaman ${pageIdx + 1} dari ${pages.length}`;
                blockEl.appendChild(pageLabel);
            }

            const sheetEl = document.createElement('div');
            sheetEl.className = 'a4-paper-sheet';
            sheetEl.style.width = `${currentSheetWidthPx}px`;
            sheetEl.style.height = `${currentSheetHeightPx}px`;
            sheetEl.style.padding = `${marginPx}px`;

            const marginBox = document.createElement('div');
            marginBox.className = 'a4-margin-box';

            const gridContainer = document.createElement('div');
            gridContainer.className = 'a4-grid-container';
            gridContainer.style.rowGap = '0px';
            gridContainer.style.paddingTop = `${topLabelPadMm * scalePxPerMm}px`;
            gridContainer.style.paddingBottom = `${bottomLabelPadMm * scalePxPerMm}px`;
            gridContainer.style.justifyContent = verticalCenter ? 'center' : 'flex-start';

            pageRows.forEach(({ row }, rowIdx) => {
                const rowEl = document.createElement('div');
                rowEl.className = 'a4-grid-row';
                rowEl.style.justifyContent = autoCenter ? 'center' : 'flex-start';

                row.forEach((entry, entryIdx) => {
                    const item = entry.item;
                    const isStart = entry.is_pair_start;
                    const gapBeforeMm = entry.gap_before;
                    const isVisible = entry.visible;

                    if (item.width_mm > printableW_mm + 0.1 || item.height_mm > printableH_mm + 0.1) {
                        hasOverflow = true;
                    }

                    if (entryIdx > 0) {
                        const spacer = document.createElement('div');
                        spacer.style.width = `${gapBeforeMm * scalePxPerMm}px`;
                        spacer.style.flexShrink = '0';
                        rowEl.appendChild(spacer);
                    }

                    const slotEl = document.createElement('div');
                    slotEl.className = 'a4-pcb-slot';
                    const wPx = item.width_mm * scalePxPerMm;
                    const hPx = item.height_mm * scalePxPerMm;
                    slotEl.style.width = `${wPx}px`;
                    slotEl.style.height = `${hPx}px`;

                    const itemEl = document.createElement('div');

                    if (isVisible) {
                        itemEl.className = 'a4-pcb-item';
                        const imgEl = document.createElement('img');
                        imgEl.src = item.preview_b64;
                        itemEl.appendChild(imgEl);
                        if (item.reverse_layout || item.mirror_y) {
                            const mirrorBadge = document.createElement('span');
                            mirrorBadge.className = 'pcb-preview-mirror-badge';
                            mirrorBadge.textContent = (item.reverse_layout && item.mirror_y)
                                ? 'MIR X+Y'
                                : (item.reverse_layout ? 'MIRROR X' : 'MIRROR Y');
                            itemEl.appendChild(mirrorBadge);
                        }
                        totalActivePrinted++;
                        totalPrintedAreaMm2 += (item.width_mm * item.height_mm);
                    } else {
                        itemEl.className = 'a4-pcb-item slot-hidden';
                        itemEl.innerHTML = `<span>Slot #${entry.slot_index + 1}<br>(Kosong)</span>`;
                    }

                    if (activeMode === 'test') {
                        itemEl.classList.add('slot-interactive');
                        itemEl.title = `Klik untuk toggle Slot #${entry.slot_index + 1}: ${entry.label} (${item.width_mm}×${item.height_mm} mm)`;
                        itemEl.addEventListener('click', () => {
                            slotVisibilityByKey[entry.slotKey] = !getSlotVisible(entry.slotKey);
                            renderSlotsList();
                            updateLiveA4Preview();
                        });
                    } else {
                        itemEl.title = `Slot #${entry.slot_index + 1}: ${entry.label} (${item.width_mm}×${item.height_mm} mm)`;
                    }

                    slotEl.appendChild(itemEl);

                    if (isVisible && showNameLabel && (item.custom_name || '').trim()) {
                        const nameLbl = document.createElement('div');
                        nameLbl.className = 'pcb-name-label';
                        nameLbl.style.fontSize = `${Math.max(7, Math.round(2.5 * scalePxPerMm))}px`;
                        nameLbl.textContent = item.custom_name.trim();
                        slotEl.appendChild(nameLbl);
                    }

                    if (isVisible && showSizeLabel) {
                        const sizeLbl = document.createElement('div');
                        sizeLbl.className = 'pcb-size-label';
                        sizeLbl.style.fontSize = `${Math.max(7, Math.round(2.5 * scalePxPerMm))}px`;
                        sizeLbl.textContent = `Uk: ${formatDimMm(item.width_mm)}mm x ${formatDimMm(item.height_mm)}mm`;
                        slotEl.appendChild(sizeLbl);
                    }

                    rowEl.appendChild(slotEl);
                    totalPlaced++;
                });

                gridContainer.appendChild(rowEl);

                if (rowIdx < pageRows.length - 1) {
                    rowEl.style.marginBottom = `${rowGapPx}px`;
                }
            });

            marginBox.appendChild(gridContainer);
            sheetEl.appendChild(marginBox);

            // Cut Guidelines & Alignment Registration Marks SVG Overlay
            if ((showCutLines || showAlignmentMarks) && pageRows.length > 0) {
                const totalPageH_mm = topLabelPadMm
                    + pageRows.reduce((acc, r) => acc + r.rowH_mm, 0)
                    + Math.max(0, pageRows.length - 1) * rowGapMm
                    + bottomLabelPadMm;
                const topOffset_mm = (verticalCenter && totalPageH_mm < printableH_mm)
                    ? (printableH_mm - totalPageH_mm) / 2.0
                    : 0.0;

                let svgY_mm = marginMm + topOffset_mm + topLabelPadMm;
                let pageMinX = null;
                let pageMaxX = null;
                const pageTopY = svgY_mm;
                let pageBotY = svgY_mm;
                const vertCuts = [];
                const horizCuts = [];
                const overlayParts = [];

                pageRows.forEach(({ row, rowH_mm }, rIdx) => {
                    const totalRowW_mm = row.reduce((acc, e) => acc + e.gap_before + e.item.width_mm, 0);
                    let rx = (autoCenter && totalRowW_mm < page.width)
                        ? (page.width - totalRowW_mm) / 2.0
                        : marginMm;
                    pageMinX = pageMinX === null ? rx : Math.min(pageMinX, rx);
                    pageMaxX = pageMaxX === null ? (rx + totalRowW_mm) : Math.max(pageMaxX, rx + totalRowW_mm);

                    const rTop = svgY_mm;
                    const rBot = svgY_mm + rowH_mm;
                    pageBotY = rBot;

                    row.forEach((entry, eIdx) => {
                        if (eIdx > 0 && (mode !== 'pair_top_bot' || entry.is_pair_start)) {
                            vertCuts.push({ x: rx + (entry.gap_before / 2.0), top: rTop, bot: rBot });
                        }
                        rx += entry.gap_before;
                        const iw = entry.item.width_mm;
                        const ih = entry.item.height_mm;
                        const iy = rTop + ((rowH_mm - ih) / 2.0);

                        if (showAlignmentMarks && entry.visible) {
                            const mxOff = 1.8;
                            const myOff = 1.8;
                            [rx - mxOff, rx + iw + mxOff].forEach(cx => {
                                [iy - myOff, iy + ih + myOff].forEach(cy => {
                                    overlayParts.push(
                                        `<circle cx="${cx}" cy="${cy}" r="0.85" fill="none" stroke="#0f172a" stroke-width="0.16"/>` +
                                        `<line x1="${cx - 1.45}" y1="${cy}" x2="${cx + 1.45}" y2="${cy}" stroke="#0f172a" stroke-width="0.14"/>` +
                                        `<line x1="${cx}" y1="${cy - 1.45}" x2="${cx}" y2="${cy + 1.45}" stroke="#0f172a" stroke-width="0.14"/>`
                                    );
                                });
                            });
                        }

                        rx += iw;
                    });

                    if (rIdx < pageRows.length - 1) {
                        horizCuts.push(rBot + (rowGapMm / 2.0));
                    }
                    svgY_mm += rowH_mm + rowGapMm;
                });

                if (showCutLines && pageMinX !== null && pageMaxX !== null) {
                    const pad = cutMarginMm;
                    const lx = pageMinX - pad;
                    const rx = pageMaxX + pad;
                    const ty = pageTopY - pad;
                    const by = pageBotY + pad;

                    if (cutLineStyle === 'corners') {
                        const tick = 3.5;
                        const xCoords = [...new Set([lx, rx, ...vertCuts.map(v => v.x)].map(v => Math.round(v * 1000) / 1000))];
                        const yCoords = [...new Set([ty, by, ...horizCuts].map(v => Math.round(v * 1000) / 1000))];
                        xCoords.forEach(cx => {
                            yCoords.forEach(cy => {
                                overlayParts.push(
                                    `<line x1="${cx - tick}" y1="${cy}" x2="${cx + tick}" y2="${cy}" stroke="#0f172a" stroke-width="0.14"/>`,
                                    `<line x1="${cx}" y1="${cy - tick}" x2="${cx}" y2="${cy + tick}" stroke="#0f172a" stroke-width="0.14"/>`
                                );
                            });
                        });
                    } else {
                        overlayParts.push(
                            `<line x1="${lx}" y1="0" x2="${lx}" y2="${page.height}" stroke="#0f172a" stroke-width="0.12" stroke-dasharray="1.2 0.9"/>`,
                            `<line x1="${rx}" y1="0" x2="${rx}" y2="${page.height}" stroke="#0f172a" stroke-width="0.12" stroke-dasharray="1.2 0.9"/>`,
                            `<line x1="0" y1="${ty}" x2="${page.width}" y2="${ty}" stroke="#0f172a" stroke-width="0.12" stroke-dasharray="1.2 0.9"/>`,
                            `<line x1="0" y1="${by}" x2="${page.width}" y2="${by}" stroke="#0f172a" stroke-width="0.12" stroke-dasharray="1.2 0.9"/>`
                        );
                        horizCuts.forEach(cy => {
                            overlayParts.push(`<line x1="0" y1="${cy}" x2="${page.width}" y2="${cy}" stroke="#0f172a" stroke-width="0.12" stroke-dasharray="1.2 0.9"/>`);
                        });
                        vertCuts.forEach(({ x, top, bot }) => {
                            const y0 = Math.abs(top - pageTopY) < 0.05 ? 0 : (top - rowGapMm / 2.0);
                            const y1 = Math.abs(bot - pageBotY) < 0.05 ? page.height : (bot + rowGapMm / 2.0);
                            overlayParts.push(`<line x1="${x}" y1="${y0}" x2="${x}" y2="${y1}" stroke="#0f172a" stroke-width="0.12" stroke-dasharray="1.2 0.9"/>`);
                        });
                    }
                }

                if (overlayParts.length > 0) {
                    const cutSvg = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
                    cutSvg.setAttribute('class', 'a4-cut-overlay');
                    cutSvg.setAttribute('viewBox', `0 0 ${page.width} ${page.height}`);
                    cutSvg.innerHTML = overlayParts.join('');
                    sheetEl.appendChild(cutSvg);
                }
            }

            // Calibration 50x50 mm physical ruler SVG on Page 1
            if (showCalibration && pageIdx === 0) {
                const originMm = Math.max(4.5, Math.min(marginMm * 0.45, 7.0));
                const ox = 2.0;
                const oy = 53.0;
                let svgParts = [
                    `<line x1="${ox}" y1="${oy}" x2="${ox + 50}" y2="${oy}" stroke="#0f172a" stroke-width="0.35"/>`,
                    `<line x1="${ox}" y1="${oy}" x2="${ox}" y2="${oy - 50}" stroke="#0f172a" stroke-width="0.35"/>`
                ];

                for (let mm = 0; mm <= 50; mm++) {
                    const isCm = mm % 10 === 0;
                    const isHalf = mm % 5 === 0;
                    const len = isCm ? 3.6 : (isHalf ? 2.4 : 1.3);
                    const sw = isCm ? 0.32 : (isHalf ? 0.24 : 0.16);

                    // Horizontal tick (upward)
                    const tx = ox + mm;
                    svgParts.push(`<line x1="${tx}" y1="${oy}" x2="${tx}" y2="${oy - len}" stroke="#0f172a" stroke-width="${sw}"/>`);
                    if (mm > 0 && isCm) {
                        svgParts.push(`<text x="${tx}" y="${oy - 4.3}" text-anchor="middle" font-size="2.1" font-weight="700" font-family="Inter, sans-serif" fill="#0f172a">${mm / 10}cm</text>`);
                    }

                    // Vertical tick (rightward)
                    const ty = oy - mm;
                    svgParts.push(`<line x1="${ox}" y1="${ty}" x2="${ox + len}" y2="${ty}" stroke="#0f172a" stroke-width="${sw}"/>`);
                    if (mm > 0 && isCm) {
                        svgParts.push(`<text x="${ox + 4.1}" y="${ty + 0.7}" text-anchor="start" font-size="2.1" font-weight="700" font-family="Inter, sans-serif" fill="#0f172a">${mm / 10}cm</text>`);
                    }
                }
                svgParts.push(`<text x="${ox}" y="${oy + 2.4}" text-anchor="start" font-size="1.9" font-weight="700" font-family="Inter, sans-serif" fill="#0f172a">CAL 1:1 (0-5cm)</text>`);

                const calEl = document.createElement('div');
                calEl.className = 'a4-cal-ruler';
                calEl.style.left = `${(originMm - ox) * scalePxPerMm}px`;
                calEl.style.bottom = `${(originMm - (56.0 - oy)) * scalePxPerMm}px`;
                calEl.style.width = `${58.0 * scalePxPerMm}px`;
                calEl.style.height = `${56.0 * scalePxPerMm}px`;
                calEl.innerHTML = `<svg viewBox="0 0 58 56" xmlns="http://www.w3.org/2000/svg">${svgParts.join('')}</svg>`;
                sheetEl.appendChild(calEl);
            }

            const watermark = document.createElement('div');
            watermark.className = 'a4-watermark';
            watermark.textContent = `A4 ${getPaperOrientation().toUpperCase()} (${page.width} × ${page.height} mm) • SKALA 1:1`;
            sheetEl.appendChild(watermark);

            blockEl.appendChild(sheetEl);
            a4PagesWrapper.appendChild(blockEl);
        });

        const totalPrintableArea = Math.max(1, pages.length * printableW_mm * printableH_mm);
        const efficiencyPct = Math.min(100, Math.round((totalPrintedAreaMm2 / totalPrintableArea) * 100));

        statPages.textContent = `${pages.length} Halaman`;
        statEfficiency.textContent = `Area: ${efficiencyPct}%`;
        statOverflow.classList.toggle('hidden', !hasOverflow);

        if (activeMode === 'test') {
            statCapacity.textContent = `TEST: ${totalActivePrinted}/${totalPlaced} Slot`;
        } else {
            statCapacity.textContent = `${totalPlaced} PCB (${rows.length} Baris)`;
        }
    }

    // Shared Generate Helper for Preview Tab & Download
    async function requestGeneratedDocument(previewInline = false) {
        if (loadedItems.length === 0) return;

        btnGenerate.disabled = true;
        if (btnPreviewPdf) btnPreviewPdf.disabled = true;
        if (previewInline && btnPreviewPdfLabel) {
            btnPreviewPdfLabel.textContent = 'Membuka...';
        } else if (btnGenerateLabel) {
            btnGenerateLabel.textContent = 'Generating...';
        }

        const exportFormat = previewInline ? 'pdf' : getExportFormat();
        const paperOrientation = getPaperOrientation();
        const layoutMode = layoutModeSelect.value;
        const gapSpaces = parseInt(gapSpacesSlider.value, 10) || 7;
        const rawTabGap = parseFloat(tabGapMmSlider.value);
        const tabGapMm = Number.isFinite(rawTabGap) ? rawTabGap : 15.0;
        const rawRowGap = parseFloat(rowGapMmSlider.value);
        const rowGapMm = Number.isFinite(rawRowGap) ? rawRowGap : 12.0;
        const rawMargin = parseFloat(marginMmSlider.value);
        const marginMm = Number.isFinite(rawMargin) ? rawMargin : 12.7;
        const threshold = parseInt(thresholdSlider.value, 10) || 220;
        const traceBoldPx = getTraceBoldPx();
        const showCutLines = showCutLinesCheck.checked;
        const rawCutMargin = parseFloat(cutMarginMmSlider.value);
        const cutMarginMm = Number.isFinite(rawCutMargin) ? rawCutMargin : 6.0;
        const cutLineStyle = getCutLineStyle();
        const showAlignmentMarks = showAlignmentMarksCheck.checked;
        const showCalibration = showCalibrationCheck.checked;
        const showNameLabel = showNameLabelCheck.checked;
        const showSizeLabel = showSizeLabelCheck.checked;
        const autoCenter = autoCenterCheck.checked;
        const verticalCenter = verticalCenterCheck.checked;
        const rawOutName = (outputFilenameInput.value || '').trim() || buildDefaultProdFilename();

        const payload = {
            export_format: exportFormat,
            preview_inline: previewInline,
            paper_orientation: paperOrientation,
            layout_mode: layoutMode,
            gap_spaces: gapSpaces,
            tab_gap_mm: tabGapMm,
            row_gap_mm: rowGapMm,
            margin_mm: marginMm,
            threshold: threshold,
            trace_bold_px: traceBoldPx,
            show_cut_lines: showCutLines,
            cut_margin_mm: cutMarginMm,
            cut_line_style: cutLineStyle,
            show_alignment_marks: showAlignmentMarks,
            show_calibration: showCalibration,
            show_name_label: showNameLabel,
            show_size_label: showSizeLabel,
            auto_center: autoCenter,
            vertical_center: verticalCenter,
            output_filename: rawOutName,
            items: loadedItems.map(item => ({
                file_id: item.file_id,
                filename: item.filename,
                page_num: item.page_num,
                width_mm: item.width_mm,
                height_mm: item.height_mm,
                copies: item.copies,
                rotation: item.rotation || 0,
                reverse_layout: Boolean(item.reverse_layout),
                mirror_y: Boolean(item.mirror_y),
                invert_colors: Boolean(item.invert_colors),
                crop_box: item.crop_box || null,
                snap_to_content: item.snap_to_content !== false,
                custom_name: (item.custom_name || '').trim()
            }))
        };

        if (activeMode === 'test') {
            const seq = buildSequence();
            payload.slots_visibility = seq.map(entry => getSlotVisible(entry.slotKey));
        }

        try {
            const res = await fetch('/api/generate', {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify(payload)
            });

            if (res.ok) {
                const blob = await res.blob();
                const blobUrl = window.URL.createObjectURL(blob);

                if (previewInline) {
                    const win = window.open(blobUrl, '_blank');
                    if (!win) {
                        showAlert('Popup Diblokir', 'Izinkan popup di browser untuk membuka Preview PDF di tab baru.', 'warning');
                    }
                    setTimeout(() => window.URL.revokeObjectURL(blobUrl), 60000);
                } else {
                    const ext = exportFormat === 'docx' ? '.docx' : '.pdf';
                    let finalName = rawOutName.replace(/[\\/:*?"<>|]+/g, '_');
                    if (!finalName.toLowerCase().endsWith(ext)) {
                        finalName = finalName.replace(/\.(pdf|docx)$/i, '') + ext;
                    }
                    const a = document.createElement('a');
                    a.href = blobUrl;
                    a.download = finalName;
                    document.body.appendChild(a);
                    a.click();
                    a.remove();
                    window.URL.revokeObjectURL(blobUrl);
                }
            } else {
                const errData = await res.json();
                showAlert('Gagal Generate', errData.error || 'Terjadi kesalahan saat generate dokumen.', 'error');
            }
        } catch (err) {
            showAlert('Error Koneksi', err.message, 'error');
        } finally {
            const hasItems = loadedItems.length > 0;
            btnGenerate.disabled = !hasItems;
            if (btnPreviewPdf) btnPreviewPdf.disabled = !hasItems;
            if (btnPreviewPdfLabel) btnPreviewPdfLabel.textContent = 'Preview PDF';
            if (btnGenerateLabel) btnGenerateLabel.textContent = 'Download';
        }
    }

    // ================= Interactive PDF Crop Modal (Ubuntu Screenshot-style 8-handle resize + move + draw) =================
    let cropTargetItemIndex = null;
    let cropPageWidthMm = 210.0;
    let cropPageHeightMm = 297.0;
    let pendingCropBox = null; // [x0, y0, x1, y1] normalized 0..1
    let cropDragMode = null;   // null | 'draw' | 'move' | 'tl' | 'tr' | 'bl' | 'br' | 't' | 'b' | 'l' | 'r'
    let cropDragStart = null;
    let cropOrigBox = null;

    function isFullPageCropBox(box) {
        if (!box) return true;
        return box[0] <= 0.005 && box[1] <= 0.005 && box[2] >= 0.995 && box[3] >= 0.995;
    }

    function renderCropSelectionUI() {
        if (!pendingCropBox) {
            cropSelectionBox.classList.add('hidden');
            cropSelectionBox.classList.remove('is-full-box');
            cropSelDims.textContent = `Seluruh Halaman (${cropPageWidthMm} × ${cropPageHeightMm} mm)`;
            return;
        }
        const [x0, y0, x1, y1] = pendingCropBox;
        const full = isFullPageCropBox(pendingCropBox);
        cropSelectionBox.classList.remove('hidden');
        cropSelectionBox.classList.toggle('is-full-box', full);
        cropSelectionBox.style.left = `${(x0 * 100).toFixed(3)}%`;
        cropSelectionBox.style.top = `${(y0 * 100).toFixed(3)}%`;
        cropSelectionBox.style.width = `${((x1 - x0) * 100).toFixed(3)}%`;
        cropSelectionBox.style.height = `${((y1 - y0) * 100).toFixed(3)}%`;

        if (full) {
            cropSelDims.textContent = `Seluruh Halaman (${cropPageWidthMm} × ${cropPageHeightMm} mm)`;
        } else {
            const selW = ((x1 - x0) * cropPageWidthMm).toFixed(1);
            const selH = ((y1 - y0) * cropPageHeightMm).toFixed(1);
            cropSelDims.textContent = `Area Seleksi: ${selW} × ${selH} mm`;
        }
    }

    function closeCropModal() {
        cropModal.classList.add('hidden');
        cropTargetItemIndex = null;
        cropDragMode = null;
        cropDragStart = null;
        cropOrigBox = null;
    }

    async function applyCropToItem(item) {
        try {
            const res = await fetch('/api/reinspect', {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({
                    threshold: parseInt(thresholdSlider.value, 10) || 220,
                    trace_bold_px: getTraceBoldPx(),
                    items: [{
                        id: item.id,
                        file_id: item.file_id,
                        page_num: item.page_num,
                        crop_box: item.crop_box || null,
                        snap_to_content: item.snap_to_content !== false
                    }]
                })
            });
            const data = await res.json();
            if (!data.success || !data.items || !data.items[0]) {
                showAlert('Gagal Crop', data.error || 'Gagal memproses area crop PCB.', 'error');
                return;
            }
            const u = data.items[0];
            const swapped = (item.rotation === 90 || item.rotation === 270);
            item.detected_w = u.detected_width_mm;
            item.detected_h = u.detected_height_mm;
            item.width_mm = swapped ? u.detected_height_mm : u.detected_width_mm;
            item.height_mm = swapped ? u.detected_width_mm : u.detected_height_mm;
            item.base_preview_b64 = u.preview_b64;

            await refreshItemPreviewImage(item);
            renderItemsList();
            renderSlotsList();
            updateLiveA4Preview();
        } catch (err) {
            showAlert('Error Crop', err.message, 'error');
        }
    }

    async function openCropModal(idx) {
        const item = loadedItems[idx];
        if (!item) return;

        cropTargetItemIndex = idx;
        cropModalTitle.textContent = `Crop Area PCB — ${item.filename} (Hal. ${item.page_num})`;
        cropModalSubtitle.textContent = 'Tarik sudut/tepi kotak untuk ngepasin area PCB, seret kotak untuk geser, atau drag area kosong';
        cropSnapCheck.checked = item.snap_to_content !== false;
        pendingCropBox = item.crop_box ? [...item.crop_box] : [0, 0, 1, 1];
        cropSelDims.textContent = 'Memuat halaman...';
        cropSelectionBox.classList.add('hidden');
        cropFullImage.src = '';
        cropModal.classList.remove('hidden');

        try {
            const res = await fetch('/api/inspect_full_page', {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({
                    file_id: item.file_id,
                    page_num: item.page_num
                })
            });
            const data = await res.json();
            if (!data.success) {
                closeCropModal();
                showAlert('Gagal Memuat Halaman', data.error || 'Tidak dapat memuat halaman penuh.', 'error');
                return;
            }
            cropPageWidthMm = data.page_width_mm;
            cropPageHeightMm = data.page_height_mm;
            cropFullImage.onload = () => {
                renderCropSelectionUI();
            };
            cropFullImage.src = data.preview_b64;
        } catch (err) {
            closeCropModal();
            showAlert('Error', err.message, 'error');
        }
    }

    if (cropImageWrap) {
        const MIN_CROP_FRAC = 0.02;

        cropImageWrap.addEventListener('pointerdown', (e) => {
            if (!cropFullImage.src) return;
            e.preventDefault();
            const rect = cropImageWrap.getBoundingClientRect();
            if (rect.width <= 0 || rect.height <= 0) return;

            const sx = Math.max(0, Math.min(1, (e.clientX - rect.left) / rect.width));
            const sy = Math.max(0, Math.min(1, (e.clientY - rect.top) / rect.height));
            cropDragStart = { x: sx, y: sy };

            const handleEl = e.target.closest('.crop-handle');
            if (handleEl && pendingCropBox) {
                cropDragMode = handleEl.dataset.handle;
                cropOrigBox = [...pendingCropBox];
            } else if (
                e.target === cropSelectionBox &&
                pendingCropBox &&
                !isFullPageCropBox(pendingCropBox)
            ) {
                cropDragMode = 'move';
                cropOrigBox = [...pendingCropBox];
            } else {
                cropDragMode = 'draw';
                cropOrigBox = [sx, sy, sx, sy];
                pendingCropBox = [sx, sy, sx, sy];
            }

            cropImageWrap.setPointerCapture(e.pointerId);
            renderCropSelectionUI();
        });

        cropImageWrap.addEventListener('pointermove', (e) => {
            if (!cropDragMode || !cropDragStart) return;
            const rect = cropImageWrap.getBoundingClientRect();
            const cx = Math.max(0, Math.min(1, (e.clientX - rect.left) / rect.width));
            const cy = Math.max(0, Math.min(1, (e.clientY - rect.top) / rect.height));

            if (cropDragMode === 'draw') {
                pendingCropBox = [
                    Math.min(cropDragStart.x, cx),
                    Math.min(cropDragStart.y, cy),
                    Math.max(cropDragStart.x, cx),
                    Math.max(cropDragStart.y, cy)
                ];
            } else if (cropDragMode === 'move' && cropOrigBox) {
                const bw = cropOrigBox[2] - cropOrigBox[0];
                const bh = cropOrigBox[3] - cropOrigBox[1];
                const dx = cx - cropDragStart.x;
                const dy = cy - cropDragStart.y;
                const nx0 = Math.max(0, Math.min(1 - bw, cropOrigBox[0] + dx));
                const ny0 = Math.max(0, Math.min(1 - bh, cropOrigBox[1] + dy));
                pendingCropBox = [nx0, ny0, nx0 + bw, ny0 + bh];
            } else if (cropOrigBox) {
                let [x0, y0, x1, y1] = cropOrigBox;
                if (cropDragMode.includes('l')) x0 = Math.max(0, Math.min(cx, x1 - MIN_CROP_FRAC));
                if (cropDragMode.includes('r')) x1 = Math.min(1, Math.max(cx, x0 + MIN_CROP_FRAC));
                if (cropDragMode.includes('t')) y0 = Math.max(0, Math.min(cy, y1 - MIN_CROP_FRAC));
                if (cropDragMode.includes('b')) y1 = Math.min(1, Math.max(cy, y0 + MIN_CROP_FRAC));
                pendingCropBox = [x0, y0, x1, y1];
            }

            renderCropSelectionUI();
        });

        const endCropDrag = (e) => {
            if (!cropDragMode) return;
            const endedMode = cropDragMode;
            cropDragMode = null;
            cropDragStart = null;
            cropOrigBox = null;
            if (cropImageWrap.hasPointerCapture(e.pointerId)) {
                cropImageWrap.releasePointerCapture(e.pointerId);
            }
            if (endedMode === 'draw' && pendingCropBox) {
                const [x0, y0, x1, y1] = pendingCropBox;
                if ((x1 - x0) < MIN_CROP_FRAC || (y1 - y0) < MIN_CROP_FRAC) {
                    pendingCropBox = [0, 0, 1, 1];
                }
            }
            renderCropSelectionUI();
        };

        cropImageWrap.addEventListener('pointerup', endCropDrag);
        cropImageWrap.addEventListener('pointercancel', endCropDrag);
    }

    if (btnCloseCropModal) btnCloseCropModal.addEventListener('click', closeCropModal);
    if (btnCropCancel) btnCropCancel.addEventListener('click', closeCropModal);

    cropModal.addEventListener('click', (e) => {
        if (e.target === cropModal) closeCropModal();
    });

    document.addEventListener('keydown', (e) => {
        if (e.key === 'Escape' && !cropModal.classList.contains('hidden')) {
            closeCropModal();
        }
    });

    if (btnCropReset) {
        btnCropReset.addEventListener('click', async () => {
            const item = loadedItems[cropTargetItemIndex];
            if (!item) {
                closeCropModal();
                return;
            }
            item.crop_box = null;
            item.snap_to_content = true;
            closeCropModal();
            await applyCropToItem(item);
        });
    }

    if (btnCropApply) {
        btnCropApply.addEventListener('click', async () => {
            const item = loadedItems[cropTargetItemIndex];
            if (!item) {
                closeCropModal();
                return;
            }
            item.crop_box = (pendingCropBox && !isFullPageCropBox(pendingCropBox)) ? [...pendingCropBox] : null;
            item.snap_to_content = cropSnapCheck.checked;
            closeCropModal();
            await applyCropToItem(item);
        });
    }

    if (btnPreviewPdf) {
        btnPreviewPdf.addEventListener('click', () => requestGeneratedDocument(true));
    }

    btnGenerate.addEventListener('click', () => requestGeneratedDocument(false));
});
