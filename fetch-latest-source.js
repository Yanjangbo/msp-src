#!/usr/bin/env node

/**
 * 自动获取镜像地址并更新 sp.json
 * 使用方法: node fetch-latest-source.js
 */

import { readFileSync, writeFileSync } from 'fs';
import { fileURLToPath } from 'url';
import { dirname, join } from 'path';
import https from 'https';
import { execSync } from 'child_process';

const __filename = fileURLToPath(import.meta.url);
const __dirname = dirname(__filename);

// 配置
const GITLAB_USER = 'huangguotv';
const GITLAB_API = `https://gitlab.com/api/v4/users/${GITLAB_USER}/projects`;
const SOURCE_FILE = join(__dirname, 'sp.json');
const OFFICIAL_SITE = 'https://huangguoai.com'; // 官网地址，始终包含

// 颜色输出
const colors = {
  reset: '\x1b[0m',
  green: '\x1b[32m',
  yellow: '\x1b[33m',
  red: '\x1b[31m',
  cyan: '\x1b[36m',
};

function log(message, color = 'reset') {
  console.log(`${colors[color]}${message}${colors.reset}`);
}

// HTTP GET 请求封装
function httpGet(url) {
  return new Promise((resolve, reject) => {
    https.get(url, {
      headers: { 'User-Agent': 'Mozilla/5.0' }
    }, (res) => {
      let data = '';
      res.on('data', chunk => data += chunk);
      res.on('end', () => {
        if (res.statusCode === 200) {
          resolve(data);
        } else {
          reject(new Error(`HTTP ${res.statusCode}: ${url}`));
        }
      });
    }).on('error', reject);
  });
}

// 从 GitLab 获取项目列表
async function getGitLabProjects() {
  log('\n🔍 正在查询 GitLab 项目...', 'cyan');
  try {
    const data = await httpGet(GITLAB_API);
    const projects = JSON.parse(data);

    if (!Array.isArray(projects) || projects.length === 0) {
      throw new Error('未找到任何项目');
    }

    log(`✅ 找到 ${projects.length} 个项目`, 'green');
    return projects;
  } catch (error) {
    log(`❌ 获取项目列表失败: ${error.message}`, 'red');
    return [];
  }
}

// 从 README 提取镜像地址
function extractMirrors(text) {
  const mirrors = new Set();

  // 匹配 https:// 开头的域名
  const urlRegex = /https:\/\/([a-z0-9.-]+\.[a-z]{2,})/gi;
  const matches = text.match(urlRegex) || [];

  // 排除的域名
  const excluded = [
    'gitlab.com',
    'github.com',
    'jsdelivr.net',
    't.me',
    'twitter.com',
    'x.com',
    'youtube.com',
  ];

  for (const url of matches) {
    const cleanUrl = url.replace(/[,;.]+$/, '');
    const hostname = cleanUrl.replace('https://', '').split('/')[0];

    // 过滤掉排除的域名
    const isExcluded = excluded.some(ex => hostname.includes(ex));
    if (!isExcluded && hostname.includes('.')) {
      mirrors.add(cleanUrl.replace(/\/$/, ''));
    }
  }

  return Array.from(mirrors);
}

// 测试镜像是否可用
async function testMirror(url) {
  return new Promise((resolve) => {
    const timeout = setTimeout(() => {
      resolve({ url, available: false, error: 'timeout' });
    }, 5000);

    https.get(url, {
      headers: { 'User-Agent': 'Mozilla/5.0' },
      timeout: 5000
    }, (res) => {
      clearTimeout(timeout);
      resolve({
        url,
        available: res.statusCode >= 200 && res.statusCode < 400,
        status: res.statusCode
      });
    }).on('error', (err) => {
      clearTimeout(timeout);
      resolve({ url, available: false, error: err.message });
    });
  });
}

// 从项目获取镜像
async function getMirrorsFromProject(project) {
  const { name, path_with_namespace, default_branch } = project;
  log(`\n📂 检查项目: ${name}`, 'yellow');

  const branches = [default_branch || 'main', 'master'];

  for (const branch of branches) {
    try {
      const readmeUrl = `https://gitlab.com/${path_with_namespace}/-/raw/${branch}/README.md`;
      log(`   读取: ${branch} 分支...`);

      const readme = await httpGet(readmeUrl);
      const mirrors = extractMirrors(readme);

      if (mirrors.length > 0) {
        log(`   ✅ 找到 ${mirrors.length} 个镜像地址`, 'green');
        return mirrors;
      }
    } catch (error) {
      log(`   ⚠️  ${branch} 分支读取失败`, 'yellow');
    }
  }

  return [];
}

// 比较两个数组是否相同（不考虑顺序）
function arraysEqual(arr1, arr2) {
  if (arr1.length !== arr2.length) return false;
  const sorted1 = [...arr1].sort();
  const sorted2 = [...arr2].sort();
  return sorted1.every((val, index) => val === sorted2[index]);
}

