@echo off
REM 备份原始 v9 配置 (Windows 版本)
REM 在修改前运行此脚本以保存原始文件

setlocal

REM 生成时间戳
for /f "tokens=2 delims==" %%a in ('wmic OS Get localdatetime /value') do set "dt=%%a"
set "TIMESTAMP=%dt:~0,4%-%dt:~4,2%-%dt:~6,2%-%dt:~8,2%-%dt:~10,2%-%dt:~12,2%"
set "BACKUP_DIR=backup-original-%TIMESTAMP%"

REM 创建备份目录
echo 📦 正在备份原始文件...
mkdir "%BACKUP_DIR%" 2>nul

REM 备份关键文件
echo   - 备份 index.html
copy index.html "%BACKUP_DIR%\" >nul

echo   - 备份 companies.ts
copy src\scenes\data\companies.ts "%BACKUP_DIR%\" >nul

echo   - 备份 assets 目录
xcopy src\assets "%BACKUP_DIR%\assets" /E /I /H /Y >nul

echo.
echo ✅ 备份完成！
echo 📁 备份位置: %BACKUP_DIR%
echo.
echo 恢复方法：
echo   copy %BACKUP_DIR%\index.html .
echo   copy %BACKUP_DIR%\companies.ts src\scenes\data\
echo   xcopy %BACKUP_DIR%\assets src\assets /E /I /Y
echo.

pause
