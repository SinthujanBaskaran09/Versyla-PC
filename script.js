// ========================================
// APPLICATION STATE
// ========================================
let canvas, ctx;
let canvasContainer;
let originalImage = null;
let imageLoaded = false;

// Tool state
let currentTool = 'select';

// Image transformation state
let rotation = 0;
let flipHorizontal = 1;
let flipVertical = 1;
let zoom = 1;

// Filter state
let activeFilters = {
    grayscale: false,
    sepia: false,
    invert: false,
    vintage: false,
    warm: false,
    cool: false
};

// Adjustment values
let adjustments = {
    brightness: 100,
    contrast: 100,
    saturation: 100,
    blur: 0,
    opacity: 100
};

// Text tool state
let textElements = [];
let textConfig = {
    fontFamily: 'Arial',
    fontSize: 32,
    color: '#ffffff',
    bold: false,
    italic: false,
    underline: false
};

// Crop tool state
let cropping = false;
let cropRect = { x: 0, y: 0, width: 0, height: 0 };
let cropAspectRatio = null;

// Draw tool state
let drawing = false;
let drawPaths = [];
let currentPath = [];
let brushConfig = {
    size: 5,
    color: '#000000',
    eraser: false
};

// Shape tool state
let shapeConfig = {
    type: 'rectangle',
    strokeWidth: 3,
    color: '#667eea',
    filled: false
};
let drawingShape = false;
let shapeStart = null;

// Undo/Redo state
let history = [];
let historyStep = -1;
const MAX_HISTORY = 50;

// ========================================
// INITIALIZATION
// ========================================
document.addEventListener('DOMContentLoaded', () => {
    initializeElements();
    setupEventListeners();
});

function initializeElements() {
    canvas = document.getElementById('canvas');
    ctx = canvas.getContext('2d', { willReadFrequently: true });
    canvasContainer = document.getElementById('canvasContainer');
}

