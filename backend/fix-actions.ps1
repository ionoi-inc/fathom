# Batch fix for ElizaOS v1.7.2 API migration
$files = @(
    "src/actions/analyzeSentiment.ts",
    "src/actions/evaluateCopyTrade.ts",
    "src/actions/executePaperTrade.ts",
    "src/actions/generateSignal.ts",
    "src/actions/readFile.ts",
    "src/actions/searchCodebase.ts",
    "src/actions/writeFile.ts"
)

foreach ($file in $files) {
    Write-Host "Fixing $file..."
    $content = Get-Content $file -Raw
    $content = $content -replace 'Promise<boolean>', 'Promise<void>'
    $content = $content -replace '\s+return\s+(true|false);', ''
    $content = $content -replace '\{\s*user:', '{ name:'
    Set-Content -Path $file -Value $content -NoNewline
    Write-Host "Done: $file"
}
Write-Host "All files fixed!"
