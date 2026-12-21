const test = require("node:test")
const assert = require("node:assert")
const { mkdtemp, rm } = require("node:fs/promises")
const { tmpdir } = require("node:os")
const { extname, join } = require("node:path")
const sharp = require("sharp")
const { resize } = require("../generators/assets/image")

const assets = join(__dirname, "fixtures", "005-assets", "input", "assets")
const images = [
  { file: "example_1920x2560.jpg", format: "jpeg", width: 240, height: 320 },
  { file: "logo_320x320.png", format: "png", width: 80, height: 80 },
  { file: "logo_320x320.webp", format: "webp", width: 80, height: 80 },
]

for (const image of images) {
  test(`resizes a ${image.format} image and keeps its format`, async (context) => {
    const directory = await mkdtemp(join(tmpdir(), "boxfire-image-"))
    context.after(() => rm(directory, { recursive: true, force: true }))
    const output = join(directory, `resized${extname(image.file)}`)

    await resize({
      input: join(assets, image.file),
      output,
      width: image.width,
      height: image.height,
    })

    const { format, width, height } = await sharp(output).metadata()
    assert.deepStrictEqual(
      { format, width, height },
      { format: image.format, width: image.width, height: image.height }
    )
  })
}
