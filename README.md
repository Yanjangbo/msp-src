# MSP Source

MSP 源文件的 npm 包管理。

## 快速开始

### 安装

```bash
# 从 npm registry 安装
npm install msp-source

# 从 GitHub 安装
npm install github:username/msp-src

# 本地安装
npm install /path/to/msp-src
```

### 使用

```javascript
// CommonJS
const source = require('msp-source');

// ES Module
import source from 'msp-source';

console.log(source.manifest.name);    // "MSP源"
console.log(source.manifest.version); // "1.0.0"
console.log(source.code);             // QuickJS code
```

## 开发

### 安装依赖

```bash
npm install
```

### 验证源文件

```bash
npm run validate
```

### 同步版本号

```bash
npm run build
```

### 更新版本

```bash
# 补丁版本 (1.0.0 -> 1.0.1)
npm run version:patch

# 次要版本 (1.0.0 -> 1.1.0)
npm run version:minor

# 主要版本 (1.0.0 -> 2.0.0)
npm run version:major
```

### 更新源

```bash
# 自动更新
npm run update

# 或使用脚本
./update-source.sh
```

### 预览打包内容

```bash
npm pack --dry-run
```

### 发布

```bash
# 登录 npm
npm login

# 发布
npm publish
```

## 文件结构

```
msp-src/
├── sp.json              # 源文件（包含 manifest 和 code）
├── package.json         # npm 包配置
├── .npmignore          # npm 忽略文件
├── update-source.sh    # 更新脚本
├── fetch-latest-source.js  # 获取最新源
├── scripts/
│   ├── build-source.js      # 构建脚本
│   └── validate-source.js   # 验证脚本
├── README.md           # 本文件
├── README.npm.md       # npm 包说明
└── NPM_GUIDE.md        # 详细指南
```

## 文档

- [NPM_GUIDE.md](./NPM_GUIDE.md) - 完整的 npm 管理指南
- [README.npm.md](./README.npm.md) - npm 包使用说明

## 许可证

MIT
