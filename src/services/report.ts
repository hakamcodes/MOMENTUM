import { percent, type Report, type Status } from "../domain/analytics";
import { label, parse } from "../domain/dates";
export const escapeText = (s: string) =>
  s.replace(
    /[&<>"']/g,
    (c) =>
      ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[
        c
      ]!,
  );
export const legend: Record<Status, string> = {
  Completed: "Yes",
  Missed: "No",
  Pending: "Due",
  Off: "Off",
  "N/A": "N/A",
  Future: "Future",
};
function groups<T>(a: T[], size: number) {
  const out: T[][] = [];
  for (let i = 0; i < a.length; i += size) out.push(a.slice(i, i + size));
  return out;
}
function table(head: string[], body: string[][]) {
  return (
    "<table><thead><tr>" +
    head.map((h) => "<th>" + h + "</th>").join("") +
    "</tr></thead><tbody>" +
    body
      .map(
        (r) => "<tr>" + r.map((c) => "<td>" + c + "</td>").join("") + "</tr>",
      )
      .join("") +
    "</tbody></table>"
  );
}
const rate = (a: number, b: number) => (b ? percent(a, b) + "%" : "—");
export function reportHtml(r: Report, generated: string) {
  const start = r.rows[0].date,
    end = r.rows[r.rows.length - 1].date;
  const pages: string[] = [];
  function section(title: string, content: string) {
    pages.push(
      "<section><header>Momentum <span>Habit Performance Report</span></header><h1>" +
        title +
        "</h1>" +
        content +
        "</section>",
    );
  }
  section(
    "Habit Performance Report",
    "<p>" +
      label(start) +
      " – " +
      label(end) +
      " · Generated " +
      escapeText(generated) +
      "</p>" +
      table(
        [
          "Habits tracked",
          "Calendar days",
          "Scheduled",
          "Completed",
          "Missed",
          "Pending today",
          "Completion",
          "Perfect days",
        ],
        [
          [
            String(r.habits.length),
            String(r.rows.length),
            String(r.scheduled),
            String(r.completed),
            String(r.missed),
            String(r.pending),
            rate(r.completed, r.scheduled),
            String(r.perfect),
          ],
        ],
      ),
  );
  for (const group of groups(r.summaries, 16))
    section(
      "Individual habit summary",
      table(
        [
          "Habit",
          "Scheduled days",
          "Completed days",
          "Missed days",
          "Completion",
          "Longest streak",
        ],
        group.map((s) => [
          escapeText(s.habit.name),
          String(s.scheduled),
          String(s.completed),
          String(s.missed.length),
          rate(s.completed, s.scheduled),
          String(s.longest),
        ]),
      ),
    );
  const columns = groups(
    r.habits.map((h, i) => ({ name: escapeText(h.name), i })),
    6,
  );
  if (!columns.length) columns.push([]);
  for (const cols of columns) {
    for (const rows of groups(r.rows, 17)) {
      section(
        "Daily tracking matrix",
        "<p>Yes = completed · No = missed · Off = not scheduled · Due = pending today · N/A = outside active period · Future = upcoming</p>" +
          table(
            ["Date", "Day", ...cols.map((c) => c.name), "Completed¹", "Rate¹"],
            rows.map((row) => [
              row.date,
              ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"][row.weekday],
              ...cols.map((c) => legend[row.cells[c.i]]),
              row.done + "/" + row.due,
              rate(row.done, row.due),
            ]),
          ) +
          "<small>¹ Daily totals include all habits in the report.</small>",
      );
    }
  }
  for (const s of r.summaries) {
    const missed = groups(s.missed, 100);
    if (!missed.length) missed.push([]);
    for (const dates of missed)
      section(
        "Missed dates",
        "<h2>" +
          escapeText(s.habit.name) +
          "</h2><p>Completed " +
          s.completed +
          " out of " +
          s.scheduled +
          " scheduled days.</p><p>" +
          (dates.length ? dates.join(" · ") : "No missed dates.") +
          "</p>",
      );
  }
  for (const group of groups(r.summaries, 12))
    section(
      "Habit completion comparison",
      group
        .map(
          (s) =>
            '<div class="comparison">' +
            escapeText(s.habit.name) +
            " <b>" +
            rate(s.completed, s.scheduled) +
            '</b><div class="track"><i style="width:' +
            percent(s.completed, s.scheduled) +
            '%"></i></div></div>',
        )
        .join(""),
    );
  const months = new Map<string, Report["rows"]>();
  for (const row of r.rows) {
    const key = row.date.slice(0, 7);
    const list = months.get(key) ?? [];
    list.push(row);
    months.set(key, list);
  }
  if (months.size > 1)
    for (const group of groups([...months], 18))
      section(
        "Monthly breakdown",
        table(
          ["Month", "Completed", "Scheduled", "Completion"],
          group.map(([m, rows]) => {
            const a = rows.reduce((s, r) => s + r.done, 0),
              b = rows.reduce((s, r) => s + r.due, 0);
            return [m, String(a), String(b), rate(a, b)];
          }),
        ),
      );
  for (const [m, rows] of months) {
    const offset = parse(m + "-01").getDay();
    const cells = Array<string>(42).fill("");
    for (const row of rows) {
      const value = percent(row.done, row.due);
      cells[offset + Number(row.date.slice(-2)) - 1] =
        '<div style="background:' +
        (!row.due
          ? "#f3f4f2"
          : value === 100
            ? "#aed9bb"
            : value
              ? "#dcebdc"
              : "#f4e4d9") +
        '">' +
        Number(row.date.slice(-2)) +
        " · " +
        rate(row.done, row.due) +
        "</div>";
    }
    const bars = rows
      .map((row) => {
        const x = 20 + (Number(row.date.slice(-2)) - 1) * 19,
          h = percent(row.done, row.due);
        return row.due
          ? '<rect x="' +
              x +
              '" y="' +
              (111 - h) +
              '" width="12" height="' +
              Math.max(1, h) +
              '" fill="#27794c"/>'
          : "";
      })
      .join("");
    section(
      label(m + "-01", { month: "long", year: "numeric" }),
      '<h2>Daily completion trend</h2><small>Vertical scale 0–100% · Horizontal scale day 1 to month end</small><svg viewBox="0 0 630 130" height="110" width="100%"><path d="M15 10 V112 H615" fill="none" stroke="#777"/>' +
        bars +
        "</svg><h2>Calendar heatmap</h2>" +
        table(
          ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"],
          groups(cells, 7),
        ),
    );
  }
  return (
    '<!doctype html><html><head><meta charset="utf-8"><style>@page{size:A4 landscape;margin:12mm;@bottom-right{content:counter(page) " / " counter(pages);font:8pt sans-serif;color:#56685e}}*{box-sizing:border-box}body{font:11pt sans-serif;color:#17372b;margin:0}section{break-before:page}section:first-child{break-before:auto}header{font-size:16pt;font-weight:bold;border-bottom:2px solid #27794c;padding-bottom:5px}header span{float:right;font-size:10pt}h1{font-size:20pt;margin:12px 0}h2{font-size:14pt}p{line-height:1.6}table{width:100%;border-collapse:collapse;table-layout:fixed;font-size:9pt}td,th{border:1px solid #9cab9f;padding:5px;overflow-wrap:anywhere;text-align:left}th{background:#deebe1}thead{display:table-header-group}tr{break-inside:avoid}.comparison{margin:9px 0;overflow-wrap:anywhere}.track{background:#edf2ec;height:7px}.track i{display:block;background:#27794c;height:7px}small{color:#465c50}*{-webkit-print-color-adjust:exact}footer{font-size:9pt;margin-top:8px;color:#56685e}</style></head><body>' +
    pages
      .map((p, i) =>
        p.replace(
          "</section>",
          "<footer>" +
            start +
            " – " +
            end +
            " · Section " +
            (i + 1) +
            " / " +
            pages.length +
            "</footer></section>",
        ),
      )
      .join("") +
    "</body></html>"
  );
}
export function csv(r: Report) {
  const cell = (s: string) =>
    '"' + (/^[=+@\-\t\r]/.test(s) ? "'" : "") + s.replace(/"/g, '""') + '"';
  return (
    "\uFEFF" +
    [
      [
        "Date",
        ...r.habits.map((h) => h.name),
        "Completed",
        "Scheduled",
        "Rate",
      ],
      ...r.rows.map((row) => [
        row.date,
        ...row.cells.map((s) => (s === "Off" ? "Not scheduled" : s)),
        String(row.done),
        String(row.due),
        rate(row.done, row.due),
      ]),
    ]
      .map((row) => row.map(cell).join(","))
      .join("\r\n")
  );
}
