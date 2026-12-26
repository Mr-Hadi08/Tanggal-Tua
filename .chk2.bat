@echo off
cd /d "G:\DATA\Me\Side Project\MausBot\New folder"
echo ===== MONTHS in app.js ===== > .out-a.txt
findstr /n /c:"months" web\app.js >> .out-a.txt
echo. >> .out-a.txt
echo ===== HEMAT / heart in tests ===== >> .out-a.txt
findstr /n /c:"hemat" engine\test\engine.test.ts engine\test\turn.test.ts engine\test\assets.test.ts engine\test\credit.test.ts engine\test\kebijakan.test.ts >> .out-a.txt
echo. >> .out-a.txt
echo ===== score() usage in tests ===== >> .out-a.txt
findstr /n /c:"score(" engine\test\engine.test.ts engine\test\turn.test.ts engine\test\assets.test.ts engine\test\credit.test.ts engine\test\kebijakan.test.ts >> .out-a.txt
echo. >> .out-a.txt
echo ===== payEquation / ui.js score ===== >> .out-a.txt
findstr /n /c:"score" web\ui.js >> .out-a.txt
findstr /n /c:"heart" web\ui.js >> .out-a.txt
echo BATOK > .out-a.done
