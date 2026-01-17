const video = document.getElementById('webcam');
const canvas = document.getElementById('canvas');
const ctx = canvas.getContext('2d');
const statusBadge = document.getElementById('status-badge');
const startBtn = document.getElementById('start-btn');
const detectionState = document.getElementById('detection-state');
const motionState = document.getElementById('motion-state');
const warningOverlay = document.getElementById('warning-overlay');

let model = null;
let isDetecting = false;
let phoneFrameCount = 0;
let audioCtx = null;
let oscillator = null;
let isSirenPlaying = false;
let lastDetectTime = 0;
const DETECT_INTERVAL = 150; // Run AI every 150ms for performance

// Motion Detection Variables
let prevFrameData = null;
const motionThreshold = 180000; // Stabilized threshold
let hasMotion = false;
let motionBuffer = 0; // Buffer to keep 'MOVING' status stable
let forceAICheck = 0;
let lastPredictions = []; // Cache to prevent flickering

// Reuse hidden canvas for motion detection to avoid GC lag
const motionCanvas = document.createElement('canvas');
motionCanvas.width = 160;
motionCanvas.height = 120;
const mCtx = motionCanvas.getContext('2d', { willReadFrequently: true });

// 1. Optimize TensorFlow.js execution
async function initTF() {
    try {
        await tf.setBackend('webgl');
        // Enable some optimizations
        tf.env().set('WEBGL_FORCE_F16_TEXTURES', true);
        tf.env().set('WEBGL_PACK', true);
        console.log('Using GPU (WebGL) for AI with optimizations');
    } catch (e) {
        await tf.setBackend('cpu');
        console.log('Using CPU for AI');
    }
}

// 2. Pro Siren Logic
function startSiren() {
    if (isSirenPlaying) return;
    try {
        if (!audioCtx) audioCtx = new (window.AudioContext || window.webkitAudioContext)();
        if (audioCtx.state === 'suspended') audioCtx.resume();

        oscillator = audioCtx.createOscillator();
        const gainNode = audioCtx.createGain();
        oscillator.type = 'sawtooth';
        oscillator.frequency.setValueAtTime(400, audioCtx.currentTime);

        const loop = () => {
            if (!isSirenPlaying) return;
            const now = audioCtx.currentTime;
            oscillator.frequency.exponentialRampToValueAtTime(1200, now + 0.3);
            oscillator.frequency.exponentialRampToValueAtTime(400, now + 0.6);
            setTimeout(loop, 600);
        };
        loop();

        gainNode.gain.setValueAtTime(0.08, audioCtx.currentTime);
        oscillator.connect(gainNode);
        gainNode.connect(audioCtx.destination);
        oscillator.start();
        isSirenPlaying = true;
    } catch (e) { console.warn(e); }
}

function stopSiren() {
    if (oscillator && isSirenPlaying) {
        oscillator.stop();
        oscillator.disconnect();
        isSirenPlaying = false;
    }
}

// 3. Ultra-Fast Camera Start with dynamic settings
async function setupCamera() {
    try {
        const constraints = {
            video: {
                facingMode: 'user',
                width: 480, // Lower resolution for faster startup and AI
                height: 360,
                frameRate: { ideal: 30 }
            }
        };
        const stream = await navigator.mediaDevices.getUserMedia(constraints);
        video.srcObject = stream;

        // Immediate UI feedback
        video.play();

        return new Promise(resolve => {
            video.onloadeddata = () => {
                canvas.width = video.videoWidth;
                canvas.height = video.videoHeight;
                resolve();
            };
        });
    } catch (e) {
        console.error(e);
        alert("Camera Delay/Error. Check permissions.");
    }
}

