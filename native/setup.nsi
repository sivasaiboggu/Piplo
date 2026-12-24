Unicode True
!include "MUI2.nsh"
!include "x64.nsh"
Name "Piplo Browser"
OutFile "..\web\Piplo-Setup.exe"
InstallDir "$LOCALAPPDATA\Programs\Piplo"
RequestExecutionLevel user
SetCompressor /SOLID lzma
!define MUI_ICON "Piplo.ico"
!define MUI_UNICON "Piplo.ico"
!define MUI_ABORTWARNING
!define MUI_WELCOMEPAGE_TITLE "Welcome to Piplo"
!define MUI_WELCOMEPAGE_TEXT "Install Piplo Browser 0.5 for your Windows account.$\r$\n$\r$\nThis preview needs .NET Framework 4.8 and Microsoft Edge WebView2 Evergreen Runtime. Close any running copy of Piplo before upgrading."
!define MUI_FINISHPAGE_RUN "$INSTDIR\Piplo.exe"
!insertmacro MUI_PAGE_WELCOME
!insertmacro MUI_PAGE_INSTFILES
!insertmacro MUI_PAGE_FINISH
!insertmacro MUI_UNPAGE_CONFIRM
!insertmacro MUI_UNPAGE_INSTFILES
!insertmacro MUI_LANGUAGE "English"
!define ARP "Software\Microsoft\Windows\CurrentVersion\Uninstall\Piplo"
Function .onInit
 ${IfNot} ${RunningX64}
 MessageBox MB_ICONSTOP "Piplo requires 64-bit Windows."
 Abort
 ${EndIf}
 ReadRegDWORD $0 HKLM "SOFTWARE\Microsoft\NET Framework Setup\NDP\v4\Full" "Release"
 ${If} $0 < 528040
 MessageBox MB_ICONSTOP "Install .NET Framework 4.8 or later, then reopen setup."
 Abort
 ${EndIf}
FunctionEnd
Section
 SetOutPath "$INSTDIR"
 File "..\artifacts\Piplo.exe"
 File "..\artifacts\*.dll"
 File "..\artifacts\*.txt"
 SetOutPath "$INSTDIR\app"
 File /r "..\web\app\*"
 SetOutPath "$INSTDIR"
 CreateShortCut "$SMPROGRAMS\Piplo.lnk" "$INSTDIR\Piplo.exe"
 CreateShortCut "$DESKTOP\Piplo.lnk" "$INSTDIR\Piplo.exe"
 WriteUninstaller "$INSTDIR\Uninstall.exe"
 WriteRegStr HKCU "${ARP}" "DisplayName" "Piplo Browser"
 WriteRegStr HKCU "${ARP}" "DisplayVersion" "0.5.0"
 WriteRegStr HKCU "${ARP}" "DisplayIcon" "$INSTDIR\Piplo.exe"
 WriteRegStr HKCU "${ARP}" "UninstallString" '"$INSTDIR\Uninstall.exe"'
SectionEnd
Section "Uninstall"
 Delete "$SMPROGRAMS\Piplo.lnk"
 Delete "$DESKTOP\Piplo.lnk"
 DeleteRegKey HKCU "${ARP}"
 Delete "$INSTDIR\Piplo.exe"
 Delete "$INSTDIR\Microsoft.Web.WebView2.Core.dll"
 Delete "$INSTDIR\Microsoft.Web.WebView2.WinForms.dll"
 Delete "$INSTDIR\WebView2Loader.dll"
 Delete "$INSTDIR\LICENSE.txt"
 Delete "$INSTDIR\NOTICE.txt"
 RMDir /r "$INSTDIR\app"
 Delete "$INSTDIR\Uninstall.exe"
 RMDir "$INSTDIR"
SectionEnd
