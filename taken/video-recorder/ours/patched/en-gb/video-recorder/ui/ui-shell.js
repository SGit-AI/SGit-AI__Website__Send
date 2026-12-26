/**
 * ui-shell.js
 * Main layout orchestrator — sg-layout row split (Controls | Preview/Recordings)
 * with infographic-style collapsible JS API dev panel and footer bar.
 *
 * Layout:
 *   #layout-wrap (flex column)
 *     toolArea   (flex:1) — inner sg-layout
 *       s-controls stack: "🎙 Recording" tab
 *       s-preview  stack: "Preview" tab + per-recording tabs (added on RECORD_STOP)
 *     devPanel   (0 → 280px) — tabs: Explorer | Console | Manifest | Skills
 *     footerBar  (fixed) — icon, name, version, status, deps; click to toggle devPanel
 *
 * @module ui-shell
 */

import { SGL_EVENTS }      from '/core/sg-layout/v0.1.0/sg-layout-events.js';
import { SGA_RECORDER }    from '../api/recorder-events.js';
import { initControls }    from './ui-controls.js';
import { initRecordingTab } from './ui-recording-tab.js';

// Side-effect imports — register custom elements before use
import '/core/sg-layout/v0.1.0/sg-layout.js';
import { fragment } from 'recorder/markup.js';          // our change (#416, round 118): no developer panels
import { unsaved, askDiscard } from 'recorder/ui-recording-tab.js';          // our change (#483)
import '/components/sg-audio-viz/v0/v0.1/v0.1.0/sg-audio-viz.js';

let _recCount = 0;
const WIDE = matchMedia('(min-width: 1100px)'), NARROW_SIZES = [0.68, 0.32];          // our change (#478): side by side only where the controls get room
function _foldControls(layout, fold) { const s = layout._findNodeById(layout._tree, 's-controls'); if (s && layout._collapsedStacks.has('s-controls') !== fold) layout._toggleCollapse(s) }          // our change (#480): on a phone the result takes the room

/**
 * @param {import('../api/recorder-state.js').RecordingState}  state
 * @param {import('../api/recorder-state.js').RecordingConfig} config
 * @param {object}   api   SgToolApi instance
 * @param {Function} emit
 */
