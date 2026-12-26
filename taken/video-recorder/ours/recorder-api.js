/* recorder-api.js: ours, in place of their en-gb/video-recorder/api/recorder-api.js (Issues__Send #416, security round 118). The same calls for the
 * controls, with these differences:
 *   - no control API on window: SgToolApi and its registry are not loaded, and the controls get a plain object
 *   - no upload, no token and no hand-off to other tools: a recording is saved, and nothing is sent (ui-recording-tab.js)
 *   - the page does not run inside a frame
 *   - pagehide stops every track and recorder. Not visibilitychange: recording another tab is the point of the tool
 *   - who leaves the page while it records, or with a recording that is not saved, is asked first (beforeunload) */
import { config, state, startPipeline, stopPipeline, pausePipeline, resumePipeline, startPreview, stopPreview, resetPipeline } from '/core/sg-recorder/v0/v0.1/v0.1.0/recorder-pipeline.js'
import { init as initShell } from 'recorder/patched/en-gb/video-recorder/ui/ui-shell.js'
import { unsaved } from 'recorder/ui-recording-tab.js'
import '/components/sg-recording-size/v0/v0.1/v0.1.0/sg-recording-size.js'          // their manifest loader loaded these two; we import them
import '/components/sg-video-player/v0/v0.1/v0.1.0/sg-video-player.js'

const emit = (name, detail = {}) => window.dispatchEvent(new CustomEvent(name, { detail }))
const api = Object.freeze({
    startPreview: async () => { await startPreview(); return {} },
    stopPreview: () => { stopPreview(); return {} },
    startRecording: async ({ format } = {}) => { if (format) config.format = format; await startPipeline(); return {} },
    stopRecording: () => stopPipeline(),
    pauseRecording: () => { pausePipeline(); return {} },
    resumeRecording: () => { resumePipeline(); return {} },
    newRecording: () => { resetPipeline(); return {} },
})

/** Every track that this page holds, and every recorder: stopped. */
export function stopEverything() {
    try { if (state.mediaRecorder && state.mediaRecorder.state !== 'inactive') state.mediaRecorder.stop() } catch {}
    try { if (state.status === 'recording' || state.status === 'paused') stopPipeline().catch(() => {}) } catch {}
    try { stopPreview() } catch {}
    for (const stream of [state.stream, state.previewStream, ...Object.values(state.streams ?? {})]) for (const track of stream?.getTracks?.() ?? []) track.stop()
}

if (window.top !== window) document.body.replaceChildren(Object.assign(document.createElement('p'), { className: 'vr-from', textContent: 'The recorder does not work inside another page. Open it on its own.' }))
else {
    window.addEventListener('pagehide', stopEverything)
    window.addEventListener('beforeunload', e => { if (state.status === 'recording' || state.status === 'paused' || [...unsaved].some(el => el.isConnected)) { e.preventDefault(); e.returnValue = '' } })          // a closed tab is a recording let go
    await initShell(state, config, api, emit)
}