// ========================================
// EVENT LISTENERS
// ========================================
function setupEventListeners() {
    // Navigation
    document.getElementById('getStartedBtn').addEventListener('click', showEditor);

    // Image upload
    document.getElementById('uploadBtn').addEventListener('click', () => {
        document.getElementById('fileInput').click();
    });
    document.getElementById('fileInput').addEventListener('change', handleImageUpload);

    // Tool selection
    document.querySelectorAll('.tool-btn').forEach(btn => {
        btn.addEventListener('click', handleToolChange);
    });

    // Undo/Redo
    document.getElementById('undoBtn').addEventListener('click', undo);
    document.getElementById('redoBtn').addEventListener('click', redo);

    // Adjustment sliders
    document.getElementById('brightnessSlider').addEventListener('input', handleAdjustment);
    document.getElementById('contrastSlider').addEventListener('input', handleAdjustment);
    document.getElementById('saturationSlider').addEventListener('input', handleAdjustment);
    document.getElementById('blurSlider').addEventListener('input', handleAdjustment);
    document.getElementById('opacitySlider').addEventListener('input', handleAdjustment);

    // Filter buttons
    document.querySelectorAll('.filter-btn').forEach(btn => {
        btn.addEventListener('click', handleFilterClick);
    });

    // Transform buttons
    document.getElementById('rotateBtn').addEventListener('click', rotateImage);
    document.getElementById('flipHBtn').addEventListener('click', flipImageHorizontal);
    document.getElementById('flipVBtn').addEventListener('click', flipImageVertical);

    // Zoom controls
    document.getElementById('zoomInBtn').addEventListener('click', () => adjustZoom(0.1));
    document.getElementById('zoomOutBtn').addEventListener('click', () => adjustZoom(-0.1));

    // Reset and download
    document.getElementById('resetBtn').addEventListener('click', resetAll);
    document.getElementById('downloadBtn').addEventListener('click', downloadImage);

    // Text tool
    document.getElementById('fontFamily').addEventListener('change', (e) => {
        textConfig.fontFamily = e.target.value;
    });
    document.getElementById('fontSize').addEventListener('input', (e) => {
        textConfig.fontSize = parseInt(e.target.value);
        document.getElementById('fontSizeValue').textContent = e.target.value;
    });
    document.getElementById('textColor').addEventListener('input', (e) => {
        textConfig.color = e.target.value;
    });
    document.querySelectorAll('.color-preset').forEach(btn => {
        btn.addEventListener('click', (e) => {
            const color = e.target.dataset.color;
            if (currentTool === 'text') {
                textConfig.color = color;
                document.getElementById('textColor').value = color;
            } else if (currentTool === 'draw') {
                brushConfig.color = color;
                document.getElementById('brushColor').value = color;
            }
        });
    });
    document.getElementById('boldBtn').addEventListener('click', () => toggleTextStyle('bold'));
    document.getElementById('italicBtn').addEventListener('click', () => toggleTextStyle('italic'));
    document.getElementById('underlineBtn').addEventListener('click', () => toggleTextStyle('underline'));
    document.getElementById('addTextBtn').addEventListener('click', addText);

    // Crop tool
    document.querySelectorAll('.aspect-btn').forEach(btn => {
        btn.addEventListener('click', (e) => {
            document.querySelectorAll('.aspect-btn').forEach(b => b.classList.remove('active'));
            e.target.classList.add('active');
            const ratio = e.target.dataset.ratio;
            cropAspectRatio = ratio === 'free' ? null : ratio;
        });
    });
    document.getElementById('applyCropBtn').addEventListener('click', applyCrop);
    document.getElementById('cancelCropBtn').addEventListener('click', () => switchTool('select'));

    // Draw tool
    document.getElementById('brushSize').addEventListener('input', (e) => {
        brushConfig.size = parseInt(e.target.value);
        document.getElementById('brushSizeValue').textContent = e.target.value;
    });
    document.getElementById('brushColor').addEventListener('input', (e) => {
        brushConfig.color = e.target.value;
    });
    document.getElementById('eraserBtn').addEventListener('click', () => {
        brushConfig.eraser = !brushConfig.eraser;
        document.getElementById('eraserBtn').classList.toggle('active');
    });
    document.getElementById('clearDrawBtn').addEventListener('click', () => {
        drawPaths = [];
        saveState();
        renderImage();
    });

    // Shape tool
    document.querySelectorAll('.shape-type-btn').forEach(btn => {
        btn.addEventListener('click', (e) => {
            document.querySelectorAll('.shape-type-btn').forEach(b => b.classList.remove('active'));
            e.currentTarget.classList.add('active');
            shapeConfig.type = e.currentTarget.dataset.shape;
        });
    });
    document.getElementById('strokeWidth').addEventListener('input', (e) => {
        shapeConfig.strokeWidth = parseInt(e.target.value);
        document.getElementById('strokeWidthValue').textContent = e.target.value;
    });
    document.getElementById('shapeColor').addEventListener('input', (e) => {
        shapeConfig.color = e.target.value;
    });
    document.getElementById('shapeFilled').addEventListener('change', (e) => {
        shapeConfig.filled = e.target.checked;
    });

    // Canvas interactions
    canvas.addEventListener('mousedown', handleCanvasMouseDown);
    canvas.addEventListener('mousemove', handleCanvasMouseMove);
    canvas.addEventListener('mouseup', handleCanvasMouseUp);
    canvas.addEventListener('mouseleave', handleCanvasMouseUp);
}

// ========================================
// SCREEN NAVIGATION
// ========================================
function showEditor() {
    document.getElementById('homeScreen').classList.remove('active');
    document.getElementById('editorScreen').classList.add('active');
}

// ========================================
// TOOL MANAGEMENT
// ========================================
function handleToolChange(e) {
    const btn = e.currentTarget;
    const tool = btn.dataset.tool;
    switchTool(tool);
}

function switchTool(tool) {
    currentTool = tool;

    // Update active button
    document.querySelectorAll('.tool-btn').forEach(btn => {
        btn.classList.toggle('active', btn.dataset.tool === tool);
    });

    // Show/hide tool panels
    document.querySelectorAll('.tool-panel').forEach(panel => {
        panel.style.display = 'none';
    });

    if (tool === 'text') {
        document.getElementById('textPanel').style.display = 'block';
    } else if (tool === 'crop') {
        document.getElementById('cropPanel').style.display = 'block';
        initCropMode();
    } else if (tool === 'draw') {
        document.getElementById('drawPanel').style.display = 'block';
    } else if (tool === 'shape') {
        document.getElementById('shapePanel').style.display = 'block';
    }

    // Update cursor
    if (tool === 'draw') {
        canvas.style.cursor = 'crosshair';
    } else if (tool === 'text') {
        canvas.style.cursor = 'text';
    } else {
        canvas.style.cursor = 'default';
    }
}

