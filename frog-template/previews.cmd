@echo off
rem Frog template, Windows launcher for previews.sh (renders the mood previews).
rem   .\previews                 all moods
rem   .\previews sad happy       only these
setlocal
set "GITBASH="
for %%P in ("%ProgramFiles%\Git\bin\bash.exe" "%ProgramFiles(x86)%\Git\bin\bash.exe" "%LocalAppData%\Programs\Git\bin\bash.exe") do if exist %%P if not defined GITBASH set "GITBASH=%%~P"
if not defined GITBASH (
  echo Git Bash was not found. Install "Git for Windows" ^(https://git-scm.com/download/win^), then run this again.
  exit /b 1
)
set "HERE=%~dp0"
set "HERE=%HERE:\=/%"
"%GITBASH%" "%HERE%previews.sh" %*
exit /b %errorlevel%
