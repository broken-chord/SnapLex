@echo off
chcp 65001 >nul
cd /d "%~dp0"

set "PYTHON_CMD="
where python >nul 2>nul && set "PYTHON_CMD=python"
if not defined PYTHON_CMD (where py >nul 2>nul && set "PYTHON_CMD=py -3")
if not defined PYTHON_CMD (if exist "D:\anaconda3\python.exe" set "PYTHON_CMD=D:\anaconda3\python.exe")
if not defined PYTHON_CMD (if exist "%USERPROFILE%\anaconda3\python.exe" set "PYTHON_CMD=%USERPROFILE%\anaconda3\python.exe")
if not defined PYTHON_CMD (if exist "%USERPROFILE%\miniconda3\python.exe" set "PYTHON_CMD=%USERPROFILE%\miniconda3\python.exe")

if not defined PYTHON_CMD (
  echo [提示] 未检测到 Python 3，请先从 https://www.python.org/downloads/ 安装 Python 3 后再运行。
  pause
  exit /b 1
)

%PYTHON_CMD% "%~dp0server.py"
pause
