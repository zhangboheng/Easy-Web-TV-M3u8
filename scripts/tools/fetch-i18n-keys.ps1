# Fetch translations for an arbitrary set of i18n keys, in batches (Node's fetch
# is blocked on this host, PowerShell's HTTP stack is not). Texts and cache name
# come from a JSON config so the same script can be reused for future copy.
param(
    [string]$Config = 'i18n-reader-tv.json',
    [int]$Start = 0,
    [int]$Count = 19
)
$ErrorActionPreference = 'Continue'
$scriptDir = Split-Path -Parent $MyInvocation.MyCommand.Path
$localesDir = Join-Path $scriptDir '..\..\js\locales'
$cfg = Get-Content -LiteralPath (Join-Path $scriptDir $Config) -Raw -Encoding UTF8 | ConvertFrom-Json
$texts = @($cfg.en.PSObject.Properties | ForEach-Object { $_.Value })
$cacheName = if ($cfg.cache) { $cfg.cache } else { '.i18n-keys-trans.json' }
$dest = Join-Path $scriptDir $cacheName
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
    $values = @()
    foreach ($text in $texts) {
        $url = 'https://translate.googleapis.com/translate_a/single?client=gtx&sl=en&tl=' +
               [uri]::EscapeDataString($code) + '&dt=t&q=' + [uri]::EscapeDataString($text)
        $value = ''
        try {
            $resp = Invoke-WebRequest -Uri $url -TimeoutSec 7 -UseBasicParsing
            $json = $resp.Content | ConvertFrom-Json
            $value = (($json[0] | ForEach-Object { $_[0] }) -join '').Trim()
        } catch { $value = '' }
        $values += $value
    }
    $result[$code] = $values
    $added++
    # Save after every code so a slow batch never loses completed work.
    [System.IO.File]::WriteAllText($dest, ($result | ConvertTo-Json -Compress -Depth 4),
        (New-Object System.Text.UTF8Encoding($false)))
}
Write-Host ("added " + $added + ", total " + $result.Count)
