// VS Code runs this file from the project root. Use the temporary demo only.
import { existsSync, readFileSync } from 'node:fs'
import { spawnSync } from 'node:child_process'
import { fileURLToPath } from 'node:url'

const [major, minor] = process.versions.node.split('.').map(Number)
if (major < 22 || (major === 22 && minor < 13)) {
  throw new Error('Install Node.js 22.13 or later and restart VS Code.')
}

process.chdir(fileURLToPath(new URL('../', import.meta.url)))
function npm(...args) {
  const windows = process.platform === 'win32'
  const result = spawnSync(windows ? 'npm.cmd' : 'npm', args, {
    stdio: 'inherit',
    shell: windows,
  })
  if (result.error) throw result.error
  if (result.status !== 0) {
    throw new Error('npm ' + args.join(' ') + ' failed. Check the Debug Console above.')
  }
}

const pkg = JSON.parse(readFileSync('package.json', 'utf8'))
const packages = Object.keys({ ...pkg.dependencies, ...pkg.devDependencies })
if (packages.some((name) => !existsSync('node_modules/' + name + '/package.json'))) {
  console.log('Installing SeatWise packages from the lockfile. Internet access is required.')
  npm('ci', '--no-audit', '--no-fund')
}
console.log('Building the React interface…')
npm('run', 'build')
console.log('Starting the temporary MongoDB demo. The first run downloads MongoDB.')
process.env.PORT = '4000'
await import('../server/demo.js')
