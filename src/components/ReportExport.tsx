import { useState } from "react";
import { Alert, View } from "react-native";
import * as Print from "expo-print";
import { WebView } from "react-native-webview";
import { useRepo } from "../hooks/state";
import { analyze } from "../domain/analytics";
import { shift, month, valid } from "../domain/dates";
import { reportHtml } from "../services/report";
import { saveFile, shareFile } from "../services/files";
import { Btn, DateField, Row, Sheet, T } from "./ui";
export function ReportExport({
  today,
  close,
}: {
  today: string;
  close: () => void;
}) {
  const r = useRepo(),
    [start, setStart] = useState(month(today)),
    [end, setEnd] = useState(today),
    [busy, setBusy] = useState(false),
    [pdf, setPdf] = useState<{
      html: string;
      uri: string;
      start: string;
      end: string;
    } | null>(null);
  function range(a: string, b: string) {
    setStart(a);
    setEnd(b);
  }
  async function generate() {
    if (!valid(start) || !valid(end) || start > end)
      throw Error("Choose valid dates with the start on or before the end.");
    setBusy(true);
    try {
      await new Promise((resolve) => setTimeout(resolve, 50));
      const html = reportHtml(
        analyze(r.habitReportData(), start, end, today),
        new Date().toLocaleString(),
      );
      const file = await Print.printToFileAsync({
        html,
        width: 842,
        height: 595,
      });
      setPdf({ html, start, end, uri: file.uri });
    } finally {
      setBusy(false);
    }
  }
  return (
    <Sheet title={pdf ? "Habit report" : "Export habit report"} close={close}>
      {pdf ? (
        <>
          <T bold>
            {pdf.start} – {pdf.end}
          </T>
          <Row wrap>
            <Btn
              icon="save"
              onPress={async () => {
                if (
                  await saveFile(
                    pdf.uri,
                    "Momentum_Habits_" + pdf.start + "_" + pdf.end + ".pdf",
                    "application/pdf",
                  )
                )
                  Alert.alert("Report saved");
              }}
            >
              Save PDF
            </Btn>
            <Btn
              icon="share-2"
              onPress={() => shareFile(pdf.uri, "application/pdf")}
            >
              Share
            </Btn>
            <Btn
              icon="printer"
              onPress={() =>
                Print.printAsync({
                  uri: pdf.uri,
                  orientation: Print.Orientation.landscape,
                })
              }
            >
              Print / preview
            </Btn>
          </Row>
          <View style={{ height: 430, backgroundColor: "white" }}>
            <WebView
              originWhitelist={["about:blank"]}
              javaScriptEnabled={false}
              source={{ html: pdf.html }}
              scalesPageToFit
            />
          </View>
          <Btn onPress={() => setPdf(null)}>Change range</Btn>
        </>
      ) : (
        <>
          <Row wrap>
            {[
              ["Last 7 days", shift(today, -6), today],
              ["This month", month(today), today],
              ["Previous month", month(today, -1), shift(month(today), -1)],
              ["This year", today.slice(0, 4) + "-01-01", today],
            ].map(([text, a, b]) => (
              <Btn key={text} onPress={() => range(a, b)}>
                {text}
              </Btn>
            ))}
          </Row>
          <DateField title="Start date" value={start} set={setStart} />
          <DateField title="End date" value={end} set={setEnd} />
          <Btn kind="primary" disabled={busy} onPress={generate}>
            {busy ? "Generating PDF…" : "Generate PDF"}
          </Btn>
        </>
      )}
    </Sheet>
  );
}
