@echo off
title Biblioteca Vibecoder - Servidor Local
cd /d "%~dp0"
echo Iniciando Biblioteca Vibecoder en http://localhost:3000 ...
start "" http://localhost:3000
node server.js
pause
