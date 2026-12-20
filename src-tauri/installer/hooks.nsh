; Hooks NSIS personnalisés pour l'installateur Windows 11 de HolyRead (Tauri v2)

!macro NSIS_HOOK_PREINSTALL
  DetailPrint "Préparation de l'installation de HolyRead..."
!macroend

!macro NSIS_HOOK_POSTINSTALL
  ; Vérification / création du raccourci Bureau si absent
  IfFileExists "$DESKTOP\${PRODUCTNAME}.lnk" hr_desktop_shortcut_ok 0
    CreateShortcut "$DESKTOP\${PRODUCTNAME}.lnk" "$INSTDIR\${MAINBINARYNAME}.exe" "" "$INSTDIR\${MAINBINARYNAME}.exe" 0
  hr_desktop_shortcut_ok:

  ; Vérification / création du raccourci dans le dossier Menu Démarrer "HolyRead"
  CreateDirectory "$SMPROGRAMS\HolyRead"
  IfFileExists "$SMPROGRAMS\HolyRead\${PRODUCTNAME}.lnk" hr_startmenu_shortcut_ok 0
    CreateShortcut "$SMPROGRAMS\HolyRead\${PRODUCTNAME}.lnk" "$INSTDIR\${MAINBINARYNAME}.exe" "" "$INSTDIR\${MAINBINARYNAME}.exe" 0
  hr_startmenu_shortcut_ok:
!macroend

!macro NSIS_HOOK_PREFINISHPAGE
  ; Proposer de lancer HolyRead à la fin de l'assistant (sans dupliquer si déjà défini)
  !ifndef MUI_FINISHPAGE_RUN
    !define MUI_FINISHPAGE_RUN "$INSTDIR\${MAINBINARYNAME}.exe"
  !endif
  !ifdef MUI_FINISHPAGE_RUN_TEXT
    !undef MUI_FINISHPAGE_RUN_TEXT
  !endif
  !define MUI_FINISHPAGE_RUN_TEXT "Lancer HolyRead maintenant"
!macroend

!macro NSIS_HOOK_PREUNINSTALL
  DetailPrint "Désinstallation de HolyRead..."
!macroend

!macro NSIS_HOOK_POSTUNINSTALL
  ; Nettoyage propre des raccourcis
  Delete "$DESKTOP\${PRODUCTNAME}.lnk"
  Delete "$SMPROGRAMS\HolyRead\${PRODUCTNAME}.lnk"
  RMDir "$SMPROGRAMS\HolyRead"

  ; Préservation par défaut des notes et données utilisateur (%LocalAppData%\com.holyread.desktop)
  IfSilent hr_uninstall_done
  IfFileExists "$LOCALAPPDATA\com.holyread.desktop\*.*" 0 hr_uninstall_done
    MessageBox MB_YESNO|MB_ICONQUESTION|MB_DEFBUTTON2 "Voulez-vous également supprimer vos notes, signets et préférences locales HolyRead ?$\n$\nChoisissez Non pour conserver vos données personnelles dans :$\n$LOCALAPPDATA\com.holyread.desktop" IDNO hr_uninstall_done
      RMDir /r "$LOCALAPPDATA\com.holyread.desktop"
  hr_uninstall_done:
!macroend
