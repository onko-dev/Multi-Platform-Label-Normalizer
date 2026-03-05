// Set the workerSrc for pdf.js
pdfjsLib.GlobalWorkerOptions.workerSrc = 'https://cdnjs.cloudflare.com/ajax/libs/pdf.js/2.10.377/pdf.worker.min.js';

// Target sizes in inches (width x height). At 96 DPI for screen preview.
const TARGET_PRESETS = {
    '2x1': { w: 2, h: 1 },
    '4x4': { w: 4, h: 4 }
};
const DPI = 96;

let pdfData = null; // Store loaded PDF data for re-render on size change

document.addEventListener('DOMContentLoaded', () => {
    console.log("Label Normalizer Initialized.");
    
    const uploadInput = document.getElementById('pdf-upload');
    uploadInput.addEventListener('change', handlePdfUpload);

    const sizeSelect = document.getElementById('size-select');
    sizeSelect.addEventListener('change', handleSizeChange);

    const customW = document.getElementById('custom-w');
    const customH = document.getElementById('custom-h');
    if (customW && customH) {
        customW.addEventListener('change', () => pdfData && renderPdf(pdfData));
        customH.addEventListener('change', () => pdfData && renderPdf(pdfData));
    }

    const printBtn = document.getElementById('print-btn');
    if (printBtn) {
        printBtn.addEventListener('click', handlePrint);
    }
});

async function handlePrint() {
    const canvas = document.getElementById('pdf-canvas');
    if (!canvas || canvas.width === 0 || canvas.height === 0) {
        alert('No label to print. Please upload and render a PDF first.');
        return;
    }

    const { w: targetWIn, h: targetHIn } = getTargetDimensions();

    // Create a new jsPDF instance
    // Dimensions are in points (1 inch = 72 points). jsPDF takes mm, cm, in, pt.
    const pdf = new window.jspdf.jsPDF({
        orientation: targetWIn > targetHIn ? 'l' : 'p',
        unit: 'in',
        format: [targetWIn, targetHIn]
    });

    // Add the canvas image to the PDF
    // The image will be scaled to fit the PDF page dimensions
    pdf.addImage(canvas.toDataURL('image/png'), 'PNG', 0, 0, targetWIn, targetHIn);

    // Open print dialog
    pdf.autoPrint();
    window.open(pdf.output('bloburl'), '_blank');
    
    console.log('Print initiated.');
}

function handleSizeChange() {
    const customDiv = document.getElementById('custom-size');
    if (customDiv) {
        customDiv.style.display = document.getElementById('size-select').value === 'custom' ? 'block' : 'none';
    }
    if (pdfData) renderPdf(pdfData);
}

function getTargetDimensions() {
    const sel = document.getElementById('size-select');
    const val = sel ? sel.value : '2x1';
    if (val === 'custom') {
        const w = parseFloat(document.getElementById('custom-w')?.value) || 2;
        const h = parseFloat(document.getElementById('custom-h')?.value) || 1;
        return { w, h };
    }
    return TARGET_PRESETS[val] || TARGET_PRESETS['2x1'];
}

function handlePdfUpload(event) {
    const file = event.target.files[0];
    if (!file || file.type !== 'application/pdf') {
        alert('Please select a valid PDF file.');
        return;
    }
    console.log(`PDF selected: ${file.name}`);
    
    const fileReader = new FileReader();
    fileReader.onload = function() {
        pdfData = new Uint8Array(this.result);
        renderPdf(pdfData);
    };
    fileReader.readAsArrayBuffer(file);
}

async function renderPdf(data) {
    const canvas = document.getElementById('pdf-canvas');
    const context = canvas.getContext('2d');

    try {
        const pdf = await pdfjsLib.getDocument({ data }).promise;
        const page = await pdf.getPage(1); // Get the first page
        
        const baseViewport = page.getViewport({ scale: 1 });
        const srcW = baseViewport.width;
        const srcH = baseViewport.height;

        const { w: targetWIn, h: targetHIn } = getTargetDimensions();
        const targetW = targetWIn * DPI;
        const targetH = targetHIn * DPI;

        // Scale to cover (fill target, crop overflow)
        const scale = Math.max(targetW / srcW, targetH / srcH);
        const scaledW = srcW * scale;
        const scaledH = srcH * scale;

        const viewport = page.getViewport({ scale }); // viewport at computed scale

        const tempCanvas = document.createElement('canvas');
        tempCanvas.width = scaledW;
        tempCanvas.height = scaledH;
        const tempCtx = tempCanvas.getContext('2d');
        await page.render({
            canvasContext: tempCtx,
            viewport: viewport
        }).promise;

        canvas.width = targetW;
        canvas.height = targetH;
        const sx = Math.max(0, (scaledW - targetW) / 2);
        const sy = Math.max(0, (scaledH - targetH) / 2);
        context.drawImage(tempCanvas, sx, sy, targetW, targetH, 0, 0, targetW, targetH);

        console.log('PDF rendered successfully.');
        document.getElementById('print-btn').disabled = false;
    } catch (error) {
        console.error('Error rendering PDF:', error);
        alert('Could not render the PDF. It may be corrupt or an unsupported format.');
    }
}
