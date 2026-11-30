#!/usr/bin/env node

import { readFileSync, writeFileSync } from 'fs';
import { fileURLToPath } from 'url';
import { dirname, join } from 'path';

const __filename = fileURLToPath(import.meta.url);
const __dirname = dirname(__filename);
const projectRoot = join(__dirname, '..');

/**
 * Build sp.json from components
 * This allows you to maintain manifest and code separately
 */
function buildSource() {
  try {
    const sourcePath = join(projectRoot, 'sp.json');
    const source = JSON.parse(readFileSync(sourcePath, 'utf-8'));

    // Sync version from package.json
    const packagePath = join(projectRoot, 'package.json');
    const pkg = JSON.parse(readFileSync(packagePath, 'utf-8'));

    if (source.manifest && source.manifest.version !== pkg.version) {
      console.log(`Syncing version: ${source.manifest.version} -> ${pkg.version}`);
      source.manifest.version = pkg.version;

      // Write back
      writeFileSync(
        sourcePath,
        JSON.stringify(source, null, 2) + '\n',
        'utf-8'
      );

      console.log('✅ Version synced successfully');
    } else {
      console.log('✅ Version already in sync');
    }

  } catch (e) {
    console.error(`❌ Build error: ${e.message}`);
    process.exit(1);
  }
}

buildSource();
