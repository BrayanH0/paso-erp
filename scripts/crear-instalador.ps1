# Entrega local 1.3.0 (15/11/2026), reemplazada por la publicación web en Railway (CC-08). Se conserva por historia; ya no es la forma de publicar PASO.
param(
    [Parameter(Mandatory)][string]$Fuente,
    [Parameter(Mandatory)][string]$CarpetaNode
)
$ErrorActionPreference = 'Stop'
$projectRoot = [IO.Path]::GetFullPath((Join-Path $PSScriptRoot '..'))
$sourceZip = (Resolve-Path -LiteralPath $Fuente).ProviderPath
$nodeRoot = (Resolve-Path -LiteralPath $CarpetaNode).ProviderPath
$version = (Get-Content -Raw -Encoding UTF8 -LiteralPath (Join-Path $projectRoot 'package.json') | ConvertFrom-Json).version
if ($version -notmatch '^\d+\.\d+\.\d+$') { throw 'Versión de PASO inválida.' }

$nodeFiles = [ordered]@{
    'node-v24.22.3-x64.msi' = '4a1ab5bdec5434bae58efae6c3e5077a011f6f1e76d2b47b7b10af043f7db545'
    'node-v24.22.3-arm64.msi' = '6f36bfd098e103dc221ef9632c470a0879be88096c542d93c8802146d028da77'
}
foreach ($entry in $nodeFiles.GetEnumerator()) {
    $file = Join-Path $nodeRoot $entry.Key
    if ((Get-FileHash -LiteralPath $file -Algorithm SHA256).Hash -ine $entry.Value) {
        throw "El SHA-256 del MSI oficial no coincide: $($entry.Key)"
    }
}

Add-Type -AssemblyName System.IO.Compression.FileSystem
$source = [IO.Compression.ZipFile]::OpenRead($sourceZip)
try {
    $packageEntry = $source.GetEntry('PASO-ERP/package.json')
    if (!$packageEntry -or !$source.GetEntry('PASO-ERP/CONTENIDO-SHA256.txt')) {
        throw 'Usa el ZIP generado con scripts/crear-entrega.ps1.'
    }
    $reader = [IO.StreamReader]::new($packageEntry.Open())
    try { $sourceVersion = ($reader.ReadToEnd() | ConvertFrom-Json).version }
    finally { $reader.Dispose() }
    if ($sourceVersion -ne $version) { throw 'El ZIP de código fuente tiene una versión distinta.' }
} finally { $source.Dispose() }
$sourceHash = (Get-FileHash -LiteralPath $sourceZip -Algorithm SHA256).Hash

$framework = Join-Path $env:WINDIR 'Microsoft.NET/Framework/v4.0.30319'
$compiler = Join-Path $framework 'csc.exe'
if (!(Test-Path -LiteralPath $compiler -PathType Leaf)) { throw 'No se encontró el compilador C# de .NET Framework.' }
$outputRoot = Join-Path $projectRoot 'entrega'
[IO.Directory]::CreateDirectory($outputRoot) | Out-Null
$name = "PASO-ERP-$version-instalar-Windows.zip"
$result = Join-Path $outputRoot $name
if ((Test-Path -LiteralPath $result) -or (Test-Path -LiteralPath "$result.sha256")) {
    throw "Ya existe la entrega $name."
}

$scratchRoot = Join-Path $projectRoot '.artifacts'
$scratch = Join-Path $scratchRoot ('instalador-' + [guid]::NewGuid().ToString('N'))
[IO.Directory]::CreateDirectory($scratch) | Out-Null
try {
    $buildInfo = Join-Path $scratch 'DatosPaquete.cs'
    $exe = Join-Path $scratch 'Instalar-PASO-ERP.exe'
    [IO.File]::WriteAllText($buildInfo, @"
[assembly: System.Reflection.AssemblyTitle("Instalar PASO ERP")]
[assembly: System.Reflection.AssemblyProduct("PASO ERP")]
[assembly: System.Reflection.AssemblyFileVersion("$version.0")]
internal static class DatosPaquete
{
    internal const string Version = "$version";
    internal const string Sha256 = "$sourceHash";
}
"@)
    $compilerArgs = @(
        '/nologo', '/target:winexe', '/platform:anycpu', '/optimize+', '/codepage:65001',
        "/out:$exe", "/resource:$sourceZip,PASO.ERP.Fuente",
        '/reference:System.Drawing.dll', '/reference:System.Windows.Forms.dll',
        '/reference:System.IO.Compression.dll', '/reference:System.IO.Compression.FileSystem.dll',
        (Join-Path $PSScriptRoot 'InstaladorWindows.cs'), $buildInfo
    )
    & $compiler @compilerArgs
    if ($LASTEXITCODE -ne 0) { throw 'No se pudo compilar el instalador.' }

    $stagedZip = Join-Path $scratch $name
    $stream = [IO.File]::Open($stagedZip,[IO.FileMode]::CreateNew)
    $zip = [IO.Compression.ZipArchive]::new($stream,[IO.Compression.ZipArchiveMode]::Create,$false)
    try {
        [IO.Compression.ZipFileExtensions]::CreateEntryFromFile($zip,$exe,'Instalar-PASO-ERP.exe') | Out-Null
        [IO.Compression.ZipFileExtensions]::CreateEntryFromFile($zip,$sourceZip,'PASO-ERP-fuente.zip') | Out-Null
        [IO.Compression.ZipFileExtensions]::CreateEntryFromFile($zip,(Join-Path $projectRoot 'docs/historico/INSTALADOR_WINDOWS.md'),'LEEME_INSTALACION.md') | Out-Null
        foreach ($nodeName in $nodeFiles.Keys) {
            [IO.Compression.ZipFileExtensions]::CreateEntryFromFile(
                $zip,(Join-Path $nodeRoot $nodeName),"requisitos/$nodeName",[IO.Compression.CompressionLevel]::NoCompression
            ) | Out-Null
        }
    } finally { $zip.Dispose(); $stream.Dispose() }

    $hash = (Get-FileHash -LiteralPath $stagedZip -Algorithm SHA256).Hash.ToLowerInvariant()
    [IO.File]::Move($stagedZip,$result)
    [IO.File]::WriteAllText("$result.sha256","$hash  $name`n",[Text.UTF8Encoding]::new($false))
    Get-Item -LiteralPath $result,"$result.sha256" | Select-Object FullName,Length
} finally {
    $resolved = (Resolve-Path -LiteralPath $scratch).ProviderPath
    if ($resolved -eq $scratch -and [IO.Path]::GetDirectoryName($resolved) -eq $scratchRoot) {
        Remove-Item -LiteralPath $resolved -Recurse -ErrorAction Stop
    }
}
