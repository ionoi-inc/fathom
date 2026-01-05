/**
 * Image Generation Prompts for Fathom Brand Assets
 *
 * These prompts are designed for use with Nano Banana or similar AI image generation tools.
 * Each prompt includes specific requirements for brand consistency.
 */

export interface ImagePrompt {
    name: string;
    description: string;
    prompt: string;
    negativePrompt?: string;
    dimensions: { width: number; height: number };
    aspectRatio: string;
}

const BRAND_BASE = "Fathom, autonomous launch controller, dual-persona AI engine, futuristic trading system";
const COLOR_PALETTE = "electric blue (#00f3ff), void black (#050505), white accents, neon glow effects";
const STYLE_BASE = "futuristic, tech-forward, minimal, professional, cyberpunk aesthetic, neural network patterns, abstract geometric shapes, high-tech interface";

export const imagePrompts: Record<string, ImagePrompt> = {
    profilePicture: {
        name: "Profile Picture",
        description: "400x400px profile picture for Farcaster, Discord, and social media",
        prompt: `${BRAND_BASE}, profile picture, logo design, ${COLOR_PALETTE}, ${STYLE_BASE}, centered composition, clean background, transparent or void black background, recognizable at small sizes, professional brand mark`,
        negativePrompt: "cluttered, busy, text-heavy, low contrast, blurry, distorted",
        dimensions: { width: 400, height: 400 },
        aspectRatio: "1:1"
    },
    banner: {
        name: "Banner Image",
        description: "1500x500px banner for Farcaster, Twitter/X, and Discord server",
        prompt: `${BRAND_BASE}, banner design, horizontal layout, ${COLOR_PALETTE}, ${STYLE_BASE}, "FATHOM" text prominently displayed, tagline "Autonomous Launch Controller", abstract tech patterns, neural network visualization, geometric shapes, electric blue glow effects, void black background, cinematic composition`,
        negativePrompt: "cluttered text, low resolution, busy patterns, distracting elements, poor readability",
        dimensions: { width: 1500, height: 500 },
        aspectRatio: "3:1"
    },
    ogImage: {
        name: "Open Graph Image",
        description: "1200x630px OG image for social media link previews",
        prompt: `${BRAND_BASE}, social media card, link preview image, ${COLOR_PALETTE}, ${STYLE_BASE}, "FATHOM" title, "Autonomous Launch Controller" subtitle, professional presentation, shareable design, clean layout, brand logo, electric blue accents, void black background, readable text at thumbnail size`,
        negativePrompt: "unreadable text, cluttered, low contrast, blurry, unprofessional",
        dimensions: { width: 1200, height: 630 },
        aspectRatio: "1.91:1"
    },
    favicon: {
        name: "Favicon",
        description: "Multi-size favicon for browser tabs and bookmarks",
        prompt: `${BRAND_BASE}, favicon, icon design, simplified logo, ${COLOR_PALETTE}, ${STYLE_BASE}, minimal design, high contrast, recognizable at 16x16px, geometric shapes, electric blue on void black, clean and simple`,
        negativePrompt: "complex details, low contrast, blurry, unrecognizable at small size",
        dimensions: { width: 32, height: 32 },
        aspectRatio: "1:1"
    },
    discordIcon: {
        name: "Discord Server Icon",
        description: "512x512px icon for Discord server",
        prompt: `${BRAND_BASE}, Discord server icon, ${COLOR_PALETTE}, ${STYLE_BASE}, circular composition, brand logo, electric blue theme, void black background, professional gaming/tech aesthetic, recognizable at server list size`,
        negativePrompt: "cluttered, text-heavy, low contrast, blurry",
        dimensions: { width: 512, height: 512 },
        aspectRatio: "1:1"
    },
    farcasterFrame: {
        name: "Farcaster Frame Image",
        description: "1200x1200px image for Farcaster Frames",
        prompt: `${BRAND_BASE}, Farcaster frame, square format, ${COLOR_PALETTE}, ${STYLE_BASE}, interactive design elements, brand consistent, electric blue accents, void black base, modern UI elements, can include buttons or interactive zones`,
        negativePrompt: "cluttered, unreadable, low contrast, blurry",
        dimensions: { width: 1200, height: 1200 },
        aspectRatio: "1:1"
    }
};

/**
 * Get a formatted prompt string for image generation
 */
export function getImagePrompt(key: keyof typeof imagePrompts): string {
    const prompt = imagePrompts[key];
    return prompt.prompt;
}

/**
 * Get full prompt details including negative prompt
 */
export function getFullPrompt(key: keyof typeof imagePrompts): ImagePrompt {
    return imagePrompts[key];
}

/**
 * Get all available image prompt keys
 */
export function getAvailablePrompts(): string[] {
    return Object.keys(imagePrompts);
}

