const test = require("node:test")
const assert = require("node:assert")
const { access, mkdir, mkdtemp, readFile, rm, writeFile } = require("node:fs/promises")
const { tmpdir } = require("node:os")
const { join } = require("node:path")
const { generate } = require("..")

test("generates pages without a domain, leaving out what needs one", async (context) => {
  const directory = await mkdtemp(join(tmpdir(), "boxfire-domain-"))
  context.after(() => rm(directory, { recursive: true, force: true }))
  const input = join(directory, "input")
  const output = join(directory, "output")
  await mkdir(join(input, "views"), { recursive: true })
  await writeFile(join(input, "views", "index.js"), "module.exports = {}")
  const compile = () => ({
    template: ({ canonical }) => `canonical: ${canonical}`,
  })

  await generate({ input, output, compile, log: false })

  const html = await readFile(join(output, "index.html"), "utf8")
  assert.strictEqual(html, "canonical: undefined")
  await assert.rejects(access(join(output, "robots.txt")))
  await assert.rejects(access(join(output, "sitemap.xml")))
})
