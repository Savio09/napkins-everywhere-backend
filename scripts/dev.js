#!/usr/bin/env node
// Custom dev starter that patches @strapi/typescript-utils to copy schema.json
// files to dist/ after every TypeScript compilation. This is necessary because
// tsc does not copy non-TS assets, but Strapi reads schema.json from dist.api.

const path = require('path');
const fs = require('fs');

const projectRoot = path.resolve(__dirname, '..');

function syncJsonFiles(srcDir, destDir) {
  const srcExists = fs.existsSync(srcDir);

  // Delete JSON files in dest that no longer exist in src
  if (fs.existsSync(destDir)) {
    const destEntries = fs.readdirSync(destDir, { withFileTypes: true });
    for (const entry of destEntries) {
      const src = path.join(srcDir, entry.name);
      const dest = path.join(destDir, entry.name);
      if (entry.isDirectory()) {
        syncJsonFiles(srcExists ? src : null, dest);
      } else if (entry.name.endsWith('.json') && (!srcExists || !fs.existsSync(src))) {
        fs.rmSync(dest);
      }
    }
  }

  if (!srcExists) return;

  // Copy JSON files from src to dest
  const entries = fs.readdirSync(srcDir, { withFileTypes: true });
  for (const entry of entries) {
    const src = path.join(srcDir, entry.name);
    const dest = path.join(destDir, entry.name);
    if (entry.isDirectory()) {
      fs.mkdirSync(dest, { recursive: true });
      syncJsonFiles(src, dest);
    } else if (entry.name.endsWith('.json')) {
      fs.mkdirSync(path.dirname(dest), { recursive: true });
      fs.copyFileSync(src, dest);
    }
  }
}

// Eagerly sync schemas on startup so JSON-only edits in schema.json are picked
// up even when tsc has nothing to recompile (no TS files changed).
syncJsonFiles(path.join(projectRoot, 'src'), path.join(projectRoot, 'dist', 'src'));

// Patch @strapi/typescript-utils so compile() also copies schema.json to dist/
const tsUtils = require('@strapi/typescript-utils');
const originalCompile = tsUtils.compile;
tsUtils.compile = async function patchedCompile(srcDir, options) {
  await originalCompile.call(this, srcDir, options);
  const src = path.join(srcDir, 'src');
  const dest = path.join(srcDir, 'dist', 'src');
  syncJsonFiles(src, dest);
};

// Hand off to the Strapi CLI bin (which calls runCLI internally)
// Use the actual file path to bypass the exports map check.
const strapiPkg = require.resolve('@strapi/strapi/package.json');
const strapiBin = path.join(path.dirname(strapiPkg), 'bin', 'strapi.js');
// Ensure argv[2] is 'develop'
if (process.argv[2] !== 'develop') process.argv.splice(2, 0, 'develop');
require(strapiBin);
