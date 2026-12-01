"use client";

import Icon from "@cloudscape-design/components/icon";
import { useFlash } from "@/lib/flash";

export default function ConsoleFooter() {
  const flash = useFlash();
  const mocked = (what: string) => () => flash.push({ type: "info", content: `${what} is mocked in this clone.` });
  return (
    <footer id="console-footer" className="r53-footer">
      <div className="r53-footer-left">
        <button onClick={mocked("CloudShell")}><Icon name="command-prompt" size="small" /> CloudShell</button>
        <button onClick={mocked("Agent Toolkit for AWS")}><Icon name="script" size="small" /> Agent Toolkit for AWS</button>
        <button onClick={mocked("Feedback")}>Feedback</button>
      </div>
      <div className="r53-footer-right">
        <span>© 2026, Route 53 Clone — a demo project, not affiliated with Amazon Web Services.</span>
        <button onClick={mocked("Privacy")}>Privacy</button>
        <button onClick={mocked("Terms")}>Terms</button>
        <button onClick={mocked("Cookie preferences")}>Cookie preferences</button>
      </div>
    </footer>
  );
}
