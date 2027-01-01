const http = require('http');
const fs = require('fs');
const path = require('path');

const ROOT = __dirname;
const CONFIG_PATH = path.join(ROOT, 'app.json');
const PORT = Number(process.env.PORT) || 3000;
const SECTIONS = ['microapps', 'apps personales'];

const MIME_TYPES = {
  '.html': 'text/html; charset=utf-8',
  '.htm': 'text/html; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.js': 'application/javascript; charset=utf-8',
  '.json': 'application/json; charset=utf-8',
  '.md': 'text/markdown; charset=utf-8',
  '.svg': 'image/svg+xml',
  '.png': 'image/png',
  '.jpg': 'image/jpeg',
  '.jpeg': 'image/jpeg',
  '.webp': 'image/webp',
  '.gif': 'image/gif',
  '.ico': 'image/x-icon',
  '.txt': 'text/plain; charset=utf-8',
  '.woff2': 'font/woff2'
};

function parseHtmlFilename(filename) {
  const withoutExt = filename.replace(/\.html?$/i, '');
  const match = withoutExt.match(/^(.+?)(?:[-_ ]+(v\d+(?:\.\d+)*))$/i);
  if (match) {
    return {
      baseName: match[1].trim(),
      version: match[2].toLowerCase()
    };
  }
  return {
    baseName: withoutExt.trim(),
    version: 'v1.0'
  };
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

function readConfig() {
  try {
    const raw = fs.readFileSync(CONFIG_PATH, 'utf8');
    return JSON.parse(raw);
  } catch {
    return {
      site: {
        title: 'Biblioteca Vibecoder',
        subtitle: 'Archivo vivo de microapps, juegos de un solo HTML y proyectos personales históricos.'
      },
      categories: ['Utilidades', 'Juegos', 'Productividad', 'Experimentos', 'Históricos'],
      tags: ['html-unico', 'offline', 'arcade', 'herramienta', 'prototipo'],
      apps: []
    };
  }
}

function writeConfig(config) {
  fs.writeFileSync(CONFIG_PATH, JSON.stringify(config, null, 2) + '\n', 'utf8');
}

function scanWorkspace() {
  const existing = readConfig();
  const existingMap = new Map((existing.apps || []).map(app => [app.id, app]));
  const discoveredApps = [];
  const seenIds = new Set();

  for (const section of SECTIONS) {
    const sectionDir = path.join(ROOT, section);
    if (!fs.existsSync(sectionDir)) continue;

    const entries = fs.readdirSync(sectionDir, { withFileTypes: true });

    for (const entry of entries) {
      if (entry.name.startsWith('.')) continue;

      if (entry.isDirectory()) {
        const folderRel = `${section}/${entry.name}`;
        const folderAbs = path.join(sectionDir, entry.name);
        const files = fs.readdirSync(folderAbs, { withFileTypes: true }).filter(f => f.isFile());

        const htmlFiles = files
          .filter(f => /\.html?$/i.test(f.name))
          .map(f => {
            const parsed = parseHtmlFilename(f.name);
            return {
              version: parsed.version,
              file: f.name,
              baseName: parsed.baseName,
              path: `${folderRel}/${f.name}`
            };
          })
          .sort(compareVersionsDesc);

        const readmeFile = files.find(f => /^readme\.md$/i.test(f.name));
        const promptFile = files.find(f => /^promp?t\.txt$/i.test(f.name));
        if (htmlFiles.length === 0 && !readmeFile) continue;

        const id = folderRel;
        seenIds.add(id);
        const prev = existingMap.get(id);
        const defaultName = htmlFiles[0]?.baseName || entry.name;

        const cleanVersions = htmlFiles.map(({ version, file, path: p }) => ({
          version,
          file,
          path: p
        }));

        discoveredApps.push({
          id,
          name: prev?.name || defaultName,
          description: prev?.description ?? '',
          section: prev?.section || section,
          category: prev?.category || (existing.categories?.[0] || 'Utilidades'),
          tags: Array.isArray(prev?.tags) ? prev.tags : ['html-unico'],
          status: prev?.status || 'actual',
          year: prev?.year || String(new Date().getFullYear()),
          folder: folderRel,
          readme: readmeFile ? `${folderRel}/${readmeFile.name}` : '',
          prompt: promptFile ? `${folderRel}/${promptFile.name}` : '',
          versions: cleanVersions
        });
      } else if (entry.isFile() && /\.html?$/i.test(entry.name)) {
        const parsed = parseHtmlFilename(entry.name);
        const id = `${section}/${parsed.baseName}`;
        const prev = existingMap.get(id);
        const versionObj = {
          version: parsed.version,
          file: entry.name,
          path: `${section}/${entry.name}`
        };

        const already = discoveredApps.find(a => a.id === id);
        if (already) {
          already.versions.push(versionObj);
          already.versions.sort(compareVersionsDesc);
        } else {
          seenIds.add(id);
          discoveredApps.push({
            id,
            name: prev?.name || parsed.baseName,
            description: prev?.description ?? '',
            section: prev?.section || section,
            category: prev?.category || (existing.categories?.[0] || 'Utilidades'),
            tags: Array.isArray(prev?.tags) ? prev.tags : ['html-unico'],
            status: prev?.status || 'actual',
            year: prev?.year || String(new Date().getFullYear()),
            folder: section,
            readme: prev?.readme || '',
            versions: [versionObj]
          });
        }
      }
    }
  }

  // Keep manually added entries that might not match disk folders yet
  for (const prev of existing.apps || []) {
    if (!seenIds.has(prev.id)) {
      discoveredApps.push(prev);
    }
  }

  return {
    site: existing.site || {
      title: 'Biblioteca Vibecoder',
      subtitle: 'Archivo vivo de microapps, juegos de un solo HTML y proyectos personales históricos.'
    },
    categories: Array.isArray(existing.categories) ? existing.categories : [],
    tags: Array.isArray(existing.tags) ? existing.tags : [],
    apps: discoveredApps
  };
}

function sendJson(res, status, data) {
  res.writeHead(status, { 'Content-Type': 'application/json; charset=utf-8' });
  res.end(JSON.stringify(data));
}

function readBody(req) {
  return new Promise((resolve, reject) => {
    let data = '';
    req.on('data', chunk => {
      data += chunk;
      if (data.length > 5 * 1024 * 1024) {
        reject(new Error('Payload demasiado grande'));
      }
    });
    req.on('end', () => resolve(data));
    req.on('error', reject);
  });
}

const server = http.createServer(async (req, res) => {
  try {
    const parsedUrl = new URL(req.url, `http://${req.headers.host}`);
    const pathname = decodeURIComponent(parsedUrl.pathname);

    if (pathname === '/api/health' && req.method === 'GET') {
      return sendJson(res, 200, { ok: true, mode: 'local-server' });
    }

    if (pathname === '/api/scan' && (req.method === 'GET' || req.method === 'POST')) {
      const scanned = scanWorkspace();
      if (parsedUrl.searchParams.get('save') === '1' || req.method === 'POST') {
        writeConfig(scanned);
      }
      return sendJson(res, 200, scanned);
    }

    if (pathname === '/api/save-config' && req.method === 'POST') {
      const body = await readBody(req);
      const parsed = JSON.parse(body);
      if (!parsed || !Array.isArray(parsed.apps)) {
        return sendJson(res, 400, { error: 'Formato de app.json inválido' });
      }
      writeConfig(parsed);
      return sendJson(res, 200, { ok: true });
    }

    // Static file serving
    let relPath = pathname === '/' ? '/index.html' : pathname;
    const safePath = path.normalize(path.join(ROOT, relPath));
    if (!safePath.startsWith(ROOT)) {
      res.writeHead(403);
      return res.end('Forbidden');
    }

    if (!fs.existsSync(safePath) || fs.statSync(safePath).isDirectory()) {
      res.writeHead(404, { 'Content-Type': 'text/plain; charset=utf-8' });
      return res.end('Archivo no encontrado');
    }

    const ext = path.extname(safePath).toLowerCase();
    const contentType = MIME_TYPES[ext] || 'application/octet-stream';
    res.writeHead(200, { 'Content-Type': contentType, 'Cache-Control': 'no-cache' });
    fs.createReadStream(safePath).pipe(res);
  } catch (err) {
    console.error(err);
    sendJson(res, 500, { error: err.message || 'Error interno del servidor' });
  }
});

server.listen(PORT, () => {
  console.log(`\n  Biblioteca Vibecoder lista en: http://localhost:${PORT}`);
  console.log(`  Carpetas escaneadas: ${SECTIONS.join(', ')}`);
  console.log(`  Presiona Ctrl+C para detener el servidor.\n`);
});
