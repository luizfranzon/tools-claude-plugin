import assert from "node:assert/strict";
import { test } from "node:test";
import { AppError } from "../../shared/errors";
import { pickWebView } from "./android-webview";

const webView = (pid: number) => ({ pid: () => pid, pkg: () => "br.app" });

test("usa a única WebView aberta quando o pid não é informado", () => {
  const only = webView(10);
  assert.equal(pickWebView([only], undefined), only);
});

test("escolhe a WebView pelo pid", () => {
  const wanted = webView(20);
  assert.equal(pickWebView([webView(10), wanted], 20), wanted);
});

test("recusa quando não há WebView, o pid não existe ou há várias sem pid", () => {
  assert.throws(() => pickWebView([], undefined), AppError);
  assert.throws(() => pickWebView([webView(10)], 99), AppError);
  assert.throws(() => pickWebView([webView(10), webView(20)], undefined), AppError);
});
