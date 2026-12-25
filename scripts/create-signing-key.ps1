# Makes RE:SET's own Android signing key. Run it once, in your own terminal.
# The key and its password are saved outside the project, so they can never be committed.
param([string]$Folder = (Join-Path $env:USERPROFILE '.reset-signing'))
$ErrorActionPreference = 'Stop'

$keystore = Join-Path $Folder 'reset-release.jks'
$properties = Join-Path $Folder 'signing.properties'
if ((Test-Path $keystore) -or (Test-Path $properties)) {
    Write-Host "There is already a key in $Folder. Nothing was changed."
    exit 1
}

$places = @('C:\Program Files\Android\Android Studio\jbr\bin\keytool.exe')
if ($env:JAVA_HOME) { $places = @(Join-Path $env:JAVA_HOME 'bin\keytool.exe') + $places }
$keytool = $places | Where-Object { Test-Path $_ } | Select-Object -First 1
if (-not $keytool) {
    Write-Host 'keytool was not found. Install Android Studio, or set JAVA_HOME.'
    exit 1
}

function ConvertTo-PlainText([Security.SecureString]$secure) {
    $pointer = [Runtime.InteropServices.Marshal]::SecureStringToBSTR($secure)
    try { [Runtime.InteropServices.Marshal]::PtrToStringBSTR($pointer) }
    finally { [Runtime.InteropServices.Marshal]::ZeroFreeBSTR($pointer) }
}

while ($true) {
    $password = ConvertTo-PlainText (Read-Host 'Choose a password (8 characters or more, no spaces)' -AsSecureString)
    if ($password -notmatch '^[\x21-\x7E]{8,}$') {
        Write-Host 'Use at least 8 letters, numbers or symbols, with no spaces.'
        continue
    }
    $again = ConvertTo-PlainText (Read-Host 'Type it again' -AsSecureString)
    if ($password -ceq $again) { break }
    Write-Host 'Those did not match. Try again.'
}

New-Item -ItemType Directory -Force $Folder | Out-Null
# Handed to keytool through the environment, so it does not show up in the list of running programs.
$env:RESET_KEY_PASSWORD = $password
try {
    & $keytool -genkeypair -keystore $keystore -storetype PKCS12 -alias reset -keyalg RSA -keysize 4096 -validity 10000 -dname 'CN=RESET' '-storepass:env' RESET_KEY_PASSWORD
    if ($LASTEXITCODE -ne 0) { throw 'keytool could not create the key.' }
}
finally {
    Remove-Item Env:RESET_KEY_PASSWORD
}

# A backslash has to be doubled in a properties file.
$escaped = $password.Replace('\', '\\')
[IO.File]::WriteAllText($properties, "storeFile=reset-release.jks`nkeyAlias=reset`npassword=$escaped`n", [Text.Encoding]::ASCII)

Write-Host ''
Write-Host "Your signing key is ready in $Folder"
Write-Host 'Copy that folder somewhere safe, and remember the password.'
Write-Host 'Without them you cannot update the app on phones that already have it.'
