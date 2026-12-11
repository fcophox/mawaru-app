import { $ } from '../state.js';
import { listConfigs, putConfig, deleteConfig, newConfigId } from '../core/configs-store.js';
import { captureConfiguration, applyConfiguration } from './project.js';
import { captureThumb } from './scenes.js';

// ---- «Guardadas» tab: name the current configuration, list the saved ones, apply one in a click ----
let configs = [];
let busy = false;
const nameInput = $('cfgName'), saveBtn = $('cfgSave'), list = $('cfgList'), statusEl = $('cfgStatus');
const status = msg => { statusEl.textContent = msg; };
const findByName = name => configs.find(c => c.name.toLocaleLowerCase() === name.toLocaleLowerCase());

function meta(c){
  const n = c.config.devices.length, kfs = c.config.timeline.keyframes.length;
  return [n === 0 ? 'Sin dispositivos' : n === 1 ? '1 dispositivo' : `${n} dispositivos`,
    c.config.format, kfs > 1 ? `animada · ${c.config.timeline.duration} s` : 'fija'].join(' · ');
}

function suggestName(){
  let i = configs.length + 1;
  while (findByName(`Configuración ${i}`)) i++;
  return `Configuración ${i}`;
}

async function refresh(){
  try { configs = await listConfigs(); }
  catch (err) { configs = []; status('Las configuraciones no están disponibles en este navegador.'); console.warn(err); }
  render();
}

function render(){
  list.replaceChildren();
  $('cfgEmpty').hidden = configs.length > 0;
  nameInput.placeholder = suggestName();
  for (const c of configs) {
    const li = document.createElement('li');
    li.className = 'cfg-item';
    li.innerHTML = `<button class="cfg-apply" title="Aplicar a lo que tienes cargado">
        <span class="cfg-thumb"><img alt=""></span>
        <span class="cfg-text"><b class="cfg-name"></b><span class="muted cfg-meta"></span></span>
      </button>
      <div class="cfg-actions">
        <button class="icon-btn cfg-rename" aria-label="Renombrar" title="Renombrar"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M12 20h9"/><path d="M16.5 3.5a2.1 2.1 0 0 1 3 3L7 19l-4 1 1-4z"/></svg></button>
        <button class="icon-btn cfg-delete" aria-label="Eliminar" title="Eliminar"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M3 6h18"/><path d="M8 6V4h8v2"/><path d="M19 6l-1 14H6L5 6"/></svg></button>
      </div>`;
    const img = li.querySelector('img');
    if (c.thumb) img.src = c.thumb; else img.remove();
    li.querySelector('.cfg-name').textContent = c.name;
    li.querySelector('.cfg-meta').textContent = meta(c);
    li.querySelector('.cfg-apply').onclick = () => apply(c);
    li.querySelector('.cfg-rename').onclick = () => startRename(li, c);
    li.querySelector('.cfg-delete').onclick = () => remove(c);
    list.append(li);
  }
}

async function save(){
  if (busy) return;
  const name = nameInput.value.trim() || nameInput.placeholder;
  const existing = findByName(name);
  if (existing && !confirm(`Ya existe «${existing.name}». ¿Reemplazarla por la configuración actual?`)) return;
  busy = true;
  try {
    const { config, bgImage } = captureConfiguration();
    const now = Date.now();
    await putConfig({ id: existing?.id ?? newConfigId(), name: existing?.name ?? name, createdAt: existing?.createdAt ?? now,
      updatedAt: now, config, bgImage, thumb: captureThumb() });
    nameInput.value = '';
    status(existing ? `Actualizada «${existing.name}».` : `Guardada «${name}».`);
    await refresh();
  } catch (err) { status('No se pudo guardar: ' + err.message); }
  finally { busy = false; }
}

async function apply(c){
  if (busy) return;
  busy = true; list.classList.add('busy');
  status(`Aplicando «${c.name}»…`);
  try { await applyConfiguration(c); status(`Aplicada «${c.name}». Deshacer (⌘Z) vuelve a como estaba.`); }
  catch (err) { status('No se pudo aplicar: ' + err.message); }
  finally { busy = false; list.classList.remove('busy'); }
}

async function remove(c){
  if (busy || !confirm(`¿Eliminar «${c.name}»? No se puede deshacer.`)) return;
  try { await deleteConfig(c.id); status(`Eliminada «${c.name}».`); await refresh(); }
  catch (err) { status('No se pudo eliminar: ' + err.message); }
}

// Inline rename (window.prompt does not exist in the desktop app)
function startRename(li, c){
  const input = Object.assign(document.createElement('input'), { className: 'cfg-rename-input', value: c.name, maxLength: 60 });
  input.setAttribute('aria-label', 'Nuevo nombre');
  li.querySelector('.cfg-apply').replaceWith(input);
  input.focus(); input.select();
  let done = false;
  const finish = async ok => {
    if (done) return; done = true;
    const name = input.value.trim();
    const clash = name && findByName(name);
    if (ok && name && name !== c.name && !(clash && clash.id !== c.id)) {
      try { await putConfig({ ...c, name }); status(`Renombrada a «${name}».`); }
      catch (err) { status('No se pudo renombrar: ' + err.message); }
    } else if (ok && clash && clash.id !== c.id) status(`Ya existe una configuración llamada «${clash.name}».`);
    await refresh();
  };
  input.onkeydown = e => {
    e.stopPropagation();                       // keep typing out of the global shortcuts
    if (e.key === 'Enter') finish(true);
    else if (e.key === 'Escape') finish(false);
  };
  input.onblur = () => finish(true);
}

export function initConfigs(){
  saveBtn.onclick = save;
  nameInput.onkeydown = e => { e.stopPropagation(); if (e.key === 'Enter') save(); };
  refresh();
}
