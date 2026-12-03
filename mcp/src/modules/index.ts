import type { Tool } from "../core/tool";
import { androidEvalTool, androidScreenshotTool, androidWebViewsTool } from "./android/android.tools";
import { chromeEvalTool, chromeStatusTool, chromeTabsTool } from "./chrome/chrome.tools";
import { figmaExtractTool } from "./figma/figma.tool";
import { pingTool } from "./ping/ping.tool";
import { youtubeSubtitlesTool } from "./youtube/youtube.tool";

export const tools: Tool[] = [
  pingTool,
  chromeStatusTool,
  chromeTabsTool,
  chromeEvalTool,
  androidWebViewsTool,
  androidEvalTool,
  androidScreenshotTool,
  figmaExtractTool,
  youtubeSubtitlesTool,
];
