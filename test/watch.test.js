const test = require("node:test")
const assert = require("node:assert")
const { spawn } = require("node:child_process")
const { mkdtemp, mkdir, rm, writeFile } = require("node:fs/promises")
const { createServer } = require("node:net")
const { tmpdir } = require("node:os")
const { join } = require("node:path")
const { setTimeout: sleep } = require("node:timers/promises")

const SCRIPT = `
const [root, input, output, port] = process.argv.slice(1)
const { watch } = require(root)
const compile = (view) => ({ template: () => require(view)() })
watch({ input, output, domain: "foo.bar", port: Number(port), compile, log: false })
`

function findFreePort() {
  return new Promise((resolve) => {
    const server = createServer()
    server.listen(0, () => {
      const { port } = server.address()
      server.close(() => resolve(port))
    })
  })
}

function buildPage(content) {
  return `module.exports = () => "${content}"`
}

function writePage(input, content) {
  return writeFile(join(input, "views", "index.js"), buildPage(content))
}

async function waitForLog(readLogs, text) {
  for (let attempt = 0; attempt < 100; attempt += 1) {
    if (readLogs().includes(text)) return
    await sleep(100)
  }
}

async function waitForPage(url, content) {
  let body = ""
  for (let attempt = 0; attempt < 100; attempt += 1) {
    try {
      const response = await fetch(url)
      body = await response.text()
      if (body === content) return body
    } catch (exception) {
      body = exception.message
    }
    await sleep(100)
  }
  return body
}

async function startWatching(context, page) {
  const directory = await mkdtemp(join(tmpdir(), "boxfire-watch-"))
  const input = join(directory, "input")
  const output = join(directory, "output")
  await mkdir(join(input, "views"), { recursive: true })
  await mkdir(output, { recursive: true })
  await writeFile(join(input, "views", "index.js"), page)
  const port = await findFreePort()
  const child = spawn(process.execPath, [
    "-e",
    SCRIPT,
    join(__dirname, ".."),
    input,
    output,
    String(port),
  ])
  let logs = ""
  child.stdout.on("data", (chunk) => {
    logs += chunk
  })
  context.after(async () => {
    child.kill()
    await rm(directory, { recursive: true, force: true })
  })
  return { input, url: `http://localhost:${port}/`, readLogs: () => logs }
}

test("serves the generated page and regenerates it after a change", async (context) => {
  const { input, url } = await startWatching(
    context,
    buildPage("first version")
  )

  assert.strictEqual(await waitForPage(url, "first version"), "first version")
  await writePage(input, "second version")
  assert.strictEqual(await waitForPage(url, "second version"), "second version")
})

test("logs a broken page and recovers after it is fixed", async (context) => {
  const { input, url, readLogs } = await startWatching(
    context,
    'module.exports = () => { throw new Error("broken page") }'
  )

  await waitForLog(readLogs, "broken page")
  assert.match(readLogs(), /broken page/)
  await writePage(input, "fixed version")
  assert.strictEqual(await waitForPage(url, "fixed version"), "fixed version")
})
