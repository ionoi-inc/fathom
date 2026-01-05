# Fathom Image Generation Specifications

This document defines all image requirements for Fathom across different platforms and use cases.

## Brand Guidelines

### Color Palette
- **Primary**: Electric Blue (`#00f3ff`) - Main brand color
- **Background**: Void Black (`#050505`) - Primary background
- **Accent**: Burn Orange (`#ff3e00`) - Secondary accent (optional)
- **Text**: White (`#ffffff`) / Gray (`#ededed`) - Text colors

### Style Guide
- **Aesthetic**: Futuristic, tech-forward, minimal, professional
- **Mood**: Autonomous, intelligent, precise, cutting-edge
- **Visual Elements**: Abstract tech patterns, geometric shapes, neural network aesthetics
- **Typography**: Bold, modern, monospace-friendly

## Image Specifications

### 1. Profile Picture (PFP)
**Dimensions**: 400x400px (1:1 ratio)
**Format**: PNG with transparency
**File Size**: < 500KB recommended
**Use Cases**:
- Farcaster profile picture
- Discord bot avatar
- Twitter/X profile picture
- General avatar usage

**Content Requirements**:
- Fathom logo or brand mark
- Electric blue primary color
- Void black background
- Clean, recognizable at small sizes
- Should work on both light and dark backgrounds

---

### 2. Banner Image
**Dimensions**: 1500x500px (3:1 ratio)
**Format**: PNG or JPG
**File Size**: < 2MB recommended
**Use Cases**:
- Farcaster profile banner
- Twitter/X header image
- Discord server banner
- Website hero background (optional)

**Content Requirements**:
- "FATHOM" branding prominently displayed
- Tagline: "Autonomous Launch Controller" or "Dual-Persona Engine"
- Abstract tech aesthetic
- Electric blue accents
- Void black base
- Safe zone: Keep important text/elements within 1200x400px center area

---

### 3. OG Image (Open Graph)
**Dimensions**: 1200x630px (1.91:1 ratio)
**Format**: PNG or JPG
**File Size**: < 1MB recommended
**Use Cases**:
- Social media link previews (Twitter, Facebook, LinkedIn)
- Website embeds
- Link sharing cards

**Content Requirements**:
- Fathom logo
- Title: "FATHOM | Autonomous Launch Controller"
- Subtitle/description
- Brand colors (electric blue, void black)
- Professional, shareable design
- Text should be readable at thumbnail size

---

### 4. Favicon
**Dimensions**:
- 32x32px (standard)
- 16x16px (legacy)
- 48x48px (high DPI)
- 180x180px (Apple Touch Icon)

**Format**: ICO (multi-size) or PNG
**File Size**: < 100KB
**Use Cases**:
- Browser tab icon
- Bookmarks
- Mobile home screen icon

**Content Requirements**:
- Simplified Fathom logo/mark
- High contrast for visibility at small sizes
- Works on both light and dark backgrounds

---

### 5. Discord Server Icon
**Dimensions**: 512x512px (1:1 ratio)
**Format**: PNG or JPG
**File Size**: < 1MB
**Use Cases**:
- Discord server icon
- Discord bot avatar (alternative)

**Content Requirements**:
- Fathom branding
- Electric blue theme
- Recognizable at server list size
- Professional appearance

---

### 6. Farcaster Frame Image
**Dimensions**: 1200x1200px (1:1 ratio)
**Format**: PNG or JPG
**File Size**: < 2MB
**Use Cases**:
- Farcaster Frames
- Interactive cast images

**Content Requirements**:
- Square format optimized for frames
- Brand consistent
- Can include interactive elements
- Electric blue and void black theme

---

## Platform-Specific Requirements

### Farcaster
- **Profile Picture**: 400x400px PNG (transparent background recommended)
- **Banner**: 1500x500px JPG/PNG
- **Frame Images**: 1200x1200px (1:1 ratio)
- **Cast Images**: 1200x1200px or 1200x630px depending on use case

### Discord
- **Bot Avatar**: 512x512px PNG (transparent background)
- **Server Icon**: 512x512px PNG/JPG
- **Server Banner**: 960x540px (16:9 ratio) - optional
- **Emoji**: 32x32px, 64x64px, 128x128px (animated GIF supported)

### Twitter/X
- **Profile Picture**: 400x400px (displays as 200x200px)
- **Header**: 1500x500px
- **Card Image**: 1200x630px (OG image)

### General Web
- **Favicon**: Multiple sizes (16x16, 32x32, 48x48, 180x180)
- **Apple Touch Icon**: 180x180px
- **OG Image**: 1200x630px
- **Twitter Card**: 1200x630px

## Technical Notes

### File Naming Convention
- Use lowercase, hyphens: `fathom-profile-picture.png`
- Include size in filename if multiple sizes: `fathom-favicon-32x32.png`
- Version if needed: `fathom-banner-v1.jpg`

### Optimization
- Compress images for web (use tools like ImageOptim, TinyPNG)
- Use WebP format when possible for better compression
- Provide fallback PNG/JPG for compatibility

### Accessibility
- Ensure sufficient contrast ratios (WCAG AA minimum)
- Text in images should be readable without relying on color alone
- Provide alt text descriptions for all images

## Generation Workflow

1. **Create prompt** using templates in `src/lib/imagePrompts.ts`
2. **Generate image** using Nano Banana or preferred tool
3. **Resize/optimize** to exact specifications
4. **Test** on target platforms
5. **Store** in `public/` directory with appropriate naming