// 4. Enhanced AI Loop - Faster and more sensitive
async function detectionLoop(now) {
    if (!isDetecting) return;

    // Control frame rate of detection
    if (now - lastDetectTime < DETECT_INTERVAL) {
        requestAnimationFrame(detectionLoop);
        return;
    }
    lastDetectTime = now;

    try {
        // Visual UI bit: Clear the canvas for high-speed feel
        ctx.clearRect(0, 0, canvas.width, canvas.height);

        // Detect Motion with smoothing
        const currentFrameData = getFrameData();
        if (prevFrameData) {
            const diff = calculateMotion(currentFrameData, prevFrameData);
            const isMovingNow = diff > motionThreshold;

            // Motion Buffer: Stay in 'MOVING' state for 5 frames after motion stops
            if (isMovingNow) {
                motionBuffer = 5;
                hasMotion = true;
            } else {
                motionBuffer = Math.max(0, motionBuffer - 1);
                hasMotion = motionBuffer > 0;
            }
        }
        prevFrameData = currentFrameData;

        // UI Feedback for motion
        if (hasMotion) {
            motionState.textContent = 'MOVING';
            motionState.classList.add('detecting');
        } else {
            motionState.textContent = 'STABLE';
            motionState.classList.remove('detecting');
        }

        let phoneFound = false;
        forceAICheck++;

        // Run AI Only if strictly needed (Motion OR Timer OR currently see something)
        if (hasMotion || phoneFrameCount > 0 || forceAICheck >= 3) {
            forceAICheck = 0;
            const predictions = await model.detect(video, 2, 0.40);
            // Update cache only with confident phone detections
            const currentPhones = predictions.filter(p => p.class === 'cell phone' && p.score > 0.50);
            if (currentPhones.length > 0) {
                lastPredictions = currentPhones;
            } else if (!hasMotion) {
                // If strictly no motion and AI found nothing, clear cache
                lastPredictions = [];
            }
        }

        // Draw last known valid predictions (Persistence prevents flickering)
        lastPredictions.forEach(p => {
            phoneFound = true;
            ctx.strokeStyle = '#ff1111';
            ctx.lineWidth = 5;
            ctx.beginPath();
            ctx.roundRect(...p.bbox, 8);
            ctx.stroke();

            ctx.fillStyle = '#ff1111';
            ctx.font = 'bold 18px Outfit';
            ctx.fillText(`🚨 PHONE DETECTED`, p.bbox[0], p.bbox[1] - 10);
        });

        // Response Logic with better smoothing
        if (phoneFound) {
            phoneFrameCount = Math.min(15, phoneFrameCount + 3);
        } else {
            phoneFrameCount = Math.max(0, phoneFrameCount - 1);
        }

        // Trigger ONLY if detection is consistent for multiple frames (prevents false flickers)
        if (phoneFrameCount >= 6) {
            warningOverlay.classList.remove('hidden');
            startSiren();
        } else if (phoneFrameCount === 0) {
            warningOverlay.classList.add('hidden');
            stopSiren();
        }
    } catch (e) {
        console.warn("Detection Error:", e);
    }

    if (isDetecting) {
        requestAnimationFrame(detectionLoop);
    }
}

// 5. Lightweight Motion Detection Logic
function getFrameData() {
    mCtx.drawImage(video, 0, 0, 160, 120);
    return mCtx.getImageData(0, 0, 160, 120).data;
}

function calculateMotion(data1, data2) {
    let diff = 0;
    for (let i = 0; i < data1.length; i += 4) {
        // Compare grayscale intensity
        const avg1 = (data1[i] + data1[i + 1] + data1[i + 2]) / 3;
        const avg2 = (data2[i] + data2[i + 1] + data2[i + 2]) / 3;
        diff += Math.abs(avg1 - avg2);
    }
    return diff;
}

// 5. Initialize Everything
async function initApp() {
    statusBadge.textContent = 'Optimizing AI Engine...';
    await initTF();
    try {
        // 'lite_mobilenet_v2' is significantly faster than 'mobilenet_v2'
        model = await cocoSsd.load({ base: 'lite_mobilenet_v2' });
        statusBadge.textContent = 'System Secured';
        statusBadge.style.backgroundColor = 'rgba(16, 185, 129, 0.4)';
        startBtn.style.opacity = '1';
        startBtn.disabled = false;
    } catch (e) {
        statusBadge.textContent = 'Hardware Not Supported';
        console.error(e);
    }
}

startBtn.addEventListener('click', async () => {
    if (!isDetecting) {
        // Pre-warm audio early
        if (!audioCtx) audioCtx = new (window.AudioContext || window.webkitAudioContext)();
        if (audioCtx.state === 'suspended') audioCtx.resume();

        statusBadge.textContent = 'Activating Camera...';
        await setupCamera();
        isDetecting = true;
        phoneFrameCount = 0;
        startBtn.textContent = 'Stop Security';
        startBtn.className = 'primary-btn active-state';
        detectionState.innerHTML = '<span class="live-pulse"></span> MONITORING';
        detectionState.style.color = '#10b981';
        statusBadge.textContent = 'Shield Active';
        requestAnimationFrame(detectionLoop);
    } else {
        isDetecting = false;
        stopSiren();
        if (video.srcObject) video.srcObject.getTracks().forEach(t => t.stop());
        video.srcObject = null;
        startBtn.textContent = 'Start Camera';
        startBtn.className = 'primary-btn';
        detectionState.textContent = 'OFFLINE';
        detectionState.style.color = 'var(--text-dim)';
        motionState.textContent = 'IDLE';
        motionState.classList.remove('detecting');
        warningOverlay.classList.add('hidden');
        statusBadge.textContent = 'System Ready';
        lastPredictions = []; // Clear cache
        phoneFrameCount = 0; // Reset counter
        ctx.clearRect(0, 0, canvas.width, canvas.height);
    }
});

initApp();

