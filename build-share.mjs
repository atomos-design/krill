// 공유용 단일 파일: 이미지까지 HTML 한 파일에 넣어서, 받은 사람이 파일만 열어도 그대로 보이게 해요
import * as esbuild from 'esbuild';
import { readFileSync, writeFileSync, mkdirSync, readdirSync } from 'node:fs';

const MIME = { webp: 'image/webp', png: 'image/png', svg: 'image/svg+xml', jpg: 'image/jpeg' };
const files = readdirSync('public/img');
const data = Object.fromEntries(files.map((f) => [`img/${f}`, `data:${MIME[f.split('.').pop()]};base64,${readFileSync(`public/img/${f}`).toString('base64')}`]));

const inlineImages = {
  name: 'inline-images',
  setup(build) {
    // assets.js · plugins.js 안의 'img/…' 경로를 데이터 URI로 바꿔요
    build.onLoad({ filter: /src[\\/](assets|plugins)\.js$/ }, (args) => {
      let src = readFileSync(args.path, 'utf8');
      if (args.path.endsWith('assets.js')) {
        src = src.replace("const P = 'img/';", `const __IMG = ${JSON.stringify(data)};\nconst P = 'img/';\nconst __r = (p) => __IMG[p] || p;`)
          .replace(/P \+ '([^']+)'/g, "__r(P + '$1')")
          .replace('export const face = (expr) => `${P}face-${expr}.webp`;', 'export const face = (expr) => __r(`${P}face-${expr}.webp`);')
          .replace('export const fam = (kind) => `${P}fam-${kind}.webp`;', 'export const fam = (kind) => __r(`${P}fam-${kind}.webp`);');
      } else {
        src = src.replace(/logo: '(img\/[^']+)'/g, (m, p) => `logo: ${JSON.stringify(data[p] || p)}`);
      }
      return { contents: src, loader: 'js' };
    });
  },
};

const result = await esbuild.build({
  entryPoints: ['src/main.jsx'],
  bundle: true,
  minify: true,
  write: false,
  format: 'iife',
  target: ['es2020'],
  jsx: 'automatic',
  define: { 'process.env.NODE_ENV': '"production"' },
  legalComments: 'none',
  logLevel: 'warning',
  plugins: [inlineImages],
});
const js = result.outputFiles[0].text.replace(/<\/script/gi, '<\\/script');
const css = readFileSync('src/styles.css', 'utf8');
const html = readFileSync('dist/index.html', 'utf8');
const start = html.indexOf('<script>\n');
const end = html.lastIndexOf('</script>');
const out = html.slice(0, start) + '<script>\n' + js + '\n' + html.slice(end);
mkdirSync('share', { recursive: true });
writeFileSync('share/KRILL-prototype.html', out);
const left = (out.match(/["'`(]img\/[a-z]/g) || []).length;
console.log('share built', (out.length / 1024 / 1024).toFixed(2), 'MB · img/ refs left:', left);
