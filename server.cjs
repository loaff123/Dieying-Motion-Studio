const http = require('node:http'),
  fs = require('node:fs'),
  path = require('node:path'),
  { spawn } = require('node:child_process')
const server = http.createServer((req, res) => {
  let url = req.url.split('?')[0].slice(1) || 'index.html'
  if (!/^(?:(?:src|vendor)\/[\w.-]+|index.html|demo.json|style.css|icon.svg)$/.test(url)) {
    res.writeHead(404).end()
    return
  }
  fs.readFile(path.join(__dirname, url), (e, b) => {
    if (e) return res.writeHead(404).end()
    res.setHeader(
      'Content-Type',
      {
        '.js': 'text/javascript',
        '.html': 'text/html',
        '.json': 'application/json',
        '.css': 'text/css',
        '.svg': 'image/svg+xml',
      }[path.extname(url)] || 'application/octet-stream',
    )
    res.end(b)
  })
})
server.listen(0, '127.0.0.1', () => {
  let url = 'http://127.0.0.1:' + server.address().port + '/index.html'
  console.log(url)
  if (process.argv.includes('--no-open')) return
  let exe = [process.env.ProgramFiles, process.env['ProgramFiles(x86)'], process.env.LOCALAPPDATA]
    .map((d) => path.join(d || '', 'Google', 'Chrome', 'Application', 'chrome.exe'))
    .find((f) => fs.existsSync(f))
  spawn(exe || 'chrome.exe', [url], { detached: true, stdio: 'ignore' }).unref()
})
