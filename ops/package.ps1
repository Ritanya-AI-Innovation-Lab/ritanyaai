$ErrorActionPreference='Stop'
Set-Location (Join-Path $PSScriptRoot '..')
New-Item -ItemType Directory -Force -Path release | Out-Null
$files=@('README.md','LICENSE.md','THIRD-PARTY.txt','Start Ritanya QC.cmd','Start Ritanya Services.cmd','package.json','package-lock.json','tsconfig.json','index.html','src','public','server','tests','ops','docs','Dockerfile','compose.yaml','compose.enterprise.yaml','.dockerignore','.gitignore','.env.example','.github/workflows','assistant/src','assistant/pom.xml','assistant/Dockerfile','assistant/.dockerignore')
$files += @('desktop','.gitattributes')
tar.exe -acf 'release/Ritanya-QC-Source.zip' @files
if ($LASTEXITCODE -ne 0) { throw 'Source archive failed' }
$runtime=@('README.md','LICENSE.md','THIRD-PARTY.txt','Start Ritanya QC.cmd','Start Ritanya Services.cmd','package.json','package-lock.json','ops','docs','dist','server','assistant/target/qc-assistant-1.0.0.jar')
$packages=(Get-Content -Raw package-lock.json | ConvertFrom-Json -AsHashtable).packages
foreach($path in $packages.Keys){
 if($path -and !$packages[$path].dev -and $path -notmatch 'node_modules/(@fontsource|react|lucide|scheduler)' -and (Test-Path -LiteralPath $path)){$runtime+=$path}
}
tar.exe -acf 'release/Ritanya-QC-Windows.zip' @runtime
if ($LASTEXITCODE -ne 0) { throw 'Runtime archive failed' }
foreach($zip in Get-ChildItem -LiteralPath release -Filter '*.zip'){
 $contents=tar.exe -tf $zip.FullName
 if($contents -match '(^|/)(\.env|users\.json|.*\.pem|.*\.lic|.*\.db.*|.*\.token|server\.env)$'){throw 'Unexpected sensitive path'}
 if($contents -notcontains 'Start Ritanya QC.cmd'){throw 'Missing launcher'}
 Get-FileHash -LiteralPath $zip.FullName -Algorithm SHA256
}