// ========================================
// IMAGE UPLOAD & LOADING
// ========================================
function handleImageUpload(e) {
    const file = e.target.files[0];
    if (!file) return;

    const reader = new FileReader();
    reader.onload = (event) => {
        const img = new Image();
        img.onload = () => {
            originalImage = img;
            imageLoaded = true;
            resetAll();
            saveState();
            renderImage();

            // Show canvas, hide placeholder
            document.getElementById('placeholder').classList.add('hidden');
            canvas.classList.add('active');
        };
        img.src = event.target.result;
    };
    reader.readAsDataURL(file);
}

// ========================================
// RENDERING
// ========================================
function renderImage() {
    if (!imageLoaded || !originalImage) return;

    // Calculate canvas dimensions
    const maxWidth = 1200;
    const maxHeight = 800;
    let width = originalImage.width;
    let height = originalImage.height;

    // Handle rotation
    const isRotated = rotation % 180 !== 0;
    if (isRotated) {
        [width, height] = [height, width];
    }

    const ratio = Math.min(maxWidth / width, maxHeight / height, 1);
    width = width * ratio * zoom;
    height = height * ratio * zoom;

    canvas.width = width;
    canvas.height = height;

    // Clear canvas
    ctx.clearRect(0, 0, width, height);

    // Save context
    ctx.save();

    // Apply transformations
    ctx.translate(width / 2, height / 2);
    ctx.rotate((rotation * Math.PI) / 180);
    ctx.scale(flipHorizontal, flipVertical);

    // Apply filters
    ctx.filter = buildFilterString();
    ctx.globalAlpha = adjustments.opacity / 100;

    // Draw image
    const drawWidth = originalImage.width * ratio * zoom;
    const drawHeight = originalImage.height * ratio * zoom;
    ctx.drawImage(originalImage, -drawWidth / 2, -drawHeight / 2, drawWidth, drawHeight);

    // Restore
    ctx.restore();

    // Apply pixel filters
    applyPixelFilters();

    // Draw additional elements
    drawPaths.forEach(path => drawPath(path));
    textElements.forEach(text => drawText(text));
}

function buildFilterString() {
    let filter = '';
    filter += `brightness(${adjustments.brightness}%) `;
    filter += `contrast(${adjustments.contrast}%) `;
    filter += `saturate(${adjustments.saturation}%) `;
    filter += `blur(${adjustments.blur}px)`;
    return filter;
}

function applyPixelFilters() {
    const activeCount = Object.values(activeFilters).filter(v => v).length;
    if (activeCount === 0) return;

    const imageData = ctx.getImageData(0, 0, canvas.width, canvas.height);
    const data = imageData.data;

    for (let i = 0; i < data.length; i += 4) {
        let r = data[i];
        let g = data[i + 1];
        let b = data[i + 2];

        if (activeFilters.grayscale) {
            const gray = 0.299 * r + 0.587 * g + 0.114 * b;
            r = g = b = gray;
        }

        if (activeFilters.sepia) {
            const tr = 0.393 * r + 0.769 * g + 0.189 * b;
            const tg = 0.349 * r + 0.686 * g + 0.168 * b;
            const tb = 0.272 * r + 0.534 * g + 0.131 * b;
            r = Math.min(255, tr);
            g = Math.min(255, tg);
            b = Math.min(255, tb);
        }

        if (activeFilters.invert) {
            r = 255 - r;
            g = 255 - g;
            b = 255 - b;
        }

        if (activeFilters.vintage) {
            const gray = 0.299 * r + 0.587 * g + 0.114 * b;
            r = Math.min(255, gray * 1.1);
            g = Math.min(255, gray * 0.9);
            b = Math.min(255, gray * 0.7);
        }

        if (activeFilters.warm) {
            r = Math.min(255, r * 1.1);
            b = Math.max(0, b * 0.9);
        }

        if (activeFilters.cool) {
            r = Math.max(0, r * 0.9);
            b = Math.min(255, b * 1.1);
        }

        data[i] = r;
        data[i + 1] = g;
        data[i + 2] = b;
    }

    ctx.putImageData(imageData, 0, 0);
}

