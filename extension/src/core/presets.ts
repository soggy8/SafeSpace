export const PRESET_SITES: Record<"social" | "games" | "video", string[]> = {
  social: [
    "facebook.com",
    "instagram.com",
    "tiktok.com",
    "x.com",
    "twitter.com",
    "snapchat.com",
    "reddit.com",
  ],
  games: ["steampowered.com", "roblox.com", "discord.com"],
  video: ["youtube.com", "netflix.com", "disneyplus.com", "twitch.tv"],
};

export function sitesForPresets(presets: Array<"social" | "games" | "video">): string[] {
  const sites: string[] = [];
  for (const preset of presets) {
    sites.push(...PRESET_SITES[preset]);
  }
  return sites;
}
