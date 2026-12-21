@echo off
setlocal
cd /d "%~dp0"
title INSPECAR - Plataforma local
node -e "if(Number(process.versions.node.split('.')[0])<24)process.exit(1)" >nul 2>&1
if errorlevel 1 (
 echo Instale Node.js 24 ou superior em https://nodejs.org/ e abra novamente.
 pause
 exit /b 1
)
echo Mantenha esta janela aberta. No primeiro acesso, guarde a senha gerada.
node server.mjs --open
pause
