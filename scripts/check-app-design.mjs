import { readFileSync, readdirSync } from 'node:fs'
import { strict as assert } from 'node:assert'
import { fileURLToPath } from 'node:url'
import { resolve } from 'node:path'

const root = fileURLToPath(new URL('../web/', import.meta.url))
const read = file => readFileSync(resolve(root, file))
const library = JSON.parse(read('emoji/manifest.json'))
const ids = new Set(library.emoji.map(icon => icon.id))
const groups = new Set(library.categories.map(group => group.id))
assert.equal(ids.size, library.total)
assert.equal(ids.size, library.emoji.length)
assert.equal(library.refined, library.emoji.filter(icon => icon.refined).length)
for (const icon of library.emoji) {
  assert.match(icon.id, /^[a-z0-9-]+$/)
  assert(groups.has(icon.category) && icon.label.trim(), icon.id)
  const png = read('emoji/' + icon.png)
  const webp = read('emoji/' + icon.webp)
  assert.equal(png.toString('ascii', 1, 4), 'PNG')
  assert.equal(png.readUInt32BE(16), icon.width)
  assert.equal(png.readUInt32BE(20), icon.height)
  assert.equal(png[25], 6, icon.id + ' needs RGBA')
  assert.equal(webp.toString('ascii', 8, 16), 'WEBPVP8L')
  const dims = webp.readUInt32LE(21)
  assert.equal((dims & 16383) + 1, icon.width)
  assert.equal(((dims >>> 14) & 16383) + 1, icon.height)
}
const suite = ['chimp','analytics','finance','tasks','clinical','messages','inventory','roster','appointments','referral','clinical-note','training','folder']
for (const name of suite) assert(ids.has(name), name)
const app = process.argv[2]
if (app) {
  // Run against the consuming app root, e.g. clinical/ in Clinical Assistant.
  const ui = process.argv[3] || 'components'
  for (const name of readdirSync(resolve(root, 'components'))) {
    assert(read('components/' + name).equals(readFileSync(resolve(app, ui, name))), 'Component drift in ' + name)
  }
  for (const name of suite) {
    assert(read('emoji/webp/' + name + '.webp').equals(readFileSync(resolve(app, 'public/brand/' + name + '-ink-accent-v1.webp'))), 'Artwork drift in ' + name)
  }
}
console.log('Checked ' + ids.size + ' emoji pairs across ' + groups.size + ' groups' + (app ? ' and the installed sidebar files' : ''))
