@echo off
cd /d "%~dp0"
start "" http://localhost:4815/
python server.py
