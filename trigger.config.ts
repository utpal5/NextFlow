import { defineConfig } from "@trigger.dev/sdk/v3";
import { prismaExtension } from "@trigger.dev/build/extensions/prisma";
import { ffmpeg } from "@trigger.dev/build/extensions/core";

export default defineConfig({
  project: "proj_sxlwtmiakpliovigtsjq",
  runtime: "node",
  logLevel: "log",
  maxDuration: 600,
  dirs: ["./src/trigger"],
  build: {
    extensions: [
      prismaExtension({ schema: "prisma/schema.prisma" }),
      ffmpeg(),
    ],
  },
});