// ========================================
// ADJUSTMENT HANDLERS
// ========================================
function handleAdjustment(e) {
    const id = e.target.id;
    const value = e.target.value;

    if (id === 'brightnessSlider') {
        adjustments.brightness = value;
        document.getElementById('brightnessValue').textContent = value;
    } else if (id === 'contrastSlider') {
        adjustments.contrast = value;
        document.getElementById('contrastValue').textContent = value;
    } else if (id === 'saturationSlider') {
        adjustments.saturation = value;
        document.getElementById('saturationValue').textContent = value;
    } else if (id === 'blurSlider') {
        adjustments.blur = value;
        document.getElementById('blurValue').textContent = value;
    } else if (id === 'opacitySlider') {
        adjustments.opacity = value;
        document.getElementById('opacityValue').textContent = value;
    }

    renderImage();
}

// ========================================
// FILTER HANDLERS
// ========================================
function handleFilterClick(e) {
    const btn = e.currentTarget;
    const filter = btn.dataset.filter;

    activeFilters[filter] = !activeFilters[filter];
    btn.classList.toggle('active');

    saveState();
    renderImage();
}

// ========================================
// TRANSFORM HANDLERS
// ========================================
function rotateImage() {
    if (!imageLoaded) return;
    rotation = (rotation + 90) % 360;
    saveState();
    renderImage();
}

function flipImageHorizontal() {
    if (!imageLoaded) return;
    flipHorizontal *= -1;
    saveState();
    renderImage();
}

function flipImageVertical() {
    if (!imageLoaded) return;
    flipVertical *= -1;
    saveState();
    renderImage();
}

// ========================================
// ZOOM HANDLERS
// ========================================
function adjustZoom(delta) {
    zoom = Math.max(0.5, Math.min(2, zoom + delta));
    document.getElementById('zoomLevel').textContent = Math.round(zoom * 100) + '%';
    renderImage();
}

// ========================================
// TEXT TOOL
// ========================================
function toggleTextStyle(style) {
    textConfig[style] = !textConfig[style];
    document.getElementById(style + 'Btn').classList.toggle('active');
}

function addText() {
    if (!imageLoaded) return;

    const text = {
        content: 'Double click to edit',
        x: canvas.width / 2,
        y: canvas.height / 2,
        ...textConfig
    };

    textElements.push(text);
    saveState();
    renderImage();
}

function drawText(text) {
    ctx.save();
    ctx.font = `${text.italic ? 'italic ' : ''}${text.bold ? 'bold ' : ''}${text.fontSize}px ${text.fontFamily}`;
    ctx.fillStyle = text.color;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(text.content, text.x, text.y);

    if (text.underline) {
        const metrics = ctx.measureText(text.content);
        ctx.strokeStyle = text.color;
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.moveTo(text.x - metrics.width / 2, text.y + text.fontSize / 2);
        ctx.lineTo(text.x + metrics.width / 2, text.y + text.fontSize / 2);
        ctx.stroke();
    }
    ctx.restore();
}

// ========================================
// CROP TOOL
// ========================================
function initCropMode() {
    if (!imageLoaded) return;
    cropping = true;
    cropRect = {
        x: canvas.width * 0.1,
        y: canvas.height * 0.1,
        width: canvas.width * 0.8,
        height: canvas.height * 0.8
    };
}

function applyCrop() {
    if (!imageLoaded || !cropping) return;

    // Create temporary canvas
    const tempCanvas = document.createElement('canvas');
    const tempCtx = tempCanvas.getContext('2d');

    tempCanvas.width = cropRect.width;
    tempCanvas.height = cropRect.height;

    // Draw cropped portion
    tempCtx.drawImage(canvas, cropRect.x, cropRect.y, cropRect.width, cropRect.height, 0, 0, cropRect.width, cropRect.height);

    // Convert to image
    const img = new Image();
    img.onload = () => {
        originalImage = img;
        cropping = false;
        saveState();
        renderImage();
        switchTool('select');
    };
    img.src = tempCanvas.toDataURL();
}

