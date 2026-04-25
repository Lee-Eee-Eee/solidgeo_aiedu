// 构建脚本：把 js/*.js bundle、styles.css、index.html 合并成单个 docs/index.html
// 用法: node build.mjs
// docs/ 是 GitHub Pages 支持的目录（在仓库 Settings -> Pages 选择 main / docs）
import { build } from 'esbuild';
import { readFileSync, writeFileSync, mkdirSync, existsSync } from 'fs';
import { dirname, resolve } from 'path';
import { fileURLToPath } from 'url';

const __dirname = dirname(fileURLToPath(import.meta.url));
const root = __dirname;
const outDir = resolve(root, 'docs');
if (!existsSync(outDir)) mkdirSync(outDir, { recursive: true });

console.log('==> Bundling js modules with esbuild...');
const result = await build({
  entryPoints: [resolve(root, 'js/app.js')],
  bundle: true,
  format: 'esm',
  target: 'es2020',
  minify: true,
  // 让 three / addons 走 importmap (浏览器从 CDN 加载)
  external: ['three', 'three/addons/*'],
  write: false,
  charset: 'utf8',
  legalComments: 'none',
});
const bundleJs = result.outputFiles[0].text;
console.log(`   bundle size: ${(bundleJs.length / 1024).toFixed(1)} KB`);

console.log('==> Reading source files...');
const html = readFileSync(resolve(root, 'index.html'), 'utf8');
const css = readFileSync(resolve(root, 'styles.css'), 'utf8');

console.log('==> Inlining CSS & JS into HTML...');
let dist = html;
// 替换外部 styles.css 引用
dist = dist.replace(
  /<link rel="stylesheet" href="styles\.css"\s*\/?>/,
  `<style>\n${css}\n</style>`
);
// 替换外部 app.js 引用
dist = dist.replace(
  /<script type="module" src="js\/app\.js"><\/script>/,
  `<script type="module">\n${bundleJs}\n</script>`
);

// 写出
const outPath = resolve(outDir, 'index.html');
writeFileSync(outPath, dist, 'utf8');
console.log(`==> Wrote ${outPath}`);
console.log(`   final size: ${(dist.length / 1024).toFixed(1)} KB`);
console.log(`\nDone. 双击 docs/index.html 即可使用，或推送到 GitHub Pages。`);
