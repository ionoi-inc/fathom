# Fix validate functions - they should return Promise<boolean>, not Promise<void>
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
    Write-Host "Fixing validate in $file..."
    $content = Get-Content $file -Raw
    # Fix validate functions - they should return Promise<boolean>
    $content = $content -replace 'validate:\s*async\s*\([^)]+\):\s*Promise<void>', 'validate: async (runtime: IAgentRuntime, message: Memory): Promise<boolean>'
    Set-Content -Path $file -Value $content -NoNewline
    Write-Host "Done: $file"
}
Write-Host "All validate functions fixed!"
