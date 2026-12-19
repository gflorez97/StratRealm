@echo off
title StratRealm
echo Starting local server for StratRealm...
start "" "http://localhost:8080"
py -m http.server 8080