export async function init(state, config, api, emit) {
    const wrap = document.getElementById('layout-wrap');
    if (!wrap) return;
    wrap.style.cssText = 'display:flex;flex-direction:column;height:100%;overflow:hidden;';

    // ── Tool area ─────────────────────────────────────────────────────────────
    const toolArea = document.createElement('div');
    toolArea.style.cssText = 'flex:1;min-height:0;overflow:hidden;';
    wrap.appendChild(toolArea);

    // ── Inner sg-layout: Controls | Preview/Recordings ────────────────────────
    const layout = document.createElement('sg-layout');
    layout.style.cssText = 'width:100%;height:100%;display:block;';
    toolArea.appendChild(layout);

    const layoutReady = new Promise(r => layout.events.on(SGL_EVENTS.LAYOUT_READY, r));
    layout.setLayout({
        type: WIDE.matches ? 'row' : 'column', id: 'root', sizes: WIDE.matches ? [0.33, 0.67] : NARROW_SIZES,          // our change (#478): stacked on a narrow screen
        children: [
            {
                type: 'stack', id: 's-controls', activeTab: 0,
                tabs: [{ type: 'tab', id: 't-controls', title: '🎙 Recording', tag: 'div', locked: true, closable: false }],
            },
            {
                type: 'stack', id: 's-preview', activeTab: 0,
                tabs: [{ type: 'tab', id: 't-preview', title: 'Preview', tag: 'div', locked: false, closable: false }],
            },
        ],
    });

    await layoutReady;
    WIDE.addEventListener('change', () => {          // our change (#478): after a rotation, side by side or stacked again, with the same panels
        const t = layout._tree; if (!t || t.children?.length !== 2) return
        if (WIDE.matches) layout._collapsedStacks.delete('s-controls');          // our change (#480): side by side, both are shown
        t.type = WIDE.matches ? 'row' : 'column'; t.sizes = WIDE.matches ? [0.33, 0.67] : NARROW_SIZES; layout._renderTree(); layout._mountAllTabs()
    });
    const closeTab = layout._closeTab.bind(layout);          // our change (#483): a clip that is not saved is not thrown away without asking; after the last clip, Recording opens at Start
    layout._closeTab = async (stack, tab) => {
        if (tab.el && unsaved.has(tab.el) && !await askDiscard(tab.title || 'this clip')) return;
        unsaved.delete(tab.el); closeTab(stack, tab);
        if (!layout._findNodeById(layout._tree, 's-preview')?.tabs?.some(t => t.id !== 't-preview')) { _foldControls(layout, false); layout.focusPanel('t-controls'); controlsEl?.querySelector('#btn-record')?.focus() }
    };

    const controlsEl = layout.getPanelElement('t-controls');
    const previewEl  = layout.getPanelElement('t-preview');

    // ── Mount controls in left tab ─────────────────────────────────────────────
    if (controlsEl) {
        controlsEl.style.cssText = 'height:100%;overflow-y:auto;';
        initControls(controlsEl, state, config, api, emit);
    }

    // ── Preview tab: live camera/screen feed + viz animation ─────────────────
    let _vizEl = null;
    if (previewEl) {
        const { vizProvider, vizEl } = _initPreviewTab(previewEl, state, config, layout);
        config.vizProvider = vizProvider;
        _vizEl = vizEl;
    }

    // ── On RECORD_STOP: add a recording tab to s-preview ─────────────────────
    window.addEventListener(SGA_RECORDER.RECORD_STOP, (e) => {
        const { durationMs, sizeBytes } = e.detail;

        // Snapshot blobs before reset can clear them
        const capturedBlob  = state.blob;
        const capturedBlobs = { ...state.blobs };
        const vizWasHidden  = _vizEl?.wasHidden ?? false;

        _recCount++;
        const name = config.recordingName.trim() || `Recording ${_recCount}`;

        const tabId = layout.addTabToStack('s-preview', {
            tag:      'div',
            title:    name,
            closable: true,
            locked:   false,
        }, true);

        if (tabId) {
            const tabEl = layout.getPanelElement(tabId);
            if (tabEl) {
                tabEl.style.cssText = 'height:100%;overflow:hidden;';
                const onRegenerate = (capturedBlob && vizWasHidden)
                    ? (mode, speed = 1) => _reRenderViz(capturedBlob, mode, config.fps || 30, speed)
                    : null;
                initRecordingTab(tabEl, capturedBlob, capturedBlobs, durationMs, sizeBytes, name, {
                    vizWasHidden,
                    vizMode:     config.vizMode     || 'smooth-eq',
                    audioSource: config.audioSource || 'mic',
                    onRegenerate,
                    back: () => { _foldControls(layout, false); layout.focusPanel('t-controls'); controlsEl?.querySelector('#btn-record')?.focus() },          // our change (#480)
                });
                if (!WIDE.matches) _foldControls(layout, true);          // our change (#480): on a phone, after Stop the recording takes the room
            }
        }
    });

    // our change (#416, round 118): no developer panel, no footer, no manifest fetched
}

// ── Preview tab setup ─────────────────────────────────────────────────────────

