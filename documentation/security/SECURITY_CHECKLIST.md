# Security Checklist for GitHub Repository

## ✅ Pre-Commit Security Audit

### Critical Files to Verify Are NOT Committed

1. **Private Keys & Wallets**
   - ✅ `backend/wallets/*.json` - Already in .gitignore
   - ✅ `fathomNPMRECOVERY.txt` - Already in .gitignore (contains private keys)
   - ✅ `pairs.txt` - Already in .gitignore
   - ✅ `*.key`, `*.pem`, `*.p12` - Already in .gitignore

2. **Environment Variables**
   - ✅ `.env`, `.env.local`, `.env.*` - Already in .gitignore
   - ✅ `backend/.env*` - Already in .gitignore

3. **Secrets & Credentials**
   - ✅ `**/secrets/` - Already in .gitignore
   - ✅ `**/*secret*`, `**/*credential*`, `**/*password*` - Already in .gitignore

### ⚠️ Files That Need Review

1. **`research/babylon/env_config`**
   - Contains database password: `babylon_dev_password`
   - This is a local dev password, but consider removing or using placeholders
   - **Action**: Review if this should be committed (it's in research folder, likely safe)

2. **Wallet Files**
   - `backend/wallets/abysssnum.json`
   - `backend/wallets/fathmnum.json`
   - These are already in .gitignore, but verify they're not tracked

### ✅ Safe to Commit

- All code files that read from `process.env` (no hardcoded secrets)
- Example/template files with placeholder values
- Test files with mock credentials
- Documentation files

## 🔒 Security Best Practices

### Before Pushing to GitHub

1. **Verify .gitignore is working:**
   ```powershell
   git status --ignored
   ```

2. **Check for accidentally tracked sensitive files:**
   ```powershell
   git ls-files | Select-String -Pattern "\.env|\.key|\.pem|wallets|secret"
   ```

3. **Review recent commits for secrets:**
   ```powershell
   git log --all --full-history --source -- "*.env" "*.key" "wallets/*"
   ```

4. **If secrets were committed in the past:**
   - Rotate all exposed keys immediately
   - Use `git filter-branch` or BFG Repo-Cleaner to remove from history
   - Force push (only if you're the only contributor)

### Environment Variables Reference

Create a `.env.example` file (if not exists) with placeholder values:
```env
# API Keys
OPENAI_API_KEY=your_openai_key_here
SUPABASE_SECRET_KEY=your_supabase_secret_here
FATHOM_EVM_PRIVATE_KEY=your_private_key_here

# Database
DATABASE_URL=postgresql://user:password@localhost:5432/dbname
```

## 🚨 If Secrets Were Exposed

1. **Immediately rotate:**
   - All API keys
   - Database passwords
   - Private keys
   - OAuth secrets

2. **Remove from Git history:**
   ```powershell
   # Install git-filter-repo or BFG Repo-Cleaner
   # Then remove sensitive files from history
   ```

3. **Enable GitHub secret scanning** (if using GitHub)
   - Go to Settings → Security → Secret scanning
   - Enable automatic scanning

## ✅ Final Checklist Before Push

- [ ] No `.env` files in repository
- [ ] No private keys in code
- [ ] No hardcoded passwords
- [ ] Wallet files are ignored
- [ ] `.gitignore` is up to date
- [ ] All secrets are in environment variables
- [ ] Reviewed `git status` for unexpected files
- [ ] Created `.env.example` with placeholders (if needed)
