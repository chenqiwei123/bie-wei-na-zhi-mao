$ErrorActionPreference = "Stop"
$owner = "chenqiwei123"; $repo = "bie-wei-na-zhi-mao"
$root  = "D:\AI\game\bie-wei-na-zhi-mao-source"

$creds = Get-Content "$env:USERPROFILE\.git-credentials" -Encoding UTF8 | Where-Object { $_ -match 'github\.com' }
$tok = (($creds[0] -replace '^https://','') -replace '@github\.com$','')
$tok = ($tok -split ':')[-1]
$H = @{ Authorization = "Bearer $tok"; "User-Agent" = "bfm-desk"; Accept = "application/vnd.github+json" }

function Api($method, $path, $body) {
  $p = @{ Method = $method; Uri = "https://api.github.com$path"; Headers = $H }
  if ($body) { $p.Body = ($body | ConvertTo-Json -Depth 30 -Compress); $p.ContentType = "application/json" }
  Invoke-RestMethod @p
}
function BlobSha([byte[]]$bytes) {
  $sha = [Security.Cryptography.SHA1]::Create()
  $hdr = [Text.Encoding]::UTF8.GetBytes("blob " + $bytes.Length + [char]0)
  $all = New-Object byte[] ($hdr.Length + $bytes.Length)
  [Array]::Copy($hdr, 0, $all, 0, $hdr.Length)
  [Array]::Copy($bytes, 0, $all, $hdr.Length, $bytes.Length)
  return ([BitConverter]::ToString($sha.ComputeHash($all)) -replace '-','').ToLower()
}

$skipDirs = @('.git','node_modules','dist','_shots','srcclone','_fortify','qa')

function PushDir([string]$branch, [string]$dir, [string]$msg, [string]$prefix) {
  $head = Api "GET" "/repos/$owner/$repo/git/ref/heads/$branch"
  $headSha = $head.object.sha
  $treeAll = Api "GET" "/repos/$owner/$repo/git/trees/$headSha`?recursive=1"
  $remote = @{}
  foreach ($e in $treeAll.tree) { if ($e.type -eq 'blob') { $remote[$e.path] = $e.sha } }

  $entries = @(); $up = 0; $same = 0
  $files = Get-ChildItem -LiteralPath $dir -Recurse -File | Where-Object {
    $rel = $_.FullName.Substring($dir.Length + 1) -replace '\\','/'
    $bad = ($rel -split '/') | Where-Object { $skipDirs -contains $_ }
    (-not $bad) -and ($rel -notmatch '\.bak') -and ($rel -notmatch '^_shots\d+') -and ($rel -notmatch '^_diff_|^_j_') -and ($rel -notmatch '(^|/)\.')
  }
  foreach ($f in $files) {
    $rel = $f.FullName.Substring($dir.Length + 1) -replace '\\','/'
    $path = if ($prefix) { "$prefix/$rel" } else { $rel }
    if ($path -match '[\u4e00-\u9fff]') { continue }   # 中文目录名本地乱码，不参与同步
    $bytes = [IO.File]::ReadAllBytes($f.FullName)
    $sha = BlobSha $bytes
    if ($remote.ContainsKey($path) -and $remote[$path] -eq $sha) { $same++; continue }
    $b64 = [Convert]::ToBase64String($bytes)
    $r = Api "POST" "/repos/$owner/$repo/git/blobs" @{ content = $b64; encoding = "base64" }
    $entries += @{ path = $path; mode = "100644"; type = "blob"; sha = $r.sha }
    $up++
    Write-Host ("  + " + $path)
  }
  # 远端有、本地没有 → 删除
  $del = 0
  foreach ($k in $remote.Keys) {
    if ($prefix -and -not $k.StartsWith("$prefix/")) { continue }
    if (-not $prefix -and $k.Contains('/')) { continue }
    $localPath = if ($prefix) { $dir + "\" + ($k.Substring($prefix.Length + 1) -replace '/','\') } else { $dir + "\" + ($k -replace '/','\') }
    if (-not (Test-Path -LiteralPath $localPath)) { $entries += @{ path = $k; mode = "100644"; type = "blob"; sha = $null }; $del++; Write-Host ("  - " + $k) }
  }

  if ($entries.Count -eq 0) { Write-Host "$branch 无变化（相同 $same）"; return }
  $tree = Api "POST" "/repos/$owner/$repo/git/trees" @{ base_tree = $treeAll.sha; tree = $entries }
  $commit = Api "POST" "/repos/$owner/$repo/git/commits" @{ message = $msg; tree = $tree.sha; parents = @($headSha) }
  Api "PATCH" "/repos/$owner/$repo/git/refs/heads/$branch" @{ sha = $commit.sha; force = $true } | Out-Null
  Write-Host "$branch => $($commit.sha.Substring(0,7))  改动 $up / 删除 $del / 未变 $same"
}

PushDir "source" $root "feat: v1.2.1 好友榜上传/自榜高亮/刷新按钮、猫造型与眼睛重绘、README补排行榜与加固说明" ""
PushDir "main" "$root\pwa" "chore: 网页版 v1.2.1" ""