// 更新源文件
function updateSourceFile(mirrors) {
  if (mirrors.length === 0) {
    log('\n❌ 没有找到可用的镜像地址', 'red');
    return { updated: false, versionChanged: false };
  }

  log('\n📝 更新源文件...', 'cyan');

  try {
    // 读取当前源文件
    const currentSource = JSON.parse(readFileSync(SOURCE_FILE, 'utf8'));
    const currentOrigins = currentSource.manifest.network.origins || [];

    // 检查镜像是否有变化
    const mirrorsChanged = !arraysEqual(currentOrigins, mirrors);

    if (!mirrorsChanged) {
      log('✅ 镜像地址未变化，无需更新', 'green');
      log(`📌 当前版本: ${currentSource.manifest.version}`, 'green');
      return { updated: true, versionChanged: false };
    }

    log('🔄 检测到镜像变化，准备更新...', 'yellow');

    // 更新 origins
    currentSource.manifest.network.origins = mirrors;
    currentSource.manifest.network.mediaOrigins = mirrors;

    // 更新版本号（补丁版本 +1）
    const version = currentSource.manifest.version.split('.');
    version[2] = String(parseInt(version[2]) + 1);
    const newVersion = version.join('.');
    currentSource.manifest.version = newVersion;

    // 直接保存到原文件
    writeFileSync(SOURCE_FILE, JSON.stringify(currentSource, null, 2) + '\n', 'utf8');

    log(`✅ 已更新 sp.json`, 'green');
    log(`📌 新版本: ${currentSource.manifest.version}`, 'green');
    log(`🌐 镜像数量: ${mirrors.length}`, 'green');

    log('\n📋 变化详情:', 'cyan');
    log(`   旧镜像数: ${currentOrigins.length}`, 'yellow');
    log(`   新镜像数: ${mirrors.length}`, 'yellow');

    return { updated: true, versionChanged: true, newVersion };
  } catch (error) {
    log(`❌ 更新文件失败: ${error.message}`, 'red');
    return { updated: false, versionChanged: false };
  }
}

// 主函数
async function main() {
  log('🔄 MSP 源镜像自动更新工具\n', 'cyan');

  // 1. 获取 GitLab 项目
  const projects = await getGitLabProjects();
  if (projects.length === 0) {
    log('\n❌ 无法继续，退出程序', 'red');
    process.exit(1);
  }

  // 2. 从所有项目中提取镜像
  const allMirrors = new Set();

  for (const project of projects.slice(0, 3)) {
    const mirrors = await getMirrorsFromProject(project);
    mirrors.forEach(m => allMirrors.add(m));
  }

  const mirrorList = Array.from(allMirrors);

  if (mirrorList.length === 0) {
    log('\n❌ 未找到任何镜像地址', 'red');
    process.exit(1);
  }

  log('\n🌐 发现的镜像地址:', 'cyan');
  mirrorList.forEach((url, i) => {
    log(`   ${i + 1}. ${url}`, 'yellow');
  });

  // 3. 测试镜像可用性
  log('\n🔧 测试镜像可用性...', 'cyan');
  const testResults = await Promise.all(
    mirrorList.map(url => testMirror(url))
  );

  const availableMirrors = [];
  testResults.forEach(result => {
    if (result.available) {
      log(`   ✅ ${result.url} (HTTP ${result.status})`, 'green');
      availableMirrors.push(result.url);
    } else {
      log(`   ❌ ${result.url} (${result.error || result.status})`, 'red');
    }
  });

  // 4. 更新源文件
  if (availableMirrors.length > 0) {
    // 确保官网地址始终在列表中（放在第一位）
    const finalMirrors = [OFFICIAL_SITE];
    availableMirrors.forEach(url => {
      if (url !== OFFICIAL_SITE) {
        finalMirrors.push(url);
      }
    });

    log(`\n🏠 官网地址: ${OFFICIAL_SITE} (始终包含)`, 'cyan');

    const result = updateSourceFile(finalMirrors);

    if (result.updated) {
      log('\n✨ 完成！', 'green');

      // 如果版本号有变化，提醒用户发布
      if (result.versionChanged) {
        log('\n📦 版本已更新，准备同步和发布...', 'cyan');

        try {
          // 同步版本号到 package.json
          log('   同步版本号到 package.json...', 'yellow');
          execSync('npm run build', { cwd: __dirname, stdio: 'inherit' });
          log('   ✅ 版本号已同步', 'green');

          // 提醒用户发布
          log('\n━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━', 'cyan');
          log('📋 下一步：发布到 npm', 'cyan');
          log('━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━', 'cyan');
          log('', 'reset');
          log('1. 如果未登录 npm，请先登录:', 'yellow');
          log('   npm login', 'green');
          log('', 'reset');
          log('2. 发布到 npm:', 'yellow');
          log('   npm publish', 'green');
          log('', 'reset');
          log(`📌 新版本: ${result.newVersion}`, 'cyan');
          log('🔗 发布后查看: https://www.npmjs.com/package/msp-source', 'cyan');

        } catch (error) {
          log(`\n❌ 同步版本失败: ${error.message}`, 'red');
          log('💡 请手动运行以下命令:', 'yellow');
          log('   npm run build', 'yellow');
          log('   npm publish', 'yellow');
          process.exit(1);
        }
      }
    }
  } else {
    log('\n⚠️  所有镜像都不可用，请稍后重试', 'yellow');
    process.exit(1);
  }
}

// 错误处理
process.on('unhandledRejection', (error) => {
  log(`\n❌ 未处理的错误: ${error.message}`, 'red');
  process.exit(1);
});

// 运行
main().catch(error => {
  log(`\n❌ 执行失败: ${error.message}`, 'red');
  process.exit(1);
});
