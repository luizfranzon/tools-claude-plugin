import type { Tool } from "../core/tool";
import { androidEvalTool, androidScreenshotTool, androidWebViewsTool } from "./android/android.tools";
import { chromeEvalTool, chromeScreenshotTool, chromeStatusTool, chromeTabsTool } from "./chrome/chrome.tools";
import { chromeConsoleTool, chromeNetworkTool } from "./chrome/inspection.tools";
import { figmaExportImageTool } from "./figma/figma-export.tool";
import { figmaExtractTool } from "./figma/figma.tool";
import { pingTool } from "./ping/ping.tool";
import { youtubeSubtitlesTool } from "./youtube/youtube.tool";

export const tools: Tool[] = [
  pingTool,
  chromeStatusTool,
  chromeTabsTool,
  chromeEvalTool,
  chromeScreenshotTool,
  chromeConsoleTool,
  chromeNetworkTool,
  androidWebViewsTool,
  androidEvalTool,
  androidScreenshotTool,
  figmaExtractTool,
  figmaExportImageTool,
  youtubeSubtitlesTool,
];
