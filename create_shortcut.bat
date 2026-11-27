@echo off
chcp 65001 >nul
cd /d "%~dp0"

set "PYW_EXE="
for /f "delims=" %%i in ('where pythonw 2^>nul') do if not defined PYW_EXE set "PYW_EXE=%%i"
if not defined PYW_EXE (if exist "D:\anaconda3\pythonw.exe" set "PYW_EXE=D:\anaconda3\pythonw.exe")
if not defined PYW_EXE (if exist "%USERPROFILE%\anaconda3\pythonw.exe" set "PYW_EXE=%USERPROFILE%\anaconda3\pythonw.exe")
if not defined PYW_EXE (if exist "%USERPROFILE%\miniconda3\pythonw.exe" set "PYW_EXE=%USERPROFILE%\miniconda3\pythonw.exe")
if not defined PYW_EXE (for /f "delims=" %%i in ('where python 2^>nul') do if not defined PYW_EXE set "PYW_EXE=%%i")

if not defined PYW_EXE (
  echo [提示] 未检测到 Python 3，请先安装 Python 3 后再运行。
  pause
  exit /b 1
)

powershell -NoProfile -ExecutionPolicy Bypass -Command "$ws = New-Object -ComObject WScript.Shell; $lnk = Join-Path ([Environment]::GetFolderPath('Desktop')) 'SnapLex 实景英语图鉴.lnk'; $sc = $ws.CreateShortcut($lnk); $sc.TargetPath = '%PYW_EXE%'; $sc.Arguments = '\"%~dp0server.py\"'; $sc.WorkingDirectory = '%~dp0'; $sc.IconLocation = '%~dp0assets\icon.ico,0'; $sc.Description = '打开 SnapLex 实景英语图鉴'; $sc.Save(); Write-Host '已成功在桌面创建快捷方式:' $lnk"
echo.
echo 现在可以直接双击桌面的「SnapLex 实景英语图鉴」图标打开网页！
pause
