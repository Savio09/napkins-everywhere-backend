#!/usr/bin/env node
// Custom dev starter that patches @strapi/typescript-utils to copy schema.json
// files to dist/ after every TypeScript compilation. This is necessary because
// tsc does not copy non-TS assets, but Strapi reads schema.json from dist.api.

const path = require('path');
const fs = require('fs');

const projectRoot = path.resolve(__dirname, '..');

function copyJsonFiles(srcDir, destDir) {
  if (!fs.existsSync(srcDir)) return;
  const entries = fs.readdirSync(srcDir, { withFileTypes: true });
  for (const entry of entries) {
    const src = path.join(srcDir, entry.name);
    const dest = path.join(destDir, entry.name);
    if (entry.isDirectory()) {
      fs.mkdirSync(dest, { recursive: true });
      copyJsonFiles(src, dest);
    } else if (entry.name.endsWith('.json')) {
      fs.mkdirSync(path.dirname(dest), { recursive: true });
      fs.copyFileSync(src, dest);
    }
  }
}

// Patch @strapi/typescript-utils so compile() also copies schema.json to dist/
const tsUtils = require('@strapi/typescript-utils');
const originalCompile = tsUtils.compile;
tsUtils.compile = async function patchedCompile(srcDir, options) {
  await originalCompile.call(this, srcDir, options);
  const src = path.join(srcDir, 'src');
  const dest = path.join(srcDir, 'dist', 'src');
  copyJsonFiles(src, dest);
};

// Hand off to the Strapi CLI bin (which calls runCLI internally)
// Use the actual file path to bypass the exports map check.
const strapiPkg = require.resolve('@strapi/strapi/package.json');
const strapiBin = path.join(path.dirname(strapiPkg), 'bin', 'strapi.js');
// Ensure argv[2] is 'develop'
if (process.argv[2] !== 'develop') process.argv.splice(2, 0, 'develop');
require(strapiBin);
