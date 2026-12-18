// ESLint setup for p5.js "global mode" sketches.
//
// Each sketch is a set of plain <script> files that share one global scope, so
// every file gets two kinds of globals:
//   - the p5.js API (lint/p5-globals.json), read-only, so that declaring e.g.
//     `const LEFT = 2` is reported instead of silently breaking textAlign(LEFT);
//   - the top-level names declared by the other scripts in the same sketch.
const fs = require('node:fs')
const path = require('node:path')
const js = require('@eslint/js')
const globals = require('globals')

const p5Globals = Object.fromEntries(require('./lint/p5-globals.json').globals.map(name => [name, 'readonly']))
const sharedGlobals = { sfx: 'readonly' }

// Top-level `const|let|var|function|class Name` declarations in a script.
function topLevelNames(file)
{
    const source = fs.readFileSync(file, 'utf8')
    const pattern = /^(?:const|let|var|function|class)\s+([A-Za-z_$][\w$]*)/gm
    return [...source.matchAll(pattern)].map(match => match[1])
}

// Every sketch lives in sketches/<name>/ or guests/<name>/ and keeps its code in scripts/.
const sketchDirs = ['sketches', 'guests'].flatMap(group =>
    fs.readdirSync(path.join(__dirname, group), { withFileTypes: true })
        .filter(entry => entry.isDirectory() && fs.existsSync(path.join(__dirname, group, entry.name, 'scripts')))
        .map(entry => path.posix.join(group, entry.name)))

const perFileConfigs = sketchDirs.flatMap(dir =>
{
    const scriptDir = path.join(dir, 'scripts')
    const files = fs.readdirSync(scriptDir).filter(name => name.endsWith('.js'))
    return files.map(file =>
    {
        const siblings = files.filter(other => other !== file)
        const names = siblings.flatMap(other => topLevelNames(path.join(scriptDir, other)))
        return {
            files: [path.posix.join(dir, 'scripts', file)],
            languageOptions: { globals: Object.fromEntries(names.map(name => [name, 'readonly'])) },
        }
    })
})

module.exports = [
    { ignores: ['node_modules/'] },
    js.configs.recommended,
    {
        files: ['**/*.js'],
        languageOptions: {
            ecmaVersion: 2022,
            sourceType: 'script',
            globals: { ...globals.browser, ...p5Globals, ...sharedGlobals },
        },
        rules: {
            // Sketch callbacks (setup, draw, keyPressed, ...) are top-level functions that
            // p5 calls by name, so unused top-level declarations are expected.
            'no-unused-vars': ['error', { vars: 'local', args: 'after-used' }],
            'no-redeclare': ['error', { builtinGlobals: true }],
            'no-implicit-globals': 'off',
            'eqeqeq': ['error', 'always'],
            'prefer-const': 'error',
            'no-var': 'error',
        },
    },
    ...perFileConfigs,
    {
        // Modules shared between the browser and Node (the unit tests import them).
        files: [
            'sketches/a-star/scripts/pathfinding.js',
            'sketches/a-star/scripts/maze.js',
            'guests/pocket-mice/scripts/genetics.js',
            'guests/pocket-mice/scripts/simulation.js',
            'guests/slipstream/scripts/bodies.js',
            'guests/slipstream/scripts/fluid.js',
            'guests/starwake/scripts/orbit.js',
            'guests/starwake/scripts/charts.js',
            'tests/**/*.js',
            'eslint.config.js',
        ],
        languageOptions: { globals: { ...globals.node } },
    },
    {
        // The A* modules register themselves as window.Pathfinding / window.Maze.
        files: ['sketches/a-star/scripts/main.js'],
        languageOptions: { globals: { Pathfinding: 'readonly', Maze: 'readonly' } },
    },
    {
        // Pocket Mice's simulation registers itself as window.Genetics / window.Simulation.
        files: ['guests/pocket-mice/scripts/*.js'],
        ignores: ['guests/pocket-mice/scripts/genetics.js'],
        languageOptions: { globals: { Genetics: 'readonly', Simulation: 'readonly' } },
    },
    {
        files: ['guests/slipstream/scripts/*.js'],
        languageOptions: { globals: { Bodies: 'readonly', Fluid: 'readonly' } },
    },
    {
        files: ['guests/starwake/scripts/*.js'],
        languageOptions: { globals: { Orbit: 'readonly', Charts: 'readonly' } },
    },
    {
        files: ['shared/sfx.js'],
        rules: { 'no-redeclare': 'off' },
    },
]
