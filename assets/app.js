(() => {
  const LOCAL_STORAGE_KEY = 'biblioteca_vibecoder_config_v1';

  const state = {
    config: {
      site: { title: 'Biblioteca Vibecoder', subtitle: '' },
      categories: [],
      tags: [],
      apps: []
    },
    draft: null,
    selectedConfigAppId: null,
    serverMode: false,
    view: 'all', // 'all' | 'microapps' | 'apps personales' | 'historico'
    category: 'all',
    tag: 'all',
    search: '',
    currentDetailApp: null,
    selectedVersionIdx: 0
  };

  // DOM Elements
  const el = {
    siteTitle: document.getElementById('siteTitle'),
    siteSubtitle: document.getElementById('siteSubtitle'),
    modeBadge: document.getElementById('modeBadge'),
    modeText: document.getElementById('modeText'),
    btnScan: document.getElementById('btnScan'),
    btnConfig: document.getElementById('btnConfig'),
    searchInput: document.getElementById('searchInput'),
    categoryFilters: document.getElementById('categoryFilters'),
    tagFilters: document.getElementById('tagFilters'),
    appsGrid: document.getElementById('appsGrid'),
    emptyState: document.getElementById('emptyState'),
    btnClearFilters: document.getElementById('btnClearFilters'),
    countAll: document.getElementById('countAll'),
    countMicroapps: document.getElementById('countMicroapps'),
    countPersonal: document.getElementById('countPersonal'),
    countHistoric: document.getElementById('countHistoric'),

    // Detail Modal
    detailModal: document.getElementById('detailModal'),
    closeDetailModal: document.getElementById('closeDetailModal'),
    detailBadges: document.getElementById('detailBadges'),
    detailTitle: document.getElementById('detailTitle'),
    detailDesc: document.getElementById('detailDesc'),
    detailVersionsCount: document.getElementById('detailVersionsCount'),
    versionCardsList: document.getElementById('versionCardsList'),
    selectedVersionLabel: document.getElementById('selectedVersionLabel'),
    btnTogglePreview: document.getElementById('btnTogglePreview'),
    btnOpenVersion: document.getElementById('btnOpenVersion'),
    btnEditFromDetail: document.getElementById('btnEditFromDetail'),
    previewContainer: document.getElementById('previewContainer'),
    previewFrame: document.getElementById('previewFrame'),
    previewUrlLabel: document.getElementById('previewUrlLabel'),
    btnClosePreview: document.getElementById('btnClosePreview'),
    detailTags: document.getElementById('detailTags'),
    detailPath: document.getElementById('detailPath'),
    readmePathLabel: document.getElementById('readmePathLabel'),
    readmeContent: document.getElementById('readmeContent'),
    promptBox: document.getElementById('promptBox'),
    promptPathLabel: document.getElementById('promptPathLabel'),
    promptContent: document.getElementById('promptContent'),
    btnCopyPrompt: document.getElementById('btnCopyPrompt'),

    // Config Modal
    configModal: document.getElementById('configModal'),
    closeConfigModal: document.getElementById('closeConfigModal'),
    btnCancelConfig: document.getElementById('btnCancelConfig'),
    btnSaveConfig: document.getElementById('btnSaveConfig'),
    saveHint: document.getElementById('saveHint'),
    cfgAppsCount: document.getElementById('cfgAppsCount'),
    cfgAppsList: document.getElementById('cfgAppsList'),
    cfgAppEditor: document.getElementById('cfgAppEditor'),
    btnAddApp: document.getElementById('btnAddApp'),
    btnScanInConfig: document.getElementById('btnScanInConfig'),
    cfgSiteTitle: document.getElementById('cfgSiteTitle'),
    cfgSiteSubtitle: document.getElementById('cfgSiteSubtitle'),
    newCategoryInput: document.getElementById('newCategoryInput'),
    btnAddCategory: document.getElementById('btnAddCategory'),
    cfgCategoriesList: document.getElementById('cfgCategoriesList'),
    newTagInput: document.getElementById('newTagInput'),
    btnAddTag: document.getElementById('btnAddTag'),
    cfgTagsList: document.getElementById('cfgTagsList'),
    jsonPreview: document.getElementById('jsonPreview'),
    btnCopyJson: document.getElementById('btnCopyJson'),
    btnDownloadJson: document.getElementById('btnDownloadJson'),
    btnApplyRawJson: document.getElementById('btnApplyRawJson'),

    toast: document.getElementById('toast')
  };

  // Utilities
  function escapeHtml(str) {
    return String(str ?? '')
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;')
      .replace(/'/g, '&#39;');
  }

  function safeUrl(relPath) {
    if (!relPath) return '#';
    return relPath.split('/').map(seg => encodeURIComponent(seg)).join('/');
  }

  function deepClone(obj) {
    return JSON.parse(JSON.stringify(obj));
  }

  let toastTimer = null;
  function showToast(msg) {
    el.toast.textContent = msg;
    el.toast.classList.remove('hidden');
    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => el.toast.classList.add('hidden'), 3200);
  }

  // Lightweight safe Markdown renderer for README.md
  function renderMarkdown(md) {
    if (!md || !md.trim()) {
      return '<p class="muted-small">Este archivo <code>readme.md</code> está vacío.</p>';
    }

    const lines = md.replace(/\r\n/g, '\n').split('\n');
    let html = '';
    let inCode = false;
    let codeBuf = [];
    let inUl = false;
    let inOl = false;

    const closeLists = () => {
      if (inUl) { html += '</ul>'; inUl = false; }
      if (inOl) { html += '</ol>'; inOl = false; }
    };

    const inlineFormat = (text) => {
      let s = escapeHtml(text);
      s = s.replace(/`([^`]+)`/g, '<code>$1</code>');
      s = s.replace(/\*\*([^*]+)\*\*/g, '<strong>$1</strong>');
      s = s.replace(/\*([^*]+)\*/g, '<em>$1</em>');
      s = s.replace(/\[([^\]]+)\]\((https?:\/\/[^\s)]+)\)/g, '<a href="$2" target="_blank" rel="noopener">$1</a>');
      return s;
    };

    for (const line of lines) {
      if (line.trim().startsWith('```')) {
        closeLists();
        if (!inCode) {
          inCode = true;
          codeBuf = [];
        } else {
          inCode = false;
          html += `<pre><code>${escapeHtml(codeBuf.join('\n'))}</code></pre>`;
        }
        continue;
      }

      if (inCode) {
        codeBuf.push(line);
        continue;
      }

      if (!line.trim()) {
        closeLists();
        continue;
      }

      const hMatch = line.match(/^(#{1,3})\s+(.*)$/);
      if (hMatch) {
        closeLists();
        const level = hMatch[1].length;
        html += `<h${level}>${inlineFormat(hMatch[2])}</h${level}>`;
        continue;
      }

      if (line.trim().startsWith('> ')) {
        closeLists();
        html += `<blockquote>${inlineFormat(line.trim().slice(2))}</blockquote>`;
        continue;
      }

      const ulMatch = line.match(/^\s*[-*]\s+(.*)$/);
      if (ulMatch) {
        if (inOl) { html += '</ol>'; inOl = false; }
        if (!inUl) { html += '<ul>'; inUl = true; }
        html += `<li>${inlineFormat(ulMatch[1])}</li>`;
        continue;
      }

      const olMatch = line.match(/^\s*\d+\.\s+(.*)$/);
      if (olMatch) {
        if (inUl) { html += '</ul>'; inUl = false; }
        if (!inOl) { html += '<ol>'; inOl = true; }
        html += `<li>${inlineFormat(olMatch[1])}</li>`;
        continue;
      }

      closeLists();
      html += `<p>${inlineFormat(line)}</p>`;
    }

    closeLists();
    if (inCode) {
      html += `<pre><code>${escapeHtml(codeBuf.join('\n'))}</code></pre>`;
    }
    return html;
  }

  // Initialization
  async function init() {
    await detectServerMode();
    await loadConfig();
    bindEvents();
    renderAll();
  }

  async function detectServerMode() {
    try {
      const res = await fetch('/api/health', { cache: 'no-store' });
      if (res.ok) {
        const data = await res.json();
        state.serverMode = Boolean(data.ok);
      }
    } catch {
      state.serverMode = false;
    }

    if (state.serverMode) {
      el.modeBadge.classList.add('local');
      el.modeText.textContent = 'Servidor local · Guardado directo';
      el.saveHint.textContent = 'Los cambios se guardarán directamente en app.json';
    } else {
      el.modeBadge.classList.remove('local');
      el.modeText.textContent = 'Modo estático';
      el.saveHint.textContent = 'Modo estático: se guarda en el navegador y puedes descargar app.json';
    }
  }

  async function loadConfig() {
    try {
      if (state.serverMode) {
        const res = await fetch('/api/scan?save=1', { cache: 'no-store' });
        if (res.ok) {
          state.config = await res.json();
          return;
        }
      }

      const res = await fetch('app.json', { cache: 'no-store' });
      if (res.ok) {
        state.config = await res.json();
        return;
      }
    } catch (err) {
      console.warn('No se pudo leer app.json vía fetch:', err);
    }

    // Fallback to localStorage if opened directly via file://
    const cached = localStorage.getItem(LOCAL_STORAGE_KEY);
    if (cached) {
      try {
        state.config = JSON.parse(cached);
        showToast('Cargado desde respaldo local del navegador');
      } catch {}
    }
  }

  async function scanFolders(inConfigModal = false) {
    if (state.serverMode) {
      try {
        const res = await fetch('/api/scan?save=1', { method: 'POST' });
        if (!res.ok) throw new Error('Error al escanear');
        const scanned = await res.json();
        state.config = scanned;
        if (inConfigModal && state.draft) {
          state.draft = deepClone(scanned);
          renderConfigModal();
        }
        renderAll();
        showToast(`Carpetas escaneadas: ${scanned.apps.length} apps encontradas`);
      } catch (err) {
        showToast('Error al escanear carpetas: ' + err.message);
      }
      return;
    }

    // Static mode: try File System Access API
    if (window.showDirectoryPicker) {
      try {
        const dirHandle = await window.showDirectoryPicker();
        const scanned = await scanDirectoryHandle(dirHandle, inConfigModal ? state.draft : state.config);
        state.config = scanned;
        localStorage.setItem(LOCAL_STORAGE_KEY, JSON.stringify(scanned));
        if (inConfigModal) {
          state.draft = deepClone(scanned);
          renderConfigModal();
        }
        renderAll();
        showToast(`Escaneo completo: ${scanned.apps.length} apps. Descarga app.json para guardar en disco.`);
      } catch (err) {
        if (err.name !== 'AbortError') {
          showToast('No se pudo escanear la carpeta: ' + err.message);
        }
      }
    } else {
      showToast('Ejecuta iniciar.bat para activar el escaneo automático de carpetas.');
    }
  }

  function parseHtmlFilename(filename) {
    const withoutExt = filename.replace(/\.html?$/i, '');
    const match = withoutExt.match(/^(.+?)(?:[-_ ]+(v\d+(?:\.\d+)*))$/i);
    if (match) return { baseName: match[1].trim(), version: match[2].toLowerCase() };
    return { baseName: withoutExt.trim(), version: 'v1.0' };
  }

  function compareVersionsDesc(a, b) {
    const pa = (a.version || '').replace(/^v/i, '').split('.').map(n => parseInt(n, 10) || 0);
    const pb = (b.version || '').replace(/^v/i, '').split('.').map(n => parseInt(n, 10) || 0);
    const len = Math.max(pa.length, pb.length);
    for (let i = 0; i < len; i++) {
      const diff = (pb[i] || 0) - (pa[i] || 0);
      if (diff !== 0) return diff;
    }
    return (b.file || '').localeCompare(a.file || '');
  }

  async function scanDirectoryHandle(rootHandle, baseConfig) {
    const existing = deepClone(baseConfig);
    const existingMap = new Map((existing.apps || []).map(a => [a.id, a]));
    const sections = ['microapps', 'apps personales'];
    const discovered = [];
    const seen = new Set();

    for (const section of sections) {
      let secHandle;
      try {
        secHandle = await rootHandle.getDirectoryHandle(section);
      } catch {
        continue;
      }

      for await (const [name, handle] of secHandle.entries()) {
        if (handle.kind !== 'directory' || name.startsWith('.')) continue;
        const htmlFiles = [];
        let readmeName = '';
        let promptName = '';

        for await (const [fname, fhandle] of handle.entries()) {
          if (fhandle.kind !== 'file') continue;
          if (/\.html?$/i.test(fname)) {
            const p = parseHtmlFilename(fname);
            htmlFiles.push({
              version: p.version,
              file: fname,
              baseName: p.baseName,
              path: `${section}/${name}/${fname}`
            });
          } else if (/^readme\.md$/i.test(fname)) {
            readmeName = fname;
          } else if (/^promp?t\.txt$/i.test(fname)) {
            promptName = fname;
          }
        }

        htmlFiles.sort(compareVersionsDesc);
        if (htmlFiles.length === 0 && !readmeName) continue;

        const id = `${section}/${name}`;
        seen.add(id);
        const prev = existingMap.get(id);
        discovered.push({
          id,
          name: prev?.name || htmlFiles[0]?.baseName || name,
          description: prev?.description ?? '',
          section: prev?.section || section,
          category: prev?.category || existing.categories?.[0] || 'Utilidades',
          tags: Array.isArray(prev?.tags) ? prev.tags : ['html-unico'],
          status: prev?.status || 'actual',
          year: prev?.year || String(new Date().getFullYear()),
          folder: id,
          readme: readmeName ? `${id}/${readmeName}` : '',
          prompt: promptName ? `${id}/${promptName}` : '',
          versions: htmlFiles.map(({ version, file, path }) => ({ version, file, path }))
        });
      }
    }

    for (const prev of existing.apps || []) {
      if (!seen.has(prev.id)) discovered.push(prev);
    }
    existing.apps = discovered;
    return existing;
  }

  // Rendering Home
  function renderAll() {
    el.siteTitle.textContent = state.config.site?.title || 'Biblioteca Vibecoder';
    el.siteSubtitle.textContent = state.config.site?.subtitle || '';
    document.title = el.siteTitle.textContent;

    const apps = state.config.apps || [];
    el.countAll.textContent = apps.length;
    el.countMicroapps.textContent = apps.filter(a => a.section === 'microapps').length;
    el.countPersonal.textContent = apps.filter(a => a.section === 'apps personales').length;
    el.countHistoric.textContent = apps.filter(a => a.status === 'historico').length;

    renderFilterChips();
    renderGrid();
  }

  function renderFilterChips() {
    const categories = state.config.categories || [];
    const tags = state.config.tags || [];

    el.categoryFilters.innerHTML = [
      `<button class="chip ${state.category === 'all' ? 'active' : ''}" data-cat="all">Todas</button>`,
      ...categories.map(cat =>
        `<button class="chip ${state.category === cat ? 'active' : ''}" data-cat="${escapeHtml(cat)}">${escapeHtml(cat)}</button>`
      )
    ].join('');

    el.tagFilters.innerHTML = [
      `<button class="chip tag-chip ${state.tag === 'all' ? 'active' : ''}" data-tag="all">Todos</button>`,
      ...tags.map(tag =>
        `<button class="chip tag-chip ${state.tag === tag ? 'active' : ''}" data-tag="${escapeHtml(tag)}">#${escapeHtml(tag)}</button>`
      )
    ].join('');
  }

  function getFilteredApps() {
    const q = state.search.trim().toLowerCase();
    return (state.config.apps || []).filter(app => {
      if (state.view === 'microapps' && app.section !== 'microapps') return false;
      if (state.view === 'apps personales' && app.section !== 'apps personales') return false;
      if (state.view === 'historico' && app.status !== 'historico') return false;
      if (state.category !== 'all' && app.category !== state.category) return false;
      if (state.tag !== 'all' && !(app.tags || []).includes(state.tag)) return false;

      if (q) {
        const haystack = [
          app.name,
          app.description,
          app.category,
          app.section,
          app.year,
          ...(app.tags || []),
          ...(app.versions || []).map(v => v.file)
        ].join(' ').toLowerCase();
        if (!haystack.includes(q)) return false;
      }
      return true;
    });
  }

  function renderGrid() {
    const filtered = getFilteredApps();
    if (filtered.length === 0) {
      el.appsGrid.innerHTML = '';
      el.emptyState.classList.remove('hidden');
      return;
    }

    el.emptyState.classList.add('hidden');
    el.appsGrid.innerHTML = filtered.map(app => {
      const latest = (app.versions && app.versions[0]) || null;
      const versionCount = (app.versions || []).length;
      const sectionBadge = app.section === 'apps personales'
        ? '<span class="badge badge-personal">App Personal</span>'
        : '<span class="badge badge-microapp">Microapp</span>';
      const historicBadge = app.status === 'historico'
        ? `<span class="badge badge-historic">Histórica${app.year ? ' · ' + escapeHtml(app.year) : ''}</span>`
        : (app.year ? `<span class="badge badge-version">${escapeHtml(app.year)}</span>` : '');
      const verBadge = latest
        ? `<span class="badge badge-version mono">${escapeHtml(latest.version)}${versionCount > 1 ? ` (+${versionCount - 1})` : ''}</span>`
        : '';

      const tagsHtml = (app.tags || [])
        .map(t => `<span class="tag-pill">#${escapeHtml(t)}</span>`)
        .join('');

      const openHref = latest ? safeUrl(latest.path) : '#';

      return `
        <article class="app-card" data-app-id="${escapeHtml(app.id)}">
          <div class="card-top">
            <div style="display:flex;gap:6px;flex-wrap:wrap">
              ${sectionBadge}
              ${historicBadge}
            </div>
            ${verBadge}
          </div>
          <h3 class="card-title">${escapeHtml(app.name)}</h3>
          <p class="card-desc">${escapeHtml(app.description || 'Sin descripción todavía. Edítala desde Configurar o toca para ver su README.')}</p>
          <div class="card-tags">${tagsHtml}</div>
          <div class="card-footer">
            <span class="card-category">${escapeHtml(app.category || 'Sin categoría')}</span>
            ${latest
              ? `<a class="card-open-link" href="${openHref}" target="_blank" rel="noopener" data-stop-card="1">Abrir ${escapeHtml(latest.version)} ↗</a>`
              : '<span class="muted-small">Sin HTML</span>'}
          </div>
        </article>
      `;
    }).join('');
  }

  // Detail Modal (README + Versions)
  async function openDetailModal(appId) {
    const app = (state.config.apps || []).find(a => a.id === appId);
    if (!app) return;
    state.currentDetailApp = app;

    const sectionBadge = app.section === 'apps personales'
      ? '<span class="badge badge-personal">App Personal</span>'
      : '<span class="badge badge-microapp">Microapp</span>';
    const statusBadge = app.status === 'historico'
      ? `<span class="badge badge-historic">Histórica ${escapeHtml(app.year || '')}</span>`
      : `<span class="badge badge-version">Actual ${escapeHtml(app.year || '')}</span>`;
    const catBadge = app.category
      ? `<span class="badge badge-version">${escapeHtml(app.category)}</span>`
      : '';

    el.detailBadges.innerHTML = sectionBadge + statusBadge + catBadge;
    el.detailTitle.textContent = app.name;
    el.detailDesc.textContent = app.description || '';
    el.detailTags.innerHTML = (app.tags || []).map(t => `<span class="tag-pill">#${escapeHtml(t)}</span>`).join('');
    el.detailPath.textContent = app.folder || '';

    // Version cards sidebar
    const versions = app.versions || [];
    state.selectedVersionIdx = 0;
    el.detailVersionsCount.textContent = versions.length;
    renderDetailVersionCards();
    updateSelectedVersionLinks();

    // Hide preview initially
    el.previewContainer.classList.add('hidden');
    el.previewFrame.src = 'about:blank';

    el.detailModal.classList.remove('hidden');

    // Load README.md
    el.readmePathLabel.textContent = app.readme || 'Sin readme.md';
    el.readmeContent.innerHTML = '<p class="muted-small">Cargando readme.md...</p>';

    // Reset & load prompt.txt (only shown if present and non-empty)
    el.promptBox.classList.add('hidden');
    el.promptContent.textContent = '';
    el.promptPathLabel.textContent = '';

    const loadReadme = (async () => {
      if (app.readme) {
        try {
          const res = await fetch(safeUrl(app.readme), { cache: 'no-store' });
          if (!res.ok) throw new Error('No encontrado');
          const text = await res.text();
          el.readmeContent.innerHTML = renderMarkdown(text);
        } catch {
          el.readmeContent.innerHTML = `<p class="muted-small">No se pudo cargar <code>${escapeHtml(app.readme)}</code>. Asegúrate de abrir la biblioteca con <code>iniciar.bat</code> o un servidor local.</p>`;
        }
      } else {
        el.readmeContent.innerHTML = `<p class="muted-small">Esta app todavía no tiene un archivo <code>readme.md</code> en su carpeta <code>${escapeHtml(app.folder || '')}</code>. Crea un <code>readme.md</code> ahí para mostrar la historia y notas de este proyecto.</p>`;
      }
    })();

    const loadPrompt = (async () => {
      if (!app.prompt) return;
      try {
        const res = await fetch(safeUrl(app.prompt), { cache: 'no-store' });
        if (!res.ok) return;
        const text = await res.text();
        if (!text.trim()) return;
        el.promptPathLabel.textContent = app.prompt;
        el.promptContent.textContent = text.trim();
        el.promptBox.classList.remove('hidden');
      } catch {
        // Si no existe o falla, no mostrar nada
      }
    })();

    await Promise.all([loadReadme, loadPrompt]);
  }

  function renderDetailVersionCards() {
    const app = state.currentDetailApp;
    const versions = app?.versions || [];
    if (versions.length === 0) {
      el.versionCardsList.innerHTML = '<p class="muted-small">No hay archivos HTML en esta carpeta.</p>';
      return;
    }

    el.versionCardsList.innerHTML = versions.map((v, idx) => {
      const isActive = idx === state.selectedVersionIdx;
      const url = safeUrl(v.path);
      return `
        <div class="version-card ${isActive ? 'active' : ''}" role="button" tabindex="0" data-select-ver="${idx}">
          <div class="version-card-top">
            <span class="version-card-ver mono">${escapeHtml(v.version)}</span>
            ${idx === 0 ? '<span class="version-card-latest">Última</span>' : ''}
          </div>
          <div class="version-card-file mono">${escapeHtml(v.file)}</div>
          <div class="version-card-actions">
            <span class="muted-small">${isActive ? 'Activa' : 'Seleccionar'}</span>
            <a class="version-card-open" href="${url}" target="_blank" rel="noopener" data-stop-ver="1">Abrir ↗</a>
          </div>
        </div>
      `;
    }).join('');
  }

  function updateSelectedVersionLinks() {
    const app = state.currentDetailApp;
    if (!app || !app.versions?.length) {
      el.selectedVersionLabel.textContent = 'Sin HTML';
      el.btnOpenVersion.href = '#';
      return;
    }
    const v = app.versions[state.selectedVersionIdx] || app.versions[0];
    const url = safeUrl(v.path);
    el.selectedVersionLabel.textContent = `${v.version} · ${v.file}`;
    el.btnOpenVersion.href = url;
    el.previewUrlLabel.textContent = v.path;
    if (!el.previewContainer.classList.contains('hidden')) {
      el.previewFrame.src = url;
    }
  }

  function closeDetailModal() {
    el.detailModal.classList.add('hidden');
    el.previewFrame.src = 'about:blank';
    el.previewContainer.classList.add('hidden');
  }

  // Configuration Modal
  function openConfigModal(focusAppId = null) {
    state.draft = deepClone(state.config);
    state.selectedConfigAppId = focusAppId || state.draft.apps[0]?.id || null;
    switchConfigTab('apps');
    renderConfigModal();
    el.configModal.classList.remove('hidden');
  }

  function closeConfigModal() {
    el.configModal.classList.add('hidden');
    state.draft = null;
  }

  function switchConfigTab(tabName) {
    document.querySelectorAll('.config-tab').forEach(btn => {
      btn.classList.toggle('active', btn.dataset.ctab === tabName);
    });
    document.getElementById('cfgTabApps').classList.toggle('active', tabName === 'apps');
    document.getElementById('cfgTabTaxonomy').classList.toggle('active', tabName === 'taxonomy');
    document.getElementById('cfgTabJson').classList.toggle('active', tabName === 'json');

    if (tabName === 'json' && state.draft) {
      el.jsonPreview.value = JSON.stringify(state.draft, null, 2);
    }
  }

  function renderConfigModal() {
    if (!state.draft) return;
    el.cfgAppsCount.textContent = state.draft.apps.length;
    el.cfgSiteTitle.value = state.draft.site?.title || '';
    el.cfgSiteSubtitle.value = state.draft.site?.subtitle || '';

    renderConfigAppsList();
    renderConfigAppEditor();
    renderTaxonomyLists();
    el.jsonPreview.value = JSON.stringify(state.draft, null, 2);
  }

  function renderConfigAppsList() {
    el.cfgAppsList.innerHTML = state.draft.apps.map(app => `
      <button class="cfg-app-item ${app.id === state.selectedConfigAppId ? 'active' : ''}" data-cfg-app="${escapeHtml(app.id)}">
        <span class="item-title">${escapeHtml(app.name || '(Sin nombre)')}</span>
        <span class="item-sub">${escapeHtml(app.section)} · ${(app.versions || []).length} ver.</span>
      </button>
    `).join('');
  }

  function renderConfigAppEditor() {
    const app = state.draft.apps.find(a => a.id === state.selectedConfigAppId);
    if (!app) {
      el.cfgAppEditor.innerHTML = '<div class="cfg-empty-editor">Selecciona una app de la izquierda o crea una nueva.</div>';
      return;
    }

    const categoriesOptions = [
      ...new Set([...(state.draft.categories || []), app.category].filter(Boolean))
    ].map(c => `<option value="${escapeHtml(c)}" ${app.category === c ? 'selected' : ''}>${escapeHtml(c)}</option>`).join('');

    const allTags = [...new Set([...(state.draft.tags || []), ...(app.tags || [])])];
    const tagsButtons = allTags.map(tag => {
      const active = (app.tags || []).includes(tag);
      return `<button type="button" class="chip tag-chip ${active ? 'active' : ''}" data-toggle-app-tag="${escapeHtml(tag)}">#${escapeHtml(tag)}</button>`;
    }).join('');

    const versionsHtml = (app.versions || []).map((v, idx) => `
      <div class="version-row" data-ver-idx="${idx}">
        <input type="text" data-ver-field="version" value="${escapeHtml(v.version)}" placeholder="v1.0" />
        <input type="text" data-ver-field="file" value="${escapeHtml(v.file)}" placeholder="miapp-v1.0.html" />
        <input type="text" data-ver-field="path" value="${escapeHtml(v.path)}" placeholder="microapps/miapp/miapp-v1.0.html" />
        <button type="button" class="btn btn-danger btn-sm" data-del-ver="${idx}" title="Quitar versión">✕</button>
      </div>
    `).join('');

    const htmlDefaultName = app.versions?.[0]?.file
      ? parseHtmlFilename(app.versions[0].file).baseName
      : '';

    el.cfgAppEditor.innerHTML = `
      <div class="form-grid">
        <div class="form-field">
          <label>Nombre de la app ${htmlDefaultName ? `<button type="button" class="btn btn-ghost btn-sm" id="btnUseHtmlName" style="padding:1px 6px;margin-left:6px;font-size:0.72rem">Usar nombre HTML (${escapeHtml(htmlDefaultName)})</button>` : ''}</label>
          <input type="text" id="edName" value="${escapeHtml(app.name)}" />
        </div>
        <div class="form-field">
          <label>Categoría</label>
          <select id="edCategory">${categoriesOptions}</select>
        </div>
      </div>

      <div class="form-field">
        <label>Descripción</label>
        <textarea id="edDesc" rows="2" placeholder="Describe qué hace esta microapp o su historia...">${escapeHtml(app.description || '')}</textarea>
      </div>

      <div class="form-grid">
        <div class="form-field">
          <label>Carpeta / Sección</label>
          <select id="edSection">
            <option value="microapps" ${app.section === 'microapps' ? 'selected' : ''}>microapps</option>
            <option value="apps personales" ${app.section === 'apps personales' ? 'selected' : ''}>apps personales</option>
          </select>
        </div>
        <div class="form-grid" style="gap:10px">
          <div class="form-field">
            <label>Estado</label>
            <select id="edStatus">
              <option value="actual" ${app.status !== 'historico' ? 'selected' : ''}>Actual</option>
              <option value="historico" ${app.status === 'historico' ? 'selected' : ''}>Histórica</option>
            </select>
          </div>
          <div class="form-field">
            <label>Año</label>
            <input type="text" id="edYear" value="${escapeHtml(app.year || '')}" placeholder="2026" />
          </div>
        </div>
      </div>

      <div class="form-field">
        <label>Tags (clic para activar/desactivar)</label>
        <div class="tag-selector">${tagsButtons || '<span class="muted-small">Crea tags en la pestaña "Categorías y Tags".</span>'}</div>
      </div>

      <div class="form-grid">
        <div class="form-field">
          <label>Carpeta del proyecto</label>
          <input type="text" id="edFolder" class="mono" value="${escapeHtml(app.folder || '')}" placeholder="microapps/convertidor" />
        </div>
        <div class="form-field">
          <label>Ruta del README.md</label>
          <input type="text" id="edReadme" class="mono" value="${escapeHtml(app.readme || '')}" placeholder="microapps/convertidor/readme.md" />
        </div>
      </div>

      <div class="form-field">
        <label>Ruta del prompt.txt (opcional — si está vacío no se muestra)</label>
        <input type="text" id="edPrompt" class="mono" value="${escapeHtml(app.prompt || '')}" placeholder="apps personales/mi-app/prompt.txt" />
      </div>

      <div class="form-field">
        <div style="display:flex;align-items:center;justify-content:space-between;margin-bottom:4px">
          <label>Versiones HTML (versión / archivo / ruta)</label>
          <button type="button" class="btn btn-secondary btn-sm" id="btnAddVersion">+ Agregar versión</button>
        </div>
        <div class="versions-editor">${versionsHtml || '<span class="muted-small">Sin versiones cargadas.</span>'}</div>
      </div>

      <div style="margin-top:20px;padding-top:14px;border-top:1px solid var(--border);display:flex;justify-content:flex-end">
        <button type="button" class="btn btn-danger btn-sm" id="btnDeleteApp">Eliminar app del índice</button>
      </div>
    `;

    // Bind editor inputs
    const bindInput = (id, field) => {
      const node = document.getElementById(id);
      if (!node) return;
      node.addEventListener('input', () => {
        app[field] = node.value;
        if (field === 'name' || field === 'section') renderConfigAppsList();
      });
    };

    bindInput('edName', 'name');
    bindInput('edDesc', 'description');
    bindInput('edCategory', 'category');
    bindInput('edSection', 'section');
    bindInput('edStatus', 'status');
    bindInput('edYear', 'year');
    bindInput('edFolder', 'folder');
    bindInput('edReadme', 'readme');
    bindInput('edPrompt', 'prompt');

    const btnUseHtmlName = document.getElementById('btnUseHtmlName');
    if (btnUseHtmlName) {
      btnUseHtmlName.addEventListener('click', () => {
        app.name = htmlDefaultName;
        document.getElementById('edName').value = htmlDefaultName;
        renderConfigAppsList();
      });
    }

    el.cfgAppEditor.querySelectorAll('[data-toggle-app-tag]').forEach(btn => {
      btn.addEventListener('click', () => {
        const tag = btn.dataset.toggleAppTag;
        app.tags = Array.isArray(app.tags) ? app.tags : [];
        if (app.tags.includes(tag)) {
          app.tags = app.tags.filter(t => t !== tag);
        } else {
          app.tags.push(tag);
        }
        renderConfigAppEditor();
      });
    });

    el.cfgAppEditor.querySelectorAll('.version-row').forEach(row => {
      const idx = parseInt(row.dataset.verIdx, 10);
      row.querySelectorAll('input').forEach(inp => {
        inp.addEventListener('input', () => {
          app.versions[idx][inp.dataset.verField] = inp.value;
        });
      });
    });

    el.cfgAppEditor.querySelectorAll('[data-del-ver]').forEach(btn => {
      btn.addEventListener('click', () => {
        const idx = parseInt(btn.dataset.delVer, 10);
        app.versions.splice(idx, 1);
        renderConfigAppEditor();
        renderConfigAppsList();
      });
    });

    const btnAddVer = document.getElementById('btnAddVersion');
    if (btnAddVer) {
      btnAddVer.addEventListener('click', () => {
        app.versions = app.versions || [];
        const folder = app.folder || `${app.section}/nueva-app`;
        app.versions.push({
          version: `v1.${app.versions.length}`,
          file: `${app.name || 'app'}-v1.${app.versions.length}.html`,
          path: `${folder}/${app.name || 'app'}-v1.${app.versions.length}.html`
        });
        renderConfigAppEditor();
        renderConfigAppsList();
      });
    }

    const btnDeleteApp = document.getElementById('btnDeleteApp');
    if (btnDeleteApp) {
      btnDeleteApp.addEventListener('click', () => {
        state.draft.apps = state.draft.apps.filter(a => a.id !== app.id);
        state.selectedConfigAppId = state.draft.apps[0]?.id || null;
        renderConfigModal();
      });
    }
  }

  function renderTaxonomyLists() {
    el.cfgCategoriesList.innerHTML = (state.draft.categories || []).map(cat => `
      <span class="editable-chip">
        ${escapeHtml(cat)}
        <button type="button" data-del-cat="${escapeHtml(cat)}" title="Eliminar">✕</button>
      </span>
    `).join('');

    el.cfgTagsList.innerHTML = (state.draft.tags || []).map(tag => `
      <span class="editable-chip">
        #${escapeHtml(tag)}
        <button type="button" data-del-tag="${escapeHtml(tag)}" title="Eliminar">✕</button>
      </span>
    `).join('');
  }

  async function saveConfiguration() {
    if (!state.draft) return;
    state.draft.site = {
      title: el.cfgSiteTitle.value.trim() || 'Biblioteca Vibecoder',
      subtitle: el.cfgSiteSubtitle.value.trim()
    };

    state.config = deepClone(state.draft);
    localStorage.setItem(LOCAL_STORAGE_KEY, JSON.stringify(state.config));

    if (state.serverMode) {
      try {
        const res = await fetch('/api/save-config', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify(state.config)
        });
        if (!res.ok) throw new Error('Error al guardar en disco');
        showToast('✓ Cambios guardados en app.json');
      } catch (err) {
        showToast('Error guardando app.json: ' + err.message);
      }
    } else {
      downloadJsonFile(state.config);
      showToast('Guardado en navegador y descargado app.json (reemplázalo en la raíz)');
    }

    renderAll();
    closeConfigModal();
  }

  function downloadJsonFile(obj) {
    const blob = new Blob([JSON.stringify(obj, null, 2) + '\n'], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = 'app.json';
    a.click();
    URL.revokeObjectURL(url);
  }

  // Event Listeners
  function bindEvents() {
    // View tabs
    document.querySelectorAll('.nav-tab').forEach(btn => {
      btn.addEventListener('click', () => {
        document.querySelectorAll('.nav-tab').forEach(b => b.classList.remove('active'));
        btn.classList.add('active');
        state.view = btn.dataset.view;
        renderGrid();
      });
    });

    // Search
    el.searchInput.addEventListener('input', () => {
      state.search = el.searchInput.value;
      renderGrid();
    });

    // Category & Tag filter delegation
    el.categoryFilters.addEventListener('click', e => {
      const btn = e.target.closest('[data-cat]');
      if (!btn) return;
      state.category = btn.dataset.cat;
      renderFilterChips();
      renderGrid();
    });

    el.tagFilters.addEventListener('click', e => {
      const btn = e.target.closest('[data-tag]');
      if (!btn) return;
      state.tag = btn.dataset.tag;
      renderFilterChips();
      renderGrid();
    });

    el.btnClearFilters.addEventListener('click', () => {
      state.view = 'all';
      state.category = 'all';
      state.tag = 'all';
      state.search = '';
      el.searchInput.value = '';
      document.querySelectorAll('.nav-tab').forEach(b => b.classList.toggle('active', b.dataset.view === 'all'));
      renderAll();
    });

    // Card click
    el.appsGrid.addEventListener('click', e => {
      if (e.target.closest('[data-stop-card]')) return;
      const card = e.target.closest('[data-app-id]');
      if (!card) return;
      openDetailModal(card.dataset.appId);
    });

    // Topbar buttons
    el.btnScan.addEventListener('click', () => scanFolders(false));
    el.btnConfig.addEventListener('click', () => openConfigModal());

    // Detail modal
    el.closeDetailModal.addEventListener('click', closeDetailModal);
    el.detailModal.addEventListener('click', e => {
      if (e.target === el.detailModal) closeDetailModal();
    });
    el.versionCardsList.addEventListener('click', e => {
      if (e.target.closest('[data-stop-ver]')) return;
      const card = e.target.closest('[data-select-ver]');
      if (!card) return;
      state.selectedVersionIdx = parseInt(card.dataset.selectVer, 10) || 0;
      renderDetailVersionCards();
      updateSelectedVersionLinks();
    });
    el.btnTogglePreview.addEventListener('click', () => {
      const isHidden = el.previewContainer.classList.contains('hidden');
      if (isHidden) {
        el.previewContainer.classList.remove('hidden');
        updateSelectedVersionLinks();
      } else {
        el.previewContainer.classList.add('hidden');
        el.previewFrame.src = 'about:blank';
      }
    });
    el.btnClosePreview.addEventListener('click', () => {
      el.previewContainer.classList.add('hidden');
      el.previewFrame.src = 'about:blank';
    });
    el.btnEditFromDetail.addEventListener('click', () => {
      const appId = state.currentDetailApp?.id;
      closeDetailModal();
      openConfigModal(appId);
    });
    el.btnCopyPrompt.addEventListener('click', async () => {
      const txt = el.promptContent.textContent;
      if (!txt) return;
      await navigator.clipboard.writeText(txt);
      showToast('Prompt copiado al portapapeles');
    });

    // Config modal
    el.closeConfigModal.addEventListener('click', closeConfigModal);
    el.btnCancelConfig.addEventListener('click', closeConfigModal);
    el.configModal.addEventListener('click', e => {
      if (e.target === el.configModal) closeConfigModal();
    });
    el.btnSaveConfig.addEventListener('click', saveConfiguration);
    el.btnScanInConfig.addEventListener('click', () => scanFolders(true));

    document.querySelectorAll('.config-tab').forEach(btn => {
      btn.addEventListener('click', () => switchConfigTab(btn.dataset.ctab));
    });

    el.cfgAppsList.addEventListener('click', e => {
      const btn = e.target.closest('[data-cfg-app]');
      if (!btn) return;
      state.selectedConfigAppId = btn.dataset.cfgApp;
      renderConfigAppsList();
      renderConfigAppEditor();
    });

    el.btnAddApp.addEventListener('click', () => {
      const slug = 'nueva-app-' + (state.draft.apps.length + 1);
      const newApp = {
        id: `microapps/${slug}`,
        name: slug,
        description: '',
        section: 'microapps',
        category: state.draft.categories[0] || 'Utilidades',
        tags: ['html-unico'],
        status: 'actual',
        year: String(new Date().getFullYear()),
        folder: `microapps/${slug}`,
        readme: `microapps/${slug}/readme.md`,
        versions: [
          {
            version: 'v1.0',
            file: `${slug}-v1.0.html`,
            path: `microapps/${slug}/${slug}-v1.0.html`
          }
        ]
      };
      state.draft.apps.unshift(newApp);
      state.selectedConfigAppId = newApp.id;
      renderConfigModal();
    });

    // Taxonomy editors
    el.btnAddCategory.addEventListener('click', () => {
      const val = el.newCategoryInput.value.trim();
      if (!val) return;
      if (!state.draft.categories.includes(val)) {
        state.draft.categories.push(val);
        renderTaxonomyLists();
      }
      el.newCategoryInput.value = '';
    });

    el.btnAddTag.addEventListener('click', () => {
      const val = el.newTagInput.value.trim().toLowerCase().replace(/^#/, '');
      if (!val) return;
      if (!state.draft.tags.includes(val)) {
        state.draft.tags.push(val);
        renderTaxonomyLists();
      }
      el.newTagInput.value = '';
    });

    el.cfgCategoriesList.addEventListener('click', e => {
      const btn = e.target.closest('[data-del-cat]');
      if (!btn) return;
      state.draft.categories = state.draft.categories.filter(c => c !== btn.dataset.delCat);
      renderTaxonomyLists();
    });

    el.cfgTagsList.addEventListener('click', e => {
      const btn = e.target.closest('[data-del-tag]');
      if (!btn) return;
      state.draft.tags = state.draft.tags.filter(t => t !== btn.dataset.delTag);
      renderTaxonomyLists();
    });

    // Raw JSON tab
    el.btnCopyJson.addEventListener('click', async () => {
      await navigator.clipboard.writeText(el.jsonPreview.value);
      showToast('JSON copiado al portapapeles');
    });

    el.btnDownloadJson.addEventListener('click', () => {
      downloadJsonFile(state.draft);
      showToast('Descargado app.json');
    });

    el.btnApplyRawJson.addEventListener('click', () => {
      try {
        const parsed = JSON.parse(el.jsonPreview.value);
        if (!parsed || !Array.isArray(parsed.apps)) throw new Error('Debe contener un array "apps"');
        state.draft = parsed;
        state.selectedConfigAppId = state.draft.apps[0]?.id || null;
        renderConfigModal();
        showToast('JSON aplicado al borrador');
      } catch (err) {
        showToast('JSON inválido: ' + err.message);
      }
    });

    // Escape key closes modals
    document.addEventListener('keydown', e => {
      if (e.key === 'Escape') {
        if (!el.configModal.classList.contains('hidden')) closeConfigModal();
        else if (!el.detailModal.classList.contains('hidden')) closeDetailModal();
      }
    });
  }

  init();
})();
