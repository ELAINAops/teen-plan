param(
    [string]$Sdk = "D:\dsh\.artifacts\android-sdk",
    [string]$VersionCode = "1",
    [string]$VersionName = "0.2.0"
)

$ErrorActionPreference = "Continue"
$android = $PSScriptRoot
$root = Split-Path -Parent $android
$out = Join-Path $root "out"
# aapt2 在含中文的路径下会报找不到目录，统一放到纯英文的临时目录里构建
$work = "D:\dsh\.artifacts\apk-build"
$releaseDir = Join-Path $root "release"

if (-not (Test-Path (Join-Path $out "index.html"))) {
    throw "找不到 out\index.html，请先在项目根目录执行 npm run build"
}

Remove-Item $work -Recurse -Force -ErrorAction SilentlyContinue
New-Item -ItemType Directory -Force $work | Out-Null

# 1. 复制静态站点、资源、清单、Java 源码到英文工作目录
robocopy $out (Join-Path $work "assets") /MIR /NFL /NDL /NJH /NJS /NP | Out-Null
if ($LASTEXITCODE -ge 8) { throw "robocopy 复制静态站点失败" }
$global:LASTEXITCODE = 0

robocopy (Join-Path $android "app\src\main\res") (Join-Path $work "res") /MIR /NFL /NDL /NJH /NJS /NP | Out-Null
if ($LASTEXITCODE -ge 8) { throw "robocopy 复制 res 失败" }
$global:LASTEXITCODE = 0

Copy-Item (Join-Path $android "app\src\main\AndroidManifest.xml") (Join-Path $work "AndroidManifest.xml") -Force
New-Item -ItemType Directory -Force (Join-Path $work "java") | Out-Null
Copy-Item (Join-Path $android "app\src\main\java\com\elainaword\teenplan\MainActivity.java") (Join-Path $work "java\MainActivity.java") -Force

# 2. 找构建工具
$bt = Get-ChildItem (Join-Path $Sdk "build-tools") -Directory |
    Where-Object { Test-Path (Join-Path $_.FullName "aapt2.exe") } | Select-Object -First 1
if (-not $bt) { throw "找不到 build-tools，请检查 -Sdk" }
$aapt2 = Join-Path $bt.FullName "aapt2.exe"
$zipalign = Join-Path $bt.FullName "zipalign.exe"
$d8 = Join-Path $bt.FullName "d8.bat"
$apksigner = Join-Path $bt.FullName "apksigner.bat"
$androidJar = Get-ChildItem (Join-Path $Sdk "platform-35") -Recurse -Filter "android.jar" |
    Select-Object -First 1 -ExpandProperty FullName
if (-not $androidJar) { throw "找不到 platform-35 的 android.jar" }
Copy-Item $androidJar (Join-Path $work "android.jar") -Force
$androidJar = Join-Path $work "android.jar"
$javac = (Get-Command javac -ErrorAction Stop).Source
$keytool = (Get-Command keytool -ErrorAction Stop).Source
$jar = (Get-Command jar -ErrorAction Stop).Source
$python = "C:\Users\Elaina\.dsh\dsh-runtimes\dsh-primary-runtime\dependencies\python\python.exe"

$gen = Join-Path $work "gen"
$classes = Join-Path $work "classes"
$dex = Join-Path $work "dex"
New-Item -ItemType Directory -Force $gen, $classes, $dex | Out-Null

# 3. 签名用 keystore（只生成一次，之后一直复用；请自行备份）
$ksProject = Join-Path $android "keystore\teenplan.keystore"
if (-not (Test-Path $ksProject)) {
    New-Item -ItemType Directory -Force (Split-Path -Parent $ksProject) | Out-Null
    & $keytool -genkeypair -v -keystore $ksProject -storepass teenplan -keypass teenplan `
        -alias teenplan -keyalg RSA -keysize 2048 -validity 10000 `
        -dname "CN=TEEN PLAN, OU=Personal, O=TEEN PLAN, L=Jinan, ST=Shandong, C=CN" 2>&1 | Out-Null
    if ($LASTEXITCODE -ne 0) { throw "生成 keystore 失败" }
}
$ks = Join-Path $work "teenplan.keystore"
Copy-Item $ksProject $ks -Force

# 4. 编译资源并链接 APK
& $aapt2 compile --dir (Join-Path $work "res") -o (Join-Path $work "res.zip")
if ($LASTEXITCODE -ne 0) { throw "aapt2 compile 失败" }

& $aapt2 link -o (Join-Path $work "base.apk") `
    -I $androidJar `
    --manifest (Join-Path $work "AndroidManifest.xml") `
    --java $gen `
    --min-sdk-version 24 `
    --target-sdk-version 34 `
    --version-code $VersionCode `
    --version-name $VersionName `
    -A (Join-Path $work "assets") `
    --auto-add-overlay `
    (Join-Path $work "res.zip")
if ($LASTEXITCODE -ne 0) { throw "aapt2 link 失败" }

# 5. 编译 Java 并转成 dex
$rJava = Join-Path $gen "com\elainaword\teenplan\R.java"
& $javac --release 11 -encoding UTF-8 -classpath $androidJar -d $classes (Join-Path $work "java\MainActivity.java") $rJava
if ($LASTEXITCODE -ne 0) { throw "javac 失败" }

& $jar cf (Join-Path $work "classes.jar") -C $classes .
if ($LASTEXITCODE -ne 0) { throw "jar 打包 class 失败" }

& $d8 --release --lib $androidJar --min-api 24 --output $dex (Join-Path $work "classes.jar")
if ($LASTEXITCODE -ne 0) { throw "d8 失败" }

# 6. 把 classes.dex 塞进 APK
& $python -c "import zipfile,sys; z=zipfile.ZipFile(sys.argv[1],'a',zipfile.ZIP_DEFLATED); z.write(sys.argv[2],'classes.dex'); z.close()" `
    (Join-Path $work "base.apk") (Join-Path $dex "classes.dex")
if ($LASTEXITCODE -ne 0) { throw "写入 classes.dex 失败" }

# 7. 对齐 + 签名
& $zipalign -f -p 4 (Join-Path $work "base.apk") (Join-Path $work "aligned.apk")
if ($LASTEXITCODE -ne 0) { throw "zipalign 失败" }

New-Item -ItemType Directory -Force $releaseDir | Out-Null
$final = Join-Path $releaseDir "TEEN PLAN.apk"
if (Test-Path $final) { Remove-Item $final -Force }

& $apksigner sign --ks $ks --ks-key-alias teenplan --ks-pass pass:teenplan `
    --key-pass pass:teenplan --min-sdk-version 24 --out $final (Join-Path $work "aligned.apk")
if ($LASTEXITCODE -ne 0) { throw "apksigner 签名失败" }

& $apksigner verify --print-certs $final
if ($LASTEXITCODE -ne 0) { throw "APK 校验失败" }

Write-Host "APK 已生成：$final（$([math]::Round((Get-Item $final).Length / 1MB, 2)) MB）"
