#!/usr/bin/env node

/**
 * Bundle Size Analyzer
 *
 * Analyzes the production build to detect large dependencies
 * and potential optimization opportunities.
 *
 * Usage: node scripts/analyze-bundle.js
 */

import { readFileSync, readdirSync, statSync } from 'fs';
import { join } from 'path';

const DIST_DIR = './dist/assets';
const SIZE_THRESHOLD = 100 * 1024; // 100 KB
const CHUNK_THRESHOLD = 500 * 1024; // 500 KB

console.log('🔍 Analyzing production bundle...\n');

try {
  const files = readdirSync(DIST_DIR);

  const jsFiles = files.filter(f => f.endsWith('.js'));
  const cssFiles = files.filter(f => f.endsWith('.css'));

  let totalSize = 0;
  let largeFiles = [];

  console.log('📦 JavaScript Files:\n');
  jsFiles.forEach(file => {
    const filePath = join(DIST_DIR, file);
    const stats = statSync(filePath);
    const sizeKB = (stats.size / 1024).toFixed(2);
    totalSize += stats.size;

    const icon = stats.size > CHUNK_THRESHOLD ? '🔴' : stats.size > SIZE_THRESHOLD ? '🟡' : '🟢';
    console.log(`${icon} ${file}: ${sizeKB} KB`);

    if (stats.size > SIZE_THRESHOLD) {
      largeFiles.push({ file, size: stats.size });
    }
  });

  console.log('\n🎨 CSS Files:\n');
  cssFiles.forEach(file => {
    const filePath = join(DIST_DIR, file);
    const stats = statSync(filePath);
    const sizeKB = (stats.size / 1024).toFixed(2);
    totalSize += stats.size;

    console.log(`📄 ${file}: ${sizeKB} KB`);
  });

  const totalMB = (totalSize / (1024 * 1024)).toFixed(2);
  console.log(`\n📊 Total bundle size: ${totalMB} MB`);

  if (largeFiles.length > 0) {
    console.log('\n⚠️  Large files detected (> 100 KB):\n');
    largeFiles.sort((a, b) => b.size - a.size).forEach(({ file, size }) => {
      const sizeMB = (size / (1024 * 1024)).toFixed(2);
      console.log(`   ${file}: ${sizeMB} MB`);
    });

    console.log('\n💡 Optimization suggestions:');
    console.log('   - Consider code splitting for large chunks');
    console.log('   - Use dynamic imports for heavy components');
    console.log('   - Check if all dependencies are tree-shakeable');
    console.log('   - Consider lazy loading routes');
  }

  console.log('\n✅ Analysis complete!\n');

  // Recommendations
  if (totalSize > 1024 * 1024) { // > 1 MB
    console.log('📋 Performance Recommendations:');
    console.log('   1. Enable gzip/brotli compression on server');
    console.log('   2. Implement route-based code splitting');
    console.log('   3. Use Lighthouse for detailed performance audit');
    console.log('   4. Consider using Vite\'s build.rollupOptions.output.manualChunks');
  }

} catch (error) {
  console.error('❌ Error analyzing bundle:', error.message);
  console.log('\n💡 Tip: Run "npm run build" first to generate the dist folder');
  process.exit(1);
}
