$ErrorActionPreference = "Stop"

$sdkBuildTools = "D:\Apps\VSCodeTools\Bubblewrap\android_sdk\build-tools\36.1.0"
$zipalign = Join-Path $sdkBuildTools "zipalign.exe"
$apksigner = Join-Path $sdkBuildTools "apksigner.bat"
$keystore = "D:\Apps\VSCodeTools\DekhRekh-Keys\dekhrekh-upload.keystore"

$unsignedApk = Join-Path $PSScriptRoot "app\build\outputs\apk\release\app-release-unsigned.apk"
$alignedApk = Join-Path $PSScriptRoot "app\build\outputs\apk\release\app-release-aligned.apk"
$signedApk = Join-Path $PSScriptRoot "DekhRekh-FullShield.apk"

if (-not (Test-Path $unsignedApk)) {
    throw "Unsigned APK not found at $unsignedApk. Run .\gradlew.bat assembleRelease first."
}
if (-not (Test-Path $keystore)) {
    throw "Keystore not found at $keystore."
}

& $zipalign -f -p 4 $unsignedApk $alignedApk
if ($LASTEXITCODE -ne 0) {
    throw "zipalign failed with exit code $LASTEXITCODE"
}

Write-Host "Signing $signedApk with alias 'dekhrekh' (enter your keystore password when prompted)..."
& $apksigner sign --ks $keystore --ks-key-alias dekhrekh --out $signedApk $alignedApk
if ($LASTEXITCODE -ne 0) {
    throw "apksigner failed with exit code $LASTEXITCODE"
}

& $apksigner verify --print-certs $signedApk
if ($LASTEXITCODE -ne 0) {
    throw "APK signature verification failed."
}

Remove-Item $alignedApk -ErrorAction SilentlyContinue
Write-Host ""
Write-Host "Ready to share & install: $signedApk"