function _initPreviewTab(el, state, config, layout) {
    el.style.cssText = 'height:100%;overflow:hidden;background:var(--rec-bg,#0a0a18);position:relative;';

    // Placeholder
    const placeholder = document.createElement('div');
    placeholder.className = 'preview-placeholder';
    placeholder.replaceChildren(fragment(`
        <span class="preview-placeholder__icon">🎬</span>
        <span>Select a mode and click Preview or Start Recording</span>
    `));          // our change (#416, round 118)
    el.appendChild(placeholder);

    // Camera preview video (before recording)
    const pregameVideo = document.createElement('video');
    pregameVideo.className = 'preview-video';
    pregameVideo.autoplay = true;
    pregameVideo.muted    = true;
    pregameVideo.setAttribute('playsinline', '');
    pregameVideo.style.display = 'none';
    el.appendChild(pregameVideo);

    const pregameBadge = document.createElement('div');
    pregameBadge.className = 'preview-live__badge preview-live__badge--preview';
    pregameBadge.textContent = 'PREVIEW';
    pregameBadge.style.display = 'none';
    el.appendChild(pregameBadge);

    // Live recording video (camera / screen modes)
    const liveVideo = document.createElement('video');
    liveVideo.className = 'preview-video';
    liveVideo.autoplay = true;
    liveVideo.muted    = true;
    liveVideo.setAttribute('playsinline', '');
    liveVideo.style.display = 'none';
    el.appendChild(liveVideo);

    const liveBadge = document.createElement('div');
    liveBadge.className = 'preview-live__badge';
    liveBadge.textContent = 'LIVE';
    liveBadge.style.display = 'none';
    el.appendChild(liveBadge);

    // Viz animation panel (viz+audio and screen+viz+audio modes)
    const vizWrap = document.createElement('div');
    vizWrap.style.cssText = 'position:absolute;inset:0;display:none;';
    el.appendChild(vizWrap);

    const vizEl = document.createElement('sg-audio-viz');
    vizEl.setAttribute('mode', 'smooth-eq');
    vizEl.style.cssText = 'display:block;width:100%;height:100%;';
    vizWrap.appendChild(vizEl);

    const vizBadge = document.createElement('div');
    vizBadge.className = 'preview-live__badge';
    vizBadge.textContent = '● VIZ REC';
    vizBadge.style.cssText = 'display:none;background:#6366f1;';
    el.appendChild(vizBadge);

    // Camera PiP overlay for screen+camera recording modes
    const camPip = document.createElement('video');
    camPip.autoplay = true;
    camPip.muted    = true;
    camPip.setAttribute('playsinline', '');
    camPip.style.cssText = [
        'position:absolute', 'bottom:16px', 'right:16px',
        'width:200px', 'border-radius:8px', 'display:none',
        'border:2px solid rgba(255,255,255,0.18)', 'background:#000',
    ].join(';');
    el.appendChild(camPip);

    // ── Infographic-layout preview: a 9:16 frame approximating the composited output ──
    // Fed by the RAW screen + camera tracks (safe with multiple sinks), NOT the
    // recorder's canvas-capture track — sharing that track with a <video> can
    // intermittently starve the MediaRecorder. Proportions mirror merge-infographic:
    // title, screen (shrink-wrapped to its own aspect via width:100% + height:auto),
    // and camera stack with small gaps and centre vertically as one block — so the
    // user can see the framing and resize their tall tab to fill the frame.
    const igFrame = document.createElement('div');
    igFrame.style.cssText = 'position:absolute;inset:0;display:none;align-items:center;justify-content:center;padding:12px;box-sizing:border-box;';
    const igBox = document.createElement('div');
    igBox.style.cssText = [
        'aspect-ratio:1080/1920', 'height:100%', 'max-width:100%',
        'display:flex', 'flex-direction:column', 'justify-content:center',
        'gap:1.2%', 'padding:1.8%',
        'box-sizing:border-box', 'background:#0a0a18',
        'border:1px solid rgba(59,130,246,0.35)', 'border-radius:10px', 'overflow:hidden',
    ].join(';');
    const igTitle = document.createElement('div');   // natural height; centres with the block
    igTitle.style.cssText = 'flex:0 0 auto;max-height:14%;overflow:hidden;display:flex;align-items:center;justify-content:center;text-align:center;color:#f1f5f9;font-weight:700;font-size:15px;line-height:1.25;padding:0 4px;font-family:system-ui,sans-serif;';
    const igScreen = document.createElement('video');
    igScreen.autoplay = true; igScreen.muted = true; igScreen.setAttribute('playsinline', '');
    // width:100% + height:auto shrink-wraps the element to the video's intrinsic aspect
    // (once metadata loads); flex-shrink + object-fit:contain handle very tall sources.
    igScreen.style.cssText = 'flex:0 1 auto;min-height:0;width:100%;height:auto;object-fit:contain;background:#05050f;border:1px solid rgba(59,130,246,0.35);border-radius:8px;';
    const igCamWrap = document.createElement('div');  // centred camera row at the bottom
    igCamWrap.style.cssText = 'flex:0 0 auto;height:15.6%;display:flex;align-items:center;justify-content:center;';
    const igCam = document.createElement('video');
    igCam.autoplay = true; igCam.muted = true; igCam.setAttribute('playsinline', '');
    igCam.style.cssText = 'height:100%;aspect-ratio:16/9;object-fit:cover;background:#05050f;border:2px solid #3b82f6;border-radius:8px;';
    igCamWrap.appendChild(igCam);
    igBox.appendChild(igTitle); igBox.appendChild(igScreen); igBox.appendChild(igCamWrap);
    igFrame.appendChild(igBox);

    const igBadge = document.createElement('div');
    igBadge.className = 'preview-live__badge';
    igBadge.textContent = '● INFOGRAPHIC';
    igBadge.style.cssText = 'display:none;background:#3b82f6;';
    igFrame.appendChild(igBadge);
    el.appendChild(igFrame);

    function _showOnly(which) {
        placeholder.style.display  = which === 'placeholder' ? 'flex'  : 'none';
        pregameVideo.style.display = which === 'pregame'     ? 'block' : 'none';
        pregameBadge.style.display = which === 'pregame'     ? 'block' : 'none';
        liveVideo.style.display    = which === 'live'        ? 'block' : 'none';
        liveBadge.style.display    = which === 'live'        ? 'block' : 'none';
        // Reset viz to full-screen; callers set PiP styles explicitly after
        vizWrap.style.cssText = which === 'viz'
            ? 'position:absolute;inset:0;display:block;'
            : 'position:absolute;inset:0;display:none;';
        vizBadge.style.display = which === 'viz' ? 'block' : 'none';
        camPip.style.display   = 'none';
        igFrame.style.display  = which === 'infographic' ? 'flex' : 'none';
        igBadge.style.display  = which === 'infographic' ? 'block' : 'none';
    }

    _showOnly('placeholder');

    window.addEventListener(SGA_RECORDER.PREVIEW_START, (e) => {
        const { stream, hasVideo } = e.detail ?? {};
        if (stream && hasVideo) {
            pregameVideo.srcObject = stream;
            pregameVideo.play().catch(() => {});
            _showOnly('pregame');
        } else {
            _showOnly('placeholder');
        }
    });

    window.addEventListener(SGA_RECORDER.PREVIEW_STOP, () => {
        pregameVideo.srcObject = null;
        _showOnly('placeholder');
    });

    window.addEventListener(SGA_RECORDER.RECORD_START, () => {
        pregameVideo.srcObject = null;
        layout.focusPanel('t-preview');

        const mode = config.mode;

        if (mode === 'viz+audio') {
            // Viz fullscreen — already started by vizProvider.start()
            _showOnly('viz');

        } else if (mode === 'screen+viz+audio') {
            // Screen main view + viz as PiP in bottom-right corner
            liveVideo.srcObject = state.stream;
            liveVideo.play().catch(() => {});
            _showOnly('live');
            vizWrap.style.cssText = [
                'position:absolute', 'bottom:16px', 'right:16px',
                'width:200px', 'height:112px', 'display:block',
                'border-radius:8px', 'overflow:hidden',
                'border:2px solid rgba(255,255,255,0.18)',
            ].join(';');
            vizBadge.style.display = 'block';

        } else if (mode.includes('screen') && mode.includes('camera') && config.layout === 'infographic') {
            // Infographic layout: 9:16 framed preview from the RAW screen + camera so
            // the user sees how their tall tab fills the frame and can resize it.
            igScreen.srcObject = state.stream;                 // shared screen/tab
            igScreen.play().catch(() => {});
            const camStreamIg = state.streams?.camera;
            if (camStreamIg) { igCam.srcObject = camStreamIg; igCam.play().catch(() => {}); }
            igTitle.textContent = config.recordingName?.trim() || '';
            _showOnly('infographic');

        } else if (mode.includes('screen') && mode.includes('camera')) {
            // Screen main view + camera PiP in bottom-right corner
            liveVideo.srcObject = state.stream;
            liveVideo.play().catch(() => {});
            _showOnly('live');
            const camStream = state.streams?.camera;
            if (camStream) {
                camPip.srcObject = camStream;
                camPip.play().catch(() => {});
                camPip.style.display = 'block';
            }

        } else {
            const hasVideo = state.stream?.getVideoTracks().length > 0;
            if (hasVideo) {
                liveVideo.srcObject = state.stream;
                liveVideo.play().catch(() => {});
                _showOnly('live');
            } else {
                _showOnly('placeholder');
            }
        }
    });

    window.addEventListener(SGA_RECORDER.RECORD_STOP, () => {
        liveVideo.srcObject = null;
        camPip.srcObject    = null;
        igScreen.srcObject  = null;
        igCam.srcObject     = null;
        _showOnly('placeholder');
    });

    window.addEventListener(SGA_RECORDER.RESET, () => {
        liveVideo.srcObject    = null;
        pregameVideo.srcObject = null;
        camPip.srcObject       = null;
        igScreen.srcObject     = null;
        igCam.srcObject        = null;
        _showOnly('placeholder');
    });

    // ── vizProvider — called by recorder-pipeline for viz modes ──────────────
    const vizProvider = {
        async start(micStream, fps) {
            // Focus preview tab so the panel is visible before we size the canvas
            layout.focusPanel('t-preview');
            // Show vizWrap full-size so canvas gets real layout dimensions
            vizWrap.style.cssText = 'position:absolute;inset:0;display:block;';
            await vizEl.whenReady();
            vizEl.setMode(config.vizMode || 'smooth-eq');
            await vizEl.setSource(micStream);
            vizEl.start();
            // Two rAFs: first lets the tab switch reflow, second ensures
            // ResizeObserver has fired and canvas dimensions are correct
            await new Promise(r => requestAnimationFrame(() => requestAnimationFrame(r)));

            // Guard: canvas stays 0×0 if the layout tab-switch animation hasn't
            // settled yet. One extra tick is enough for ResizeObserver to fire.
            const canvas = vizEl.shadowRoot?.querySelector('canvas') ?? vizEl.querySelector('canvas');
            if (canvas && (canvas.width < 2 || canvas.height < 2)) {
                await new Promise(r => setTimeout(r, 100));
            }

            return vizEl.captureStream(fps);
        },
        stop() {
            vizEl.stop();
            vizWrap.style.cssText = 'position:absolute;inset:0;display:none;';
        },
    };

    return { vizProvider, vizEl };
}

