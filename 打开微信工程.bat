@echo off
chcp 65001 >nul
set CLI="C:\Program Files (x86)\Tencent\微信web开发者工具\cli.bat"
set PROJ=C:\Users\35365\Doubao\games\bie-wei-na-zhi-mao\wechat-minigame

echo 正在用微信开发者工具打开：%PROJ%
echo （这个目录才是能编译的工程；上一级只放源码和构建脚本，没有 game.js）
echo.
%CLI% open --project "%PROJ%"
if errorlevel 1 (
  echo.
  echo 打开失败：请确认开发者工具已启动，且 设置 - 安全设置 - 服务端口 已开启。
)
pause
