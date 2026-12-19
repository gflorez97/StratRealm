@echo off
title PANTHEON - Clash of Realms
echo Starting local server for PANTHEON: Clash of Realms...
start "" "http://localhost:8080"
py -m http.server 8080
