#!/usr/bin/env python3
"""
ENV LEAK SCANNER - Git Pre-commit Hook
Checks if any values from .env files appear in staged files (excluding .env itself)
This prevents accidentally committing secrets from .env into code files.
"""

import os
import re
import sys
import subprocess
from pathlib import Path

def get_staged_files():
    """Get list of staged files from git"""
    try:
        result = subprocess.run(
            ['git', 'diff', '--cached', '--name-only', '--diff-filter=ACM'],
            capture_output=True,
            text=True,
            check=True
        )
        return [f.strip() for f in result.stdout.split('\n') if f.strip()]
    except subprocess.CalledProcessError:
        return []
    except FileNotFoundError:
        print("ERROR: git not found. Make sure git is installed and in PATH.")
        sys.exit(1)

def load_env_file(filepath):
    """Load .env file and extract key=value pairs, excluding comments and empty lines"""
    secrets = {}
    if not filepath.exists():
        return secrets

    try:
        with open(filepath, 'r', encoding='utf-8', errors='ignore') as f:
            for line in f:
                line = line.strip()
                # Skip comments and empty lines
                if not line or line.startswith('#'):
                    continue

                # Parse KEY=VALUE or KEY="VALUE" or KEY='VALUE'
                match = re.match(r'^([A-Za-z0-9_]+)\s*=\s*(.+)$', line)
                if match:
                    key = match.group(1)
                    value = match.group(2).strip()

                    # Remove quotes if present
                    if (value.startswith('"') and value.endswith('"')) or \
                       (value.startswith("'") and value.endswith("'")):
                        value = value[1:-1]

                    # Only track values that could be secrets
                    # Skip empty values, booleans, localhost, and obvious non-secrets
                    if len(value) < 8:
                        continue
                    if value.lower() in ['true', 'false', 'localhost', '127.0.0.1', '0.0.0.0']:
                        continue

                    # Skip if it's a common public URL pattern (but still check for secrets in URLs)
                    if re.match(r'^https?://[a-zA-Z0-9.-]+$', value) or \
                       re.match(r'^wss?://[a-zA-Z0-9.-]+$', value):
                        # URLs might be environment-specific, so check them but mark as "public"
                        if 'localhost' in value.lower() or '127.0.0.1' in value:
                            continue  # Skip local URLs
                        # Keep public URLs if they might contain secrets (like API keys in URLs)
                        if len(value) > 50:  # Long URLs might have secrets
                            secrets[key] = value
                        # For shorter public URLs, only check if key name suggests it's a secret
                        if any(secret_word in key.lower() for secret_word in ['key', 'secret', 'token', 'password', 'passwd', 'pwd', 'auth']):
                            secrets[key] = value
                        continue

                    # Track everything else (these could be secrets)
                    secrets[key] = value
    except Exception as e:
        # If we can't read .env, that's OK - just skip it
        pass

    return secrets

def mask_secret(value, max_show=8):
    """Mask secret value for safe display"""
    if len(value) <= max_show * 2:
        return "*" * len(value)
    return value[:max_show] + "..." + value[-max_show:]

def is_public_default(value):
    """Check if value is a well-known public default (safe to hardcode)"""
    public_defaults = [
        'https://mainnet.base.org',
        'https://api.mainnet-beta.solana.com',
        'https://mainnet-beta.solana.com',
        'mainnet.base.org',
        'api.mainnet-beta.solana.com',
    ]
    return value.lower() in [d.lower() for d in public_defaults]

def scan_file_for_secrets(filepath, env_secrets):
    """Scan a file to see if any .env values appear in it"""
    findings = []

    if not filepath.exists():
        return findings

    try:
        with open(filepath, 'r', encoding='utf-8', errors='ignore') as f:
            content = f.read()
            lines = content.split('\n')

            # Check each secret from .env
            for key, secret_value in env_secrets.items():
                # Skip public defaults (these are OK to hardcode as fallbacks)
                if is_public_default(secret_value):
                    continue

                # Skip very short values (likely not secrets)
                if len(secret_value) < 16:
                    # Unless the key name suggests it's a secret
                    if not any(secret_word in key.lower() for secret_word in ['key', 'secret', 'token', 'password', 'passwd', 'pwd', 'auth', 'private']):
                        continue

                # Escape special regex characters in the secret value
                escaped_value = re.escape(secret_value)

                # Find all occurrences of this secret in the file
                for match in re.finditer(escaped_value, content):
                    line_num = content[:match.start()].count('\n') + 1
                    line_content = lines[line_num - 1] if line_num <= len(lines) else ""

                    # Skip if this is just the .env file itself or an .env.example file
                    if '.env.example' in str(filepath) or '.env.sample' in str(filepath):
                        continue

                    # Skip if it's clearly a comment mentioning the URL
                    if line_content.strip().startswith('//') or line_content.strip().startswith('#'):
                        # Check if it's just documentation
                        if 'example' in line_content.lower() or 'docs' in line_content.lower() or 'documentation' in line_content.lower():
                            continue
                        # Allow comments that are just displaying/configuring
                        if '│' in line_content or '→' in line_content:  # Deployment script display
                            continue

                    # Skip if it's setting an env var dynamically (e.g., $env:VAR = "value" or env.VAR = "value")
                    # Pattern: $env:VAR_NAME = "value" or env.VAR_NAME = "value" or process.env.VAR = "value"
                    if re.search(r'(?:env|process\.env)\.?\w+\s*[:=]\s*["\']?' + re.escape(secret_value) + r'["\']?', line_content, re.IGNORECASE):
                        continue  # Dynamic env var assignment is OK
                    if re.search(r'\$\w+:?\w+\s*=\s*["\']?' + re.escape(secret_value) + r'["\']?', line_content, re.IGNORECASE):
                        continue  # PowerShell env var assignment is OK

                    # Skip if it's just a display/echo line
                    if re.match(r'^\s*[││|→]\s*.*' + re.escape(secret_value), line_content):
                        continue  # Display lines are OK

                    findings.append({
                        'env_key': key,
                        'secret_value': secret_value,
                        'line': line_num,
                        'context': line_content[:150]  # First 150 chars
                    })
    except Exception as e:
        # Skip files that can't be read
        pass

    return findings

