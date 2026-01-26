; Custom NSIS installer script for PaperFlow

; Set installation directory
InstallDir "$PROGRAMFILES64\PaperFlow"

; Request admin privileges if needed
RequestExecutionLevel admin

; Custom installer pages
!macro customInstall
  ; Create Prisma database directory
  CreateDirectory "$APPDATA\PaperFlow\prisma"
!macroend

!macro customUnInstall
  ; Optionally remove user data on uninstall
  ; RMDir /r "$APPDATA\PaperFlow"
!macroend
