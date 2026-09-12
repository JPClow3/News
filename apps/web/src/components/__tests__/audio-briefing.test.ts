import { describe, expect, it } from "vitest";
import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { AudioBriefingPlayer } from "../audio-briefing";

describe("audio briefing availability", () => {
  it("offers the transcript without simulating playback when no recording exists", () => {
    const html = renderToStaticMarkup(createElement(AudioBriefingPlayer, { topicName: "Test topic", transcript: "A short briefing.", autoPlay: true }));
    expect(html).toContain("Audio is not available yet");
    expect(html).toContain("Read transcript");
    expect(html).not.toContain("<audio");
    expect(html).not.toContain('type="range"');
  });

  it("uses a real recording and native media controls when a URL is provided", () => {
    const html = renderToStaticMarkup(createElement(AudioBriefingPlayer, { topicName: "Test topic", transcript: "A short briefing.", audioUrl: "/recording.mp3" }));
    expect(html).toContain("<audio");
    expect(html).toContain('src="/recording.mp3"');
    expect(html).toContain('controls=""');
    expect(html).not.toContain("Audio is not available yet");
  });
});
