import test from "node:test";
import assert from "node:assert/strict";
import { mkdtempSync, readFileSync, writeFileSync, rmSync } from "node:fs";
import { join } from "node:path";
import { tmpdir } from "node:os";
import { spawnSync } from "node:child_process";
import { fixture, green } from "./sqlite";
import { analyze } from "../src/domain/analytics";
import { reportHtml } from "../src/services/report";
const available = (cmd: string) =>
  spawnSync(cmd, ["--version"], { stdio: "ignore" }).error === undefined;
test(
  "printed multi-year A4 landscape PDF retains every date across both column groups",
  {
    skip: !(
      available("chromium") &&
      available("pdftotext") &&
      available("pdfinfo") &&
      spawnSync("python", ["-c", "import playwright"]).status === 0
    ),
    timeout: 180000,
  },
  () => {
    const folder = mkdtempSync(join(tmpdir(), "momentum-print-"));
    try {
      const { repo: r, setDate } = fixture("2023-01-01");
      for (let i = 0; i < 8; i++)
        r.habit(null, "Practice " + (i + 1), "circle", green, 127);
      setDate("2024-12-31");
      r.toggle(8, "2024-02-29");
      const report = analyze(
          r.data(),
          "2023-01-01",
          "2024-12-31",
          "2024-12-31",
        ),
        html = join(folder, "report.html"),
        pdf = join(folder, "report.pdf"),
        txt = join(folder, "report.txt");
      writeFileSync(html, reportHtml(report, "2024-12-31"));
      const print = spawnSync(
        "python",
        ["tests/print_chromium.py", html, pdf],
        { timeout: 120000, encoding: "utf8" },
      );
      assert.equal(print.status, 0, print.stderr);
      const meta = spawnSync("pdfinfo", [pdf], { encoding: "utf8" });
      assert.match(meta.stdout, /Page size:\s+84[12][.\d]* x 59[456]/);
      assert.equal(spawnSync("pdftotext", ["-layout", pdf, txt]).status, 0);
      const text = readFileSync(txt, "utf8"),
        matrix = text
          .split("\f")
          .filter((p) => p.includes("Daily tracking matrix"))
          .join("\n");
      for (const row of report.rows) {
        assert.equal(
          matrix
            .split("\n")
            .filter(
              (line) =>
                line.trimStart().startsWith(row.date + " ") &&
                /\b(?:Sun|Mon|Tue|Wed|Thu|Fri|Sat)\b/.test(line),
            ).length,
          2,
          row.date,
        );
      }
      assert.match(matrix, /2024-02-29\s+Thu\s+No\s+Yes\s+1\/8/);
      assert.match(text, /Calendar heatmap/);
      assert.match(text, /Missed dates/);
      assert.match(text, /Practice 8/);
    } finally {
      rmSync(folder, { recursive: true, force: true });
    }
  },
);
