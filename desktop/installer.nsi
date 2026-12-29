Unicode true
!include "MUI2.nsh"
!include "FileFunc.nsh"
Name "Slack Tide"
OutFile "dist\Slack-Tide-Setup-${VERSION}.exe"
InstallDir "$LOCALAPPDATA\Programs\Slack Tide"
RequestExecutionLevel user
SetCompressor /SOLID lzma
!define UN "Software\Microsoft\Windows\CurrentVersion\Uninstall\Slack Tide"
!define MUI_ICON "icon.ico"
!define MUI_UNICON "icon.ico"
!define MUI_FINISHPAGE_RUN "$INSTDIR\Slack Tide.exe"
VIProductVersion "${VERSION}.0"
VIAddVersionKey "ProductName" "Slack Tide"
VIAddVersionKey "FileDescription" "Slack Tide Setup"
VIAddVersionKey "CompanyName" "HEX Digital Labs"
VIAddVersionKey "LegalCopyright" "HEX Digital Labs"
VIAddVersionKey "FileVersion" "${VERSION}"
VIAddVersionKey "ProductVersion" "${VERSION}"
!insertmacro MUI_PAGE_INSTFILES
!insertmacro MUI_PAGE_FINISH
!insertmacro MUI_UNPAGE_CONFIRM
!insertmacro MUI_UNPAGE_INSTFILES
!insertmacro MUI_LANGUAGE "English"
; a running copy keeps its exe locked, so ask rather than close somebody's game
!macro Closed
  retry_${__FUNCTION__}:
  IfFileExists "$INSTDIR\Slack Tide.exe" 0 go_${__FUNCTION__}
  ClearErrors
  FileOpen $0 "$INSTDIR\Slack Tide.exe" a
  IfErrors 0 free_${__FUNCTION__}
  MessageBox MB_RETRYCANCEL|MB_ICONEXCLAMATION "Slack Tide is still running. Close the game, then choose Retry." /SD IDCANCEL IDRETRY retry_${__FUNCTION__}
  Abort
  free_${__FUNCTION__}:
  FileClose $0
  go_${__FUNCTION__}:
!macroend
Function .onInit
  StrCpy $INSTDIR "$LOCALAPPDATA\Programs\Slack Tide"
  !insertmacro Closed
FunctionEnd
Function un.onInit
  !insertmacro Closed
FunctionEnd
Section
  SetOutPath "$INSTDIR"
  File /r "dist\Slack Tide\*.*"
  WriteUninstaller "$INSTDIR\Uninstall.exe"
  CreateShortcut "$SMPROGRAMS\Slack Tide.lnk" "$INSTDIR\Slack Tide.exe"
  CreateShortcut "$DESKTOP\Slack Tide.lnk" "$INSTDIR\Slack Tide.exe"
  WriteRegStr HKCU "${UN}" "DisplayName" "Slack Tide"
  WriteRegStr HKCU "${UN}" "DisplayVersion" "${VERSION}"
  WriteRegStr HKCU "${UN}" "Publisher" "HEX Digital Labs"
  WriteRegStr HKCU "${UN}" "DisplayIcon" "$INSTDIR\Slack Tide.exe"
  WriteRegStr HKCU "${UN}" "InstallLocation" "$INSTDIR"
  WriteRegStr HKCU "${UN}" "UninstallString" '"$INSTDIR\Uninstall.exe"'
  WriteRegStr HKCU "${UN}" "QuietUninstallString" '"$INSTDIR\Uninstall.exe" /S'
  WriteRegDWORD HKCU "${UN}" "NoModify" 1
  WriteRegDWORD HKCU "${UN}" "NoRepair" 1
  ${GetSize} "$INSTDIR" "/S=0K" $0 $1 $2
  WriteRegDWORD HKCU "${UN}" "EstimatedSize" $0
SectionEnd
; saves live in AppData\Roaming\Slack Tide and are left alone
Section "Uninstall"
  Delete "$SMPROGRAMS\Slack Tide.lnk"
  Delete "$DESKTOP\Slack Tide.lnk"
  RMDir /r "$INSTDIR\locales"
  RMDir /r "$INSTDIR\resources"
  Delete "$INSTDIR\*.*"
  RMDir "$INSTDIR"
  RMDir /r "$APPDATA\Slack Tide\updates"
  DeleteRegKey HKCU "${UN}"
SectionEnd