// ========================================
// DRAW TOOL
// ========================================
function handleCanvasMouseDown(e) {
    if (!imageLoaded) return;

    const rect = canvas.getBoundingClientRect();
    const x = e.clientX - rect.left;
    const y = e.clientY - rect.top;

    if (currentTool === 'draw') {
        drawing = true;
        currentPath = [{
            x, y,
            size: brushConfig.size,
            color: brushConfig.color,
            eraser: brushConfig.eraser
        }];
    } else if (currentTool === 'shape') {
        drawingShape = true;
        shapeStart = { x, y };
    }
}

function handleCanvasMouseMove(e) {
    if (!imageLoaded) return;

    const rect = canvas.getBoundingClientRect();
    const x = e.clientX - rect.left;
    const y = e.clientY - rect.top;

    if (drawing && currentTool === 'draw') {
        currentPath.push({
            x, y,
            size: brushConfig.size,
            color: brushConfig.color,
            eraser: brushConfig.eraser
        });
        renderImage();
        drawPath(currentPath);
    } else if (drawingShape && currentTool === 'shape') {
        renderImage();
        drawShape(shapeStart.x, shapeStart.y, x, y, true);
    }
}

function handleCanvasMouseUp(e) {
    if (drawing && currentTool === 'draw') {
        drawing = false;
        if (currentPath.length > 0) {
            drawPaths.push([...currentPath]);
            currentPath = [];
            saveState();
        }
    } else if (drawingShape && currentTool === 'shape') {
        drawingShape = false;
        const rect = canvas.getBoundingClientRect();
        const x = e.clientX - rect.left;
        const y = e.clientY - rect.top;

        drawPaths.push({
            type: 'shape',
            shape: shapeConfig.type,
            x1: shapeStart.x,
            y1: shapeStart.y,
            x2: x,
            y2: y,
            strokeWidth: shapeConfig.strokeWidth,
            color: shapeConfig.color,
            filled: shapeConfig.filled
        });
        saveState();
        renderImage();
    }
}

function drawPath(path) {
    if (path.length === 0) return;

    ctx.save();
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';

    for (let i = 1; i < path.length; i++) {
        const point = path[i];
        const prevPoint = path[i - 1];

        if (point.eraser) {
            ctx.globalCompositeOperation = 'destination-out';
        } else {
            ctx.globalCompositeOperation = 'source-over';
        }

        ctx.strokeStyle = point.color;
        ctx.lineWidth = point.size;

        ctx.beginPath();
        ctx.moveTo(prevPoint.x, prevPoint.y);
        ctx.lineTo(point.x, point.y);
        ctx.stroke();
    }

    ctx.restore();
}

function drawShape(x1, y1, x2, y2, preview = false) {
    const config = preview ? shapeConfig : arguments[5];

    ctx.save();
    ctx.strokeStyle = config.color;
    ctx.fillStyle = config.color;
    ctx.lineWidth = config.strokeWidth;

    if (config.type === 'rectangle') {
        const width = x2 - x1;
        const height = y2 - y1;
        if (config.filled) {
            ctx.fillRect(x1, y1, width, height);
        } else {
            ctx.strokeRect(x1, y1, width, height);
        }
    } else if (config.type === 'circle') {
        const radius = Math.sqrt(Math.pow(x2 - x1, 2) + Math.pow(y2 - y1, 2));
        ctx.beginPath();
        ctx.arc(x1, y1, radius, 0, 2 * Math.PI);
        if (config.filled) {
            ctx.fill();
        } else {
            ctx.stroke();
        }
    } else if (config.type === 'line') {
        ctx.beginPath();
        ctx.moveTo(x1, y1);
        ctx.lineTo(x2, y2);
        ctx.stroke();
    }

    ctx.restore();

    if (!preview && arguments[5]) {
        drawPaths.push({
            type: 'shape',
            shape: config.type,
            x1, y1, x2, y2,
            strokeWidth: config.strokeWidth,
            color: config.color,
            filled: config.filled
        });
    }
}

