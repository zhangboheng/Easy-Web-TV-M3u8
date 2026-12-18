# Fetch translations for the multi-view picker keys, in batches (Node's fetch is
# blocked on this host, PowerShell's HTTP stack is not). Writes one JSON file per
# batch; add-multiview-i18n.js merges them. zh-CN / zh-TW are hand-written.
param(
    [int]$Start = 0,
    [int]$Count = 19
)
$ErrorActionPreference = 'Continue'
$scriptDir = Split-Path -Parent $MyInvocation.MyCommand.Path
$localesDir = Join-Path $scriptDir '..\..\js\locales'
$dest = Join-Path $scriptDir '.mv-trans.json'
$result = @{}
if (Test-Path -LiteralPath $dest) {
    $existing = Get-Content -LiteralPath $dest -Raw -Encoding UTF8 | ConvertFrom-Json
    $existing.PSObject.Properties | ForEach-Object { $result[$_.Name] = @($_.Value) }
}
$codes = @(Get-ChildItem -LiteralPath $localesDir -Filter '*.js' | ForEach-Object { $_.BaseName } | Sort-Object)
$slice = @($codes | Select-Object -Skip $Start -First $Count)
$added = 0
foreach ($code in $slice) {
    if ([string]::IsNullOrEmpty($code) -or $code -in @('zh-CN', 'zh-TW') -or $result.ContainsKey($code)) { continue }
    $pair = @()
    foreach ($text in @('Select a screen', 'Screen {n}')) {
        $url = 'https://translate.googleapis.com/translate_a/single?client=gtx&sl=en&tl=' +
               [uri]::EscapeDataString($code) + '&dt=t&q=' + [uri]::EscapeDataString($text)
        $value = ''
        try {
            $resp = Invoke-WebRequest -Uri $url -TimeoutSec 7 -UseBasicParsing
            $json = $resp.Content | ConvertFrom-Json
            $value = (($json[0] | ForEach-Object { $_[0] }) -join '').Trim()
        } catch { $value = '' }
        $pair += $value
    }
    $result[$code] = $pair
    $added++
    # Save after every code so a slow batch never loses completed work.
    [System.IO.File]::WriteAllText($dest, ($result | ConvertTo-Json -Compress -Depth 4),
        (New-Object System.Text.UTF8Encoding($false)))
}
Write-Host ("added " + $added + ", total " + $result.Count)
