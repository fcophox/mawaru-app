import '@fontsource/sansation/300.css';
import '@fontsource/sansation/400.css';
import '@fontsource/sansation/700.css';
import './theme.css';
import './styles.css';
import './ui/theme-toggle.js';
import { state, $ } from './state.js';
import { renderer, scene, rig, camera } from './core/scene.js';
import { loadPresets } from './core/presets.js';
import * as THREE from 'three';
import { apply } from './core/animation.js';
import { frameRig } from './core/framing.js';
import { devices, selectDevice, selectedDevice, initDevices } from './ui/devices.js';
import { initLook, updateShadowCatcher } from './ui/look.js';
import { initFrame } from './ui/frame.js';
import { initTransform, syncFields, editViewEl } from './ui/transform.js';
import { initCameraControls } from './ui/camera-controls.js';
import { initTimeline, setPreset, seekTo, updatePlayhead, renderTimeline } from './ui/timeline.js';
import { initMedia, syncVideoPreview } from './ui/media.js';
import { initProject, startProject, newProject, snapshot, loadProject, projectFile, historyInfo } from './ui/project.js';
import { initSplash, showSplash, importModel } from './ui/splash.js';
import { initScenes, switchScene } from './ui/scenes.js';
import { registerLocalModels } from './core/local-models.js';
import { registerUserModels } from './core/user-models.js';
import { initTabs } from './ui/tabs.js';
import { initConfigs } from './ui/configs.js';
import { initExport, exportVideo, exportPNG, exportPNGSequence } from './export/exporter.js';

// Boot order matters: modules only declare things on import; DOM wiring happens here.
await registerLocalModels();       // models from local-models/ (only on this machine, if converted)
await registerUserModels();        // .glb models imported from the app (IndexedDB)
await loadPresets();               // camera presets, if imported locally (npm run presets)
initTabs();
initLook();
initFrame();
initTransform();
initCameraControls();
initTimeline();
initMedia();
initDevices();
initExport();
initProject();
initSplash();
initScenes(showSplash);
initConfigs();
// The canvas starts empty: nothing loads until a device is picked on the start screen
Object.assign(state, { keyframes: [{ t: 0, q: new THREE.Quaternion(), p: new THREE.Vector3(0, 0, 30), ease: 'mawaru', devices: {} }],
  duration: 4, selected: 0, playing: false });
renderTimeline();
selectDevice(0);
startProject();
showSplash();

// Live preview loop: advances the timeline clock and renders the shot
const IDENTITY = new THREE.Quaternion();
let lastNow = performance.now();
renderer.setAnimationLoop(now => {
  const dt = (now - lastNow) / 1000; lastNow = now;
  if (state.exporting) return;
  if (state.playing) {
    state.currentTime += dt;
    if (state.currentTime > state.duration) {
      if ($('loop').checked) state.currentTime = 0; else { state.currentTime = state.duration; state.playing = false; }
    }
  }
  if (!state.viewDirty) apply(state.currentTime);
  if (editViewEl.checked && selectedDevice()) {   // neutral front camera that frames the selected device, gizmo centred
    rig.quaternion.identity(); camera.quaternion.identity();
    camera.position.copy(frameRig([selectedDevice().group], IDENTITY, { margin: 1.3 }));
  }
  if (selectedDevice()?.animated && !state.viewDirty) syncFields();
  updateShadowCatcher();
  syncVideoPreview();
  updatePlayhead();
  renderer.render(scene, camera);
});

// Console / automation hooks (used by the browser tests)
Object.assign(window, {
  seek: s => { state.playing = false; seekTo(s); },
  setPreset, newProject, showSplash, switchScene, importModel,
  timeline: { get keyframes(){ return state.keyframes; }, get duration(){ return state.duration; }, get currentTime(){ return state.currentTime; } },
  project: { snapshot, loadProject, projectFile, devices, get screenVideo(){ return selectedDevice()?.video?.el; }, get history(){ return historyInfo(); } },
  exportVideo, exportPNG, exportPNGSequence,
});
