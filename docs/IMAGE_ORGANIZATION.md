# Image Organization Guide

## Current Status

There are 4 PNG images in the root directory that need to be organized:
- `2168f0ce-a714-49d3-963f-a7fb1b8865bb.png`
- `2d50dfd5-f529-4603-8b06-fa150dbcaecd.png`
- `551679ea-f334-4fc7-9f2b-a0479825ef46.png`
- `754d90cf-851b-4500-ac79-c1dfcfacbaf3.png`

## Target Organization

### Folder Structure
```
public/
├── images/
│   └── brand/
│       ├── profile-picture.png    (400x400px - for Farcaster, Discord, Twitter)
│       ├── banner.png             (1500x500px - for Farcaster, Twitter, Discord)
│       ├── og-image.png           (1200x630px - for social media previews)
│       └── discord-icon.png       (512x512px - for Discord server icon)
└── og-image.png                   (copy of og-image.png for layout.tsx reference)
```

## Manual Organization Steps

1. **Create the brand folder:**
   ```powershell
   New-Item -ItemType Directory -Force -Path "public\images\brand"
   ```

2. **Move and rename the images:**
   ```powershell
   Move-Item "2168f0ce-a714-49d3-963f-a7fb1b8865bb.png" "public\images\brand\profile-picture.png"
   Move-Item "2d50dfd5-f529-4603-8b06-fa150dbcaecd.png" "public\images\brand\banner.png"
   Move-Item "551679ea-f334-4fc7-9f2b-a0479825ef46.png" "public\images\brand\og-image.png"
   Move-Item "754d90cf-851b-4500-ac79-c1dfcfacbaf3.png" "public\images\brand\discord-icon.png"
   ```

3. **Copy og-image to public root (for layout.tsx):**
   ```powershell
   Copy-Item "public\images\brand\og-image.png" "public\og-image.png"
   ```

## Image Usage

### Profile Picture (`profile-picture.png`)
- **Dimensions**: 400x400px
- **Use Cases**: Farcaster profile, Discord bot avatar, Twitter/X profile
- **Location**: `public/images/brand/profile-picture.png`

### Banner (`banner.png`)
- **Dimensions**: 1500x500px
- **Use Cases**: Farcaster banner, Twitter/X header, Discord server banner
- **Location**: `public/images/brand/banner.png`

### OG Image (`og-image.png`)
- **Dimensions**: 1200x630px
- **Use Cases**: Social media link previews, Open Graph tags
- **Locations**:
  - `public/images/brand/og-image.png` (source)
  - `public/og-image.png` (for Next.js layout.tsx reference)

### Discord Icon (`discord-icon.png`)
- **Dimensions**: 512x512px
- **Use Cases**: Discord server icon, Discord bot avatar (alternative)
- **Location**: `public/images/brand/discord-icon.png`

## Code References

The `og-image.png` is referenced in:
- `src/app/[locale]/layout.tsx` - Line 48: `${siteUrl}/og-image.png`

## Verification

After organizing, verify:
1. All 4 images are in `public/images/brand/`
2. `og-image.png` exists in both `public/images/brand/` and `public/`
3. No PNG files remain in the root directory
4. Images are properly named according to their use case

