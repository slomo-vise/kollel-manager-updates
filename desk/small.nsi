; Small installer. It carries only the program, and fetches the window part (Electron) from its official page, checking it before use.
Unicode true
!include LogicLib.nsh
!define ELECTRON 45.8.3
!define ZIP electron-v${ELECTRON}-win32-x64.zip
!define UKEY Software\Microsoft\Windows\CurrentVersion\Uninstall\KollelManager
Name "Kollel Manager"
Caption "Kollel Manager"
OutFile ../out/KollelManager-Small-Setup-7.exe
InstallDir "$LOCALAPPDATA\Programs\kollel-manager"
RequestExecutionLevel user
Icon icon.ico
UninstallIcon icon.ico
SetCompressor /SOLID lzma
AutoCloseWindow true
ShowInstDetails show
Page instfiles
UninstPage uninstConfirm
UninstPage instfiles

Section
  SetOutPath "$PLUGINSDIR"
  ; A copy of the big part already in Downloads or beside this file is used if it is the right one.
  StrCpy $R1 "$EXEDIR\${ZIP}"
  Call Good
  ${If} $R0 != 1
    StrCpy $R1 "$PROFILE\Downloads\${ZIP}"
    Call Good
  ${EndIf}
  ${If} $R0 != 1
    StrCpy $R1 "$PLUGINSDIR\${ZIP}"
    again:
    DetailPrint "Downloading the rest of the program (about 150 MB). Please wait..."
    inetc::get /CAPTION "Kollel Manager" /BANNER "Downloading the rest of the program. This can take a few minutes." /RESUME "" "https://github.com/electron/electron/releases/download/v${ELECTRON}/${ZIP}" "$R1" /END
    Pop $0
    Call Good
    ${If} $R0 != 1
      MessageBox MB_RETRYCANCEL|MB_ICONEXCLAMATION "The download did not work ($0).$\r$\n$\r$\nNothing was changed and your records are safe.$\r$\nCheck the internet and press Retry. If it fails again, send Claude a photo of this message." /SD IDCANCEL IDRETRY again
      SetErrorLevel 3
      Quit
    ${EndIf}
  ${EndIf}
  nsExec::Exec 'taskkill /F /IM "Kollel Manager.exe"'
  Pop $0
  Sleep 800
  DetailPrint "Installing..."
  SetOutPath "$INSTDIR"
  ClearErrors
  File "/oname=$PLUGINSDIR\7za.exe" 7za.exe
  nsExec::ExecToLog '"$PLUGINSDIR\7za.exe" x -y "-o$INSTDIR" "$R1"'
  Pop $R2
  Delete "$INSTDIR\Kollel Manager.exe"
  Rename "$INSTDIR\electron.exe" "$INSTDIR\Kollel Manager.exe"
  Delete "$INSTDIR\resources\default_app.asar"
  SetOutPath "$INSTDIR\resources"
  File ../out/win-unpacked/resources/app.asar
  File ../engine.cjs
  SetOutPath "$INSTDIR"
  File icon.ico
  ${IfNot} ${FileExists} "$INSTDIR\Kollel Manager.exe"
  ${OrIfNot} ${FileExists} "$INSTDIR\icudtl.dat"
  ${OrIf} $R2 != 0
    MessageBox MB_OK|MB_ICONEXCLAMATION "The program could not be put in place. Your records are safe. Send Claude a photo of this message." /SD IDOK
    SetErrorLevel 4
    Quit
  ${EndIf}
  WriteUninstaller "$INSTDIR\Uninstall Kollel Manager.exe"
  CreateShortCut "$DESKTOP\Kollel Manager.lnk" "$INSTDIR\Kollel Manager.exe" "" "$INSTDIR\icon.ico"
  CreateShortCut "$SMPROGRAMS\Kollel Manager.lnk" "$INSTDIR\Kollel Manager.exe" "" "$INSTDIR\icon.ico"
  WriteRegStr HKCU "${UKEY}" "DisplayName" "Kollel Manager"
  WriteRegStr HKCU "${UKEY}" "DisplayVersion" "7.0.0"
  WriteRegStr HKCU "${UKEY}" "DisplayIcon" "$INSTDIR\icon.ico"
  WriteRegStr HKCU "${UKEY}" "UninstallString" '"$INSTDIR\Uninstall Kollel Manager.exe"'
  ${IfNot} ${Silent}
    Exec '"$INSTDIR\Kollel Manager.exe"'
  ${EndIf}
SectionEnd

Function Good ; $R1 = file, $R0 = 1 when it is exactly the official one
  StrCpy $R0 0
  ${If} ${FileExists} "$R1"
    StdUtils::HashFile /NOUNLOAD "$R1" "SHA2-256"
    Pop $1
    ${If} $1 == "ecd177071a451c969516cc945187ea1c9dcd5c95804c852081e8d36a994c7600"
      StrCpy $R0 1
    ${EndIf}
  ${EndIf}
FunctionEnd

Function .onInit
  InitPluginsDir
FunctionEnd

Section Uninstall ; only the program. The records in AppData\Roaming\KollelManager are never touched.
  nsExec::Exec 'taskkill /F /IM "Kollel Manager.exe"'
  Pop $0
  Sleep 800
  Delete "$DESKTOP\Kollel Manager.lnk"
  Delete "$SMPROGRAMS\Kollel Manager.lnk"
  DeleteRegKey HKCU "${UKEY}"
  DeleteRegValue HKCU "Software\Microsoft\Windows\CurrentVersion\Run" "uk.kollelmanager.app"
  ${If} ${FileExists} "$INSTDIR\resources\engine.cjs"
    RMDir /r "$INSTDIR"
  ${EndIf}
SectionEnd
