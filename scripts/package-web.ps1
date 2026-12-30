param([switch]$Pages,[switch]$PrivateRacket,[switch]$OpenSource)
$ErrorActionPreference = 'Stop'
Set-Location (Join-Path $PSScriptRoot '..')
$root=New-Item -ItemType Directory -Force artifacts
if($PrivateRacket -and $Pages){throw 'Private inference requires its own server'}
if($OpenSource -and !$Pages){throw 'Open source preview requires -Pages'}
$env:VITE_OPEN_SOURCE=if($OpenSource){'1'}else{'0'}
$env:VITE_PRIVATE_RACKET=if($PrivateRacket){'1'}else{'0'}
$target=if($OpenSource){'pages-open'}elseif($Pages){'pages'}elseif($PrivateRacket){'private-web'}else{'web-demo'}
$site=Join-Path $root.FullName $target
$env:VITE_PAGES=if($Pages){'1'}else{'0'}
if($OpenSource){
 if(!$env:VITE_LIVE_URL){$env:VITE_LIVE_URL='https://shuttlemotion-live.shuttlemotion.workers.dev'}
 if($env:VITE_LIVE_URL -notmatch '^https://[a-z0-9.-]+\.workers\.dev$|^http://127\.0\.0\.1:\d+$'){throw 'Invalid Worker URL'}
}
# Pages uses the full local toolset. Keep restricted demo targets separate.
$mode=if($OpenSource){'pages'}else{'demo'}
& node node_modules/vite/bin/vite.js build --mode $mode --outDir "artifacts/$target"
if($LASTEXITCODE){throw 'Build failed'}
$allow=@(
 'alps_field.hdr','secluded_beach.hdr','forest.jpg','sea.jpg',
 'EZ-Tree-LICENSE.txt','Motion-Credits.txt','Three-LICENSE.txt','ONNX-Runtime-LICENSE.txt','MediaPipe-LICENSE.txt',
 'players/0.glb','players/1.glb','players/2.glb','models/pose.task',
 'views/0.jpg','views/1.jpg','views/2.jpg','views/3.jpg','views/4.jpg','views/roster.jpg','views/forest.mp3','views/coast.ogg',
 'vision/vision_wasm_internal.js','vision/vision_wasm_internal.wasm','vision/vision_wasm_module_internal.js','vision/vision_wasm_module_internal.wasm',
 'vision/ort/ort-wasm-simd-threaded.mjs','vision/ort/ort-wasm-simd-threaded.wasm'
)
foreach($item in $allow){
 $dest=Join-Path $site $item
 New-Item -ItemType Directory -Force (Split-Path $dest -Parent) | Out-Null
 Copy-Item -LiteralPath (Join-Path 'public' $item) -Destination $dest
}
New-Item -ItemType File -Path (Join-Path $site '.nojekyll') -Force | Out-Null
if($Pages){
 $html=Join-Path $site 'index.html'
 $content=(Get-Content -Raw -Encoding utf8 $html).Replace('ws://127.0.0.1:* ws://localhost:*','https://0.peerjs.com wss://0.peerjs.com')
 if($OpenSource){
  $backend=$env:VITE_LIVE_URL
  $content=$content.Replace('https://0.peerjs.com wss://0.peerjs.com',($backend+' '+$backend.Replace('http','ws')))
 }
 Set-Content -LiteralPath $html -Value $content -Encoding utf8
 foreach($module in 'peerjs','peerjs-js-binarypack','eventemitter3','@msgpack/msgpack','webrtc-adapter','sdp'){
  $license=Get-ChildItem -Path "node_modules/$module/LICENSE*" -File|Select-Object -First 1
  Copy-Item -LiteralPath $license.FullName -Destination (Join-Path $site ($module.Replace('/','-')+'-LICENSE.txt'))
 }
}
if(Get-ChildItem $site -Recurse -Force -File | Where-Object {$_.Extension -in '.pt','.onnx','.json','.map','.mp4','.webm','.env','.zip','.npz','.py','.ts','.db','.sqlite'}){throw 'Unexpected file in demo'}
if($Pages){
 # Never mix artifacts from the open-source preview and normal Pages.
 $dir='.racket-work/wrist-head-export'
 $pair=@{
  'racket.onnx'='b2b5de5090780ede88e7232b5d2f8dcd277ce2bad46fe68b4f2abdf4267a7ac6'
  'racket.json'='c4384ad4597d28a96c3ce07fef7ed9dbdbc7a5e61c55fadec86efd5942ab19dd'
 }
 if($OpenSource){
  $dir='public/models/racket'
  $pair=@{
  'racket.onnx'='7ff14055525ed36fe757c984317f13a3d45d6f08f6f4fef5030f1563c7d2a1a4'
  'racket.json'='cf51a7af939bbaa5ac42fbc4520724aae18aba4c2dae0d9b3cddce8b622658b3'
  }
 }
 $destination=New-Item -ItemType Directory -Force -Path (Join-Path $site 'models/racket')
 foreach($item in $pair.Keys){
  $source=Join-Path $dir $item
  if((Get-FileHash -LiteralPath $source).Hash -ne $pair[$item]){throw "Unexpected Pages racket file $item"}
  Copy-Item -LiteralPath $source -Destination $destination.FullName
 }
 Copy-Item -LiteralPath 'public/RacketVision-LICENSE.txt' -Destination $site
 if($OpenSource){
  $license=if(Test-Path 'LICENSE'){'LICENSE'}else{'.racket-work/p8-source/LICENSE'}
  Copy-Item -LiteralPath $license -Destination (Join-Path $site 'AGPL-3.0.txt')
  Copy-Item -LiteralPath 'scripts/OPEN_SOURCE.md' -Destination (Join-Path $site 'SOURCE.txt')
  Copy-Item -LiteralPath 'COPYRIGHT.txt' -Destination $site
  Copy-Item -LiteralPath 'scripts/about.html' -Destination (Join-Path $site 'about.html')
  & python scripts/package-source.py @allow
  if($LASTEXITCODE){throw 'Matching AGPL source required for Pages'}
 }
}
if($Pages -or $PrivateRacket){Get-FileHash (Join-Path $site 'index.html');exit 0}
$bundle=Join-Path $root.FullName 'ShuttleMotion-Web-Demo.zip'
Compress-Archive -Path (Join-Path $site '*') -DestinationPath $bundle -Force
Get-FileHash $bundle

