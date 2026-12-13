import { readFileSync, writeFileSync, readdirSync } from 'node:fs'
const assets = readdirSync('dist/assets')
const bundle = (ext) =>
  readFileSync('dist/assets/' + assets.find((x) => x.startsWith('index-') && x.endsWith(ext)), 'utf8')
const css = bundle('.css').replace(
  /\/assets\/([\w.-]+\.woff2?)/g,
  (_, name) =>
    'data:font/' +
    name.split('.').pop() +
    ';base64,' +
    readFileSync('dist/assets/' + name).toString('base64'),
)
const js = bundle('.js').replace(/<\/script/gi, '<\\/script')
const template = readFileSync('dist/index.html', 'utf8')
  .replace(/<script[^>]*><\/script>/, '')
  .replace(/<link rel="stylesheet"[^>]*>/, () => '<style>' + css + '</style>')
writeFileSync(
  'dist/demo.html',
  template.replace('</body>', () => '<script type="module">' + js + '</script></body>'),
)
