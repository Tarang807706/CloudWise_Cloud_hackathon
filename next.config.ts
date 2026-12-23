import type { NextConfig } from "next";
import { execSync } from "node:child_process";

function resolveBuildCommitSha(): string {
  const fromPlatform =
    process.env.VERCEL_GIT_COMMIT_SHA ||
    process.env.RENDER_GIT_COMMIT ||
    process.env.GIT_COMMIT_SHA;
  if (fromPlatform && fromPlatform.trim().length >= 7) {
    return fromPlatform.trim().slice(0, 7);
  }
  try {
    return execSync("git rev-parse --short=7 HEAD", {
      stdio: ["ignore", "pipe", "ignore"],
    })
      .toString()
      .trim();
  } catch {
    return "dev";
  }
}

const nextConfig: NextConfig = {
  reactStrictMode: true,
  env: {
    NEXT_PUBLIC_BUILD_COMMIT: resolveBuildCommitSha(),
  },
};

export default nextConfig;
