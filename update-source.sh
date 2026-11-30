#!/bin/bash

# MSP 源镜像自动更新脚本
# 使用方法: ./update-source.sh

cd "$(dirname "$0")"

echo "🔄 开始更新 MSP 源镜像..."
echo ""

# 运行更新脚本（自动备份和更新）
node fetch-latest-source.js

# 检查执行结果
if [ $? -eq 0 ]; then
  echo ""
  echo "🎉 更新完成！"
  echo ""
  echo "💡 提示: 如果版本号有更新，记得同步到 package.json:"
  echo "   npm run build"
else
  echo ""
  echo "❌ 更新失败"
  exit 1
fi