// Render shapes from drawPaths
function renderShapes() {
    drawPaths.forEach(item => {
        if (item.type === 'shape') {
            drawShape(item.x1, item.y1, item.x2, item.y2, false, item);
        }
    });
}

// ========================================
// UNDO/REDO SYSTEM
// ========================================
function saveState() {
    const state = {
        adjustments: { ...adjustments },
        activeFilters: { ...activeFilters },
        rotation,
        flipHorizontal,
        flipVertical,
        textElements: JSON.parse(JSON.stringify(textElements)),
        drawPaths: JSON.parse(JSON.stringify(drawPaths)),
        imageData: canvas.toDataURL()
    };

    // Remove any redo states
    history = history.slice(0, historyStep + 1);

    // Add new state
    history.push(state);
    if (history.length > MAX_HISTORY) {
        history.shift();
    } else {
        historyStep++;
    }

    updateUndoRedoButtons();
}

function undo() {
    if (historyStep > 0) {
        historyStep--;
        restoreState(history[historyStep]);
    }
}

function redo() {
    if (historyStep < history.length - 1) {
        historyStep++;
        restoreState(history[historyStep]);
    }
}

function restoreState(state) {
    adjustments = { ...state.adjustments };
    activeFilters = { ...state.activeFilters };
    rotation = state.rotation;
    flipHorizontal = state.flipHorizontal;
    flipVertical = state.flipVertical;
    textElements = JSON.parse(JSON.stringify(state.textElements));
    drawPaths = JSON.parse(JSON.stringify(state.drawPaths));

    // Update UI
    updateAdjustmentUI();
    updateFilterUI();
    updateUndoRedoButtons();
    renderImage();
}

function updateUndoRedoButtons() {
    document.getElementById('undoBtn').disabled = historyStep <= 0;
    document.getElementById('redoBtn').disabled = historyStep >= history.length - 1;
}

function updateAdjustmentUI() {
    document.getElementById('brightnessSlider').value = adjustments.brightness;
    document.getElementById('brightnessValue').textContent = adjustments.brightness;
    document.getElementById('contrastSlider').value = adjustments.contrast;
    document.getElementById('contrastValue').textContent = adjustments.contrast;
    document.getElementById('saturationSlider').value = adjustments.saturation;
    document.getElementById('saturationValue').textContent = adjustments.saturation;
    document.getElementById('blurSlider').value = adjustments.blur;
    document.getElementById('blurValue').textContent = adjustments.blur;
    document.getElementById('opacitySlider').value = adjustments.opacity;
    document.getElementById('opacityValue').textContent = adjustments.opacity;
}

function updateFilterUI() {
    document.querySelectorAll('.filter-btn').forEach(btn => {
        const filter = btn.dataset.filter;
        btn.classList.toggle('active', activeFilters[filter]);
    });
}

// ========================================
// RESET FUNCTIONALITY
// ========================================
function resetAll() {
    rotation = 0;
    flipHorizontal = 1;
    flipVertical = 1;
    zoom = 1;

    activeFilters = {
        grayscale: false,
        sepia: false,
        invert: false,
        vintage: false,
        warm: false,
        cool: false
    };

    adjustments = {
        brightness: 100,
        contrast: 100,
        saturation: 100,
        blur: 0,
        opacity: 100
    };

    textElements = [];
    drawPaths = [];
    history = [];
    historyStep = -1;

    updateAdjustmentUI();
    updateFilterUI();
    updateUndoRedoButtons();

    document.getElementById('zoomLevel').textContent = '100%';

    if (imageLoaded) {
        saveState();
        renderImage();
    }
}

// ========================================
// DOWNLOAD FUNCTIONALITY
// ========================================
function downloadImage() {
    if (!imageLoaded) {
        alert('Please upload an image first!');
        return;
    }

    const link = document.createElement('a');
    link.download = 'versyla-edited-' + Date.now() + '.png';
    link.href = canvas.toDataURL('image/png', 1.0);
    link.click();
}
