import * as esbuild from 'esbuild';
import { readFileSync, writeFileSync, mkdirSync, cpSync } from 'node:fs';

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
});
const js = result.outputFiles[0].text.replace(/<\/script/gi, '<\\/script');
const css = readFileSync('src/styles.css', 'utf8');

const html = `<!DOCTYPE html>
<html lang="ko">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1, viewport-fit=cover, interactive-widget=resizes-content">
<title>KRILL 메신저형 AI 에이전트</title>
<meta name="claude:search" content="KRILL is an interactive prototype of a messenger-style AI marketing agent by ATOMOS. You message the agent like a coworker to find and analyze ad creatives and set up Meta campaigns; it asks follow-up questions, runs tasks in the background, asks for approval and reports results. Includes an agent team monitor and a dev preview comparing PC, tablet and mobile.">
<link rel="stylesheet" href="https://cdn.jsdelivr.net/npm/pretendard@1.3.9/dist/web/variable/pretendardvariable-dynamic-subset.min.css">
<style>
${css}
</style>
</head>
<body>
<div id="root"><div id="boot" style="height:100%;display:grid;place-items:center;font-family:sans-serif;color:#737373;font-size:14px">KRILL을 불러오고 있어요</div></div>
<script>
${js}
</script>
</body>
</html>
`;
mkdirSync('dist', { recursive: true });
writeFileSync('dist/index.html', html);
cpSync('public/img', 'dist/img', { recursive: true });
console.log('built', (html.length / 1024).toFixed(1), 'KB');
