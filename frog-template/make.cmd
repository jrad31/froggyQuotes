@echo off
rem Frog template, Windows launcher: finds Git Bash and runs make.sh with your arguments.
rem   PowerShell or cmd:   .\make examples\ar.json      |      .\make --moods      |      .\make --help
setlocal
set "GITBASH="
for %%P in ("%ProgramFiles%\Git\bin\bash.exe" "%ProgramFiles(x86)%\Git\bin\bash.exe" "%LocalAppData%\Programs\Git\bin\bash.exe") do if exist %%P if not defined GITBASH set "GITBASH=%%~P"
if not defined GITBASH (
  echo Git Bash was not found. Install "Git for Windows" ^(https://git-scm.com/download/win^), then run this again.
  exit /b 1
)
set "HERE=%~dp0"
set "HERE=%HERE:\=/%"
"%GITBASH%" "%HERE%make.sh" %*
exit /b %errorlevel%
