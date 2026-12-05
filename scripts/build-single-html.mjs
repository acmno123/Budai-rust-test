import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { build } from 'vite';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const rootDir = path.resolve(__dirname, '..');
const tmpOutDir = path.resolve(rootDir, 'dist-single-tmp');
const distDir = path.resolve(rootDir, 'dist');
const outHtmlPath = path.resolve(distDir, 'budai-coast-single.html');

async function buildSingleHtml() {
  fs.rmSync(tmpOutDir, { recursive: true, force: true });

  await build({
    configFile: path.resolve(rootDir, 'vite.config.ts'),
    mode: 'production',
    build: {
      outDir: tmpOutDir,
      emptyOutDir: true,
      sourcemap: false,
      cssCodeSplit: false,
      assetsInlineLimit: 100 * 1024 * 1024,
      chunkSizeWarningLimit: 5000,
      rollupOptions: {
        output: {
          codeSplitting: false,
        },
      },
    },
  });

  const indexHtmlPath = path.resolve(tmpOutDir, 'index.html');
  let html = fs.readFileSync(indexHtmlPath, 'utf8');

  const assetsDir = path.resolve(tmpOutDir, 'assets');
  const assetFiles = fs.existsSync(assetsDir) ? fs.readdirSync(assetsDir) : [];

  const cssFiles = assetFiles.filter((f) => f.endsWith('.css'));
  const jsFiles = assetFiles.filter((f) => f.endsWith('.js'));

  const combinedCss = cssFiles
    .map((f) => fs.readFileSync(path.resolve(assetsDir, f), 'utf8'))
    .join('\n');

  const combinedJs = jsFiles
    .map((f) => fs.readFileSync(path.resolve(assetsDir, f), 'utf8'))
    .join('\n')
    .replace(/<\/script/gi, '<\\/script');

  // Remove external bundle stylesheet & modulepreload links
  html = html.replace(/<link\b[^>]*rel=["']modulepreload["'][^>]*>\s*/gi, '');
  html = html.replace(/<link\b[^>]*rel=["']stylesheet["'][^>]*href=["'][^"']*\/assets\/[^"']+["'][^>]*>\s*/gi, '');
  html = html.replace(/<script\b[^>]*type=["']module["'][^>]*src=["'][^"']*\/assets\/[^"']+["'][^>]*>\s*<\/script>\s*/gi, '');

  const styleBlock = `<style>\n${combinedCss}\n</style>\n`;
  const scriptBlock = `<script type="module">\n${combinedJs}\n</script>\n`;

  if (html.includes('</head>')) {
    html = html.replace('</head>', () => `${styleBlock}</head>`);
  } else {
    html = `${styleBlock}${html}`;
  }

  if (html.includes('</body>')) {
    html = html.replace('</body>', () => `${scriptBlock}</body>`);
  } else {
    html = `${html}\n${scriptBlock}`;
  }

  fs.mkdirSync(distDir, { recursive: true });
  fs.writeFileSync(outHtmlPath, html, 'utf8');
  fs.rmSync(tmpOutDir, { recursive: true, force: true });

  const sizeKb = (Buffer.byteLength(html, 'utf8') / 1024).toFixed(1);
  console.log(`[build:single] Wrote ${outHtmlPath} (${sizeKb} KB)`);
}

buildSingleHtml().catch((err) => {
  console.error('[build:single] Failed:', err);
  fs.rmSync(tmpOutDir, { recursive: true, force: true });
  process.exit(1);
});
