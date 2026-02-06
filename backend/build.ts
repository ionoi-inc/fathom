import { $ } from "bun";
import { existsSync } from "fs";
import { rm } from "fs/promises";

// Clean dist directory
if (existsSync("dist")) {
  console.log("Cleaning dist directory...");
  await rm("dist", { recursive: true });
}

// Build with TypeScript compiler
console.log("Building TypeScript...");
await $`bunx tsc`;

console.log("✅ Build complete!");