// ── Utilities ─────────────────────────────────────────────────────────────────

function _withTimeout(promise, ms, label) {
    return Promise.race([
        promise,
        new Promise((_, reject) =>
            setTimeout(() => reject(new Error(`${label} timed out after ${ms}ms`)), ms)
        ),
    ]);
}

// ── Viz post-processing: re-render visualisation from a recorded blob ─────────
//
// Creates a temporary off-screen sg-audio-viz, plays the recorded blob through
// it silently, and captures the canvas + audio into a new combined blob.
// Called after RECORD_STOP when vizEl.wasHidden was true.
//
// The AnalyserNode is a passthrough — audio in keepAliveDest.stream is
// identical to the source, so no quality is lost beyond what the original
// MediaRecorder encoding already introduced.

async function _reRenderViz(recordedBlob, mode, fps = 30, speed = 1) {
    const W = 1280, H = 720;

    // 1. Create temporary off-screen viz element
    const wrapEl = document.createElement('div');
    wrapEl.style.cssText = `position:fixed;left:-${W + 10}px;top:0;width:${W}px;height:${H}px;pointer-events:none;overflow:hidden;`;
    const tempViz = document.createElement('sg-audio-viz');
    tempViz.style.cssText = 'display:block;width:100%;height:100%;';
    wrapEl.appendChild(tempViz);
    document.body.appendChild(wrapEl);

    try {
        await tempViz.whenReady();

        // 2. Create video element to play the recorded blob
        const videoEl = document.createElement('video');
        videoEl.preload = 'auto';
        videoEl.muted   = false;  // audio needed — AudioContext will route it
        const objUrl = URL.createObjectURL(recordedBlob);
        videoEl.src = objUrl;

        await new Promise((res, rej) => {
            videoEl.addEventListener('loadedmetadata', res, { once: true });
            videoEl.addEventListener('error', rej, { once: true });
            videoEl.load();
        });

        // 3. Connect audio through viz analyser; start render loop
        tempViz.setMode(mode);
        await tempViz.setSource(videoEl);
        tempViz.start();

        // Two rAFs so canvas dimensions sync before captureStream
        await new Promise(r => requestAnimationFrame(() => requestAnimationFrame(r)));

        // 4. Build output stream.
        // At speed > 1× the audio is pitch-shifted (chipmunk) so we drop it — viz
        // only. The original Audio download has the clean track.
        // At 1× we include audio — analyser passthrough is bit-identical to source.
        const vizVideoTrack = tempViz.captureStream(fps).getVideoTracks()[0];
        const audioTrack    = speed === 1 ? tempViz.getAudioCaptureStream()?.getAudioTracks()[0] : null;
        const combined      = new MediaStream([vizVideoTrack, audioTrack].filter(Boolean));

        const mimeType = MediaRecorder.isTypeSupported('video/webm;codecs=vp8,opus')
            ? 'video/webm;codecs=vp8,opus' : 'video/webm';
        const chunks   = [];
        const recorder = new MediaRecorder(combined, { mimeType });
        recorder.ondataavailable = e => e.data.size && chunks.push(e.data);
        recorder.start();

        // 5. Play at requested speed, wait for end, collect blob.
        // Timeout = 2× real-time duration capped at 30 min — covers the longest
        // reasonable recording even at 1× speed.
        const durationSecs  = videoEl.duration || 0;
        const regenTimeoutMs = Math.min(Math.max(durationSecs * 2 * 1000, 30_000), 30 * 60_000);

        videoEl.playbackRate = speed;
        await videoEl.play();

        return await _withTimeout(
            new Promise((resolve, reject) => {
                videoEl.addEventListener('ended', () => {
                    tempViz.stop();
                    recorder.stop();
                }, { once: true });
                videoEl.addEventListener('error', reject, { once: true });
                recorder.addEventListener('stop', () => {
                    URL.revokeObjectURL(objUrl);
                    resolve(new Blob(chunks, { type: mimeType }));
                }, { once: true });
            }),
            regenTimeoutMs,
            'viz regen'
        );

    } finally {
        document.body.removeChild(wrapEl);
    }
}

// ── Skills panel ──────────────────────────────────────────────────────────────

// our change (#416, round 118): no skills panel
