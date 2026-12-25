# Signing the Android app

Android only installs an update that is signed with the same key as the app already on the phone.

## Make the key (once)
In your own terminal, from the project folder:

```powershell
.\scripts\create-signing-key.ps1
```

It asks for a password and saves two files in `.reset-signing` in your user folder, outside the project:
`reset-release.jks` (the key) and `signing.properties` (which holds the password as plain text).

**Copy that folder somewhere safe.** If it is lost, people have to uninstall the app before they can
install a newer one. Never put either file in git or send it to anyone.

## Building
Release builds use the key by themselves. Without it they are signed with the shared React Native test key
and the build prints a warning: fine for trying things, not for handing out.

To see who signed an APK:

```powershell
& (Get-ChildItem "$env:LOCALAPPDATA\Android\Sdk\build-tools\*\apksigner.bat" | Select-Object -Last 1) verify --print-certs apps\mobile\android\app\build\outputs\apk\release\app-release.apk
```

Your own key shows `CN=RESET`. The test key shows `CN=Android Debug`.

## Moving a phone from the test key to yours
This needs one uninstall, which removes the app's data from that phone. Sign in and wait for "Synced" first.
Without an account nothing can be brought back: the export is a copy to read, the app cannot load it again.
Reminder settings, app lock and trip noticing stay on the phone, so set those up again.
