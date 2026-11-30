#!/usr/bin/env node

import { readFileSync } from 'fs';
import { fileURLToPath } from 'url';
import { dirname, join } from 'path';

const __filename = fileURLToPath(import.meta.url);
const __dirname = dirname(__filename);
const projectRoot = join(__dirname, '..');

/**
 * Validate 源.json structure and content
 */
function validateSource() {
  const errors = [];
  const warnings = [];

  try {
    const sourcePath = join(projectRoot, 'sp.json');
    const content = readFileSync(sourcePath, 'utf-8');

    // Parse JSON
    let source;
    try {
      source = JSON.parse(content);
    } catch (e) {
      errors.push(`JSON parse error: ${e.message}`);
      return { valid: false, errors, warnings };
    }

    // Validate schemaVersion
    if (!source.schemaVersion || typeof source.schemaVersion !== 'number') {
      errors.push('Missing or invalid schemaVersion');
    }

    // Validate manifest
    if (!source.manifest || typeof source.manifest !== 'object') {
      errors.push('Missing or invalid manifest');
      return { valid: false, errors, warnings };
    }

    const manifest = source.manifest;

    // Required manifest fields
    const requiredFields = ['id', 'name', 'version', 'apiVersion', 'runtime', 'network', 'capabilities'];
    for (const field of requiredFields) {
      if (!manifest[field]) {
        errors.push(`Missing required manifest field: ${field}`);
      }
    }

    // Validate runtime
    if (manifest.runtime) {
      if (!manifest.runtime.kind) {
        errors.push('Missing runtime.kind');
      }
      if (!manifest.runtime.entry) {
        errors.push('Missing runtime.entry');
      }
    }

    // Validate network origins
    if (manifest.network) {
      if (!Array.isArray(manifest.network.origins) || manifest.network.origins.length === 0) {
        warnings.push('No network origins defined');
      }
    }

    // Validate code
    if (!source.code || typeof source.code !== 'string') {
      errors.push('Missing or invalid code');
    } else {
      // Check for common QuickJS patterns
      if (!source.code.includes('module.exports')) {
        warnings.push('Code does not export module.exports');
      }

      // Check for required methods
      const requiredMethods = ['init', 'home', 'category', 'detail', 'playback'];
      for (const method of requiredMethods) {
        if (!source.code.includes(`${method}(`)) {
          warnings.push(`Missing recommended method: ${method}`);
        }
      }
    }

    // Validate updateUrls
    if (!Array.isArray(source.updateUrls) || source.updateUrls.length === 0) {
      warnings.push('No updateUrls defined');
    }

    return {
      valid: errors.length === 0,
      errors,
      warnings,
    };

  } catch (e) {
    errors.push(`Validation error: ${e.message}`);
    return { valid: false, errors, warnings };
  }
}

// Run validation
const result = validateSource();

console.log('\n=== sp.json Validation ===\n');

if (result.errors.length > 0) {
  console.error('❌ Errors:');
  result.errors.forEach(err => console.error(`  - ${err}`));
}

if (result.warnings.length > 0) {
  console.warn('\n⚠️  Warnings:');
  result.warnings.forEach(warn => console.warn(`  - ${warn}`));
}

if (result.valid) {
  console.log('\n✅ Validation passed!');
  process.exit(0);
} else {
  console.error('\n❌ Validation failed!');
  process.exit(1);
}