def main():
    # Set UTF-8 encoding for Windows console
    if sys.platform == 'win32':
        import io
        try:
            sys.stdout = io.TextIOWrapper(sys.stdout.buffer, encoding='utf-8', errors='replace')
        except:
            pass

    print("=" * 60)
    print("ENV LEAK SCANNER - Pre-commit Hook")
    print("=" * 60)
    print("\nChecking for .env values in staged files...\n")

    # Get staged files
    staged_files = get_staged_files()

    if not staged_files:
        print("No files staged for commit.")
        sys.exit(0)

    # Find .env files (check multiple common locations)
    env_files = []
    root = Path('.')
    possible_env_paths = [
        root / '.env',
        root / 'backend' / '.env',
        root / '.env.local',
        root / 'backend' / '.env.local',
    ]

    for env_path in possible_env_paths:
        if env_path.exists():
            env_files.append(env_path)

    if not env_files:
        print("⚠️  No .env file found. Skipping leak detection.")
        print("(This is OK if you use environment variables differently)")
        sys.exit(0)

    # Load secrets from all .env files
    all_secrets = {}
    for env_file in env_files:
        secrets = load_env_file(env_file)
        all_secrets.update(secrets)
        print(f"✓ Loaded {len(secrets)} secrets from {env_file}")

    if not all_secrets:
        print("⚠️  No secrets found in .env files (or .env is empty/commented).")
        print("✓ Proceeding with commit.")
        sys.exit(0)

    print(f"\nChecking {len(staged_files)} staged file(s) for leaked secrets...\n")

    # Scan staged files (excluding .env files themselves and deployment artifacts)
    findings = []
    for filepath_str in staged_files:
        filepath = Path(filepath_str)
        filepath_lower = filepath_str.lower()

        # Skip .env files themselves - they're allowed to contain secrets
        if '.env' in filepath_str and not filepath_str.endswith('.env.example'):
            continue

        # Skip deployment artifacts (these can have addresses)
        if any(artifact_dir in filepath_lower for artifact_dir in ['/deployments/', '\\deployments\\', '/artifacts/', '\\artifacts\\', '.openzeppelin']):
            continue

        # Skip markdown/docs files (documentation)
        if filepath_lower.endswith(('.md', '.mdx')):
            continue

        file_findings = scan_file_for_secrets(filepath, all_secrets)
        for finding in file_findings:
            finding['file'] = filepath_str
            findings.append(finding)

    if not findings:
        print("✅ No .env values found in staged files. Proceeding with commit.")
        sys.exit(0)

    # Found leaks - block the commit
    print("=" * 60)
    print("🚨 ENV VALUES LEAKED INTO CODE - COMMIT BLOCKED")
    print("=" * 60)
    print(f"\nFound {len(findings)} instance(s) where .env values appear in staged files:\n")

    # Group by file
    from collections import defaultdict
    by_file = defaultdict(list)
    for finding in findings:
        by_file[finding['file']].append(finding)

    for filepath, file_findings in sorted(by_file.items()):
        print(f"📄 {filepath}")
        for finding in file_findings:
            print(f"  Line {finding['line']}: Found value from .env key '{finding['env_key']}'")
            print(f"  Value: {mask_secret(finding['secret_value'])}")
            print(f"  Context: {finding['context']}")
            print()

    print("=" * 60)
    print("ACTION REQUIRED:")
    print("  1. Remove the .env values from the code files above")
    print("  2. Use environment variables or config files instead")
    print("  3. If this is intentional (e.g., example/test), use .env.example instead")
    print("  4. To bypass this check (NOT RECOMMENDED):")
    print("     git commit --no-verify")
    print("=" * 60)

    sys.exit(1)

if __name__ == '__main__':
    main()
