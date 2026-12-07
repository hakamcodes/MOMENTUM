import React from "react";
import { fireEvent, render, waitFor } from "@testing-library/react-native";
import * as Print from "expo-print";
import History from "../app/(tabs)/history";
import { repository } from "../src/db/native";
import { fixture, green } from "./sqlite";
import { local, month } from "../src/domain/dates";
jest.mock("../src/db/native", () => ({ repository: jest.fn() }));
jest.mock("@expo/vector-icons", () => ({ Feather: () => null }));
jest.mock(
  "react-native-safe-area-context",
  () => jest.requireActual("react-native-safe-area-context/jest/mock").default,
);
jest.mock("@react-native-community/datetimepicker", () => ({
  DateTimePickerAndroid: { open: jest.fn() },
}));
jest.mock("expo-print", () => ({
  printToFileAsync: jest.fn(),
  printAsync: jest.fn(),
  Orientation: { landscape: "landscape" },
}));
jest.mock("react-native-webview", () => ({ WebView: () => null }));
jest.mock("../src/services/files", () => ({
  shareFile: jest.fn(),
  saveFile: jest.fn(),
}));
test("a previous-date checkbox correction reaches the PDF print input through History", async () => {
  const monthToday = month(local(), -1).slice(0, 7);
  const f = fixture(monthToday + "-01");
  f.repo.habit(null, "Practice", "circle", green, 127);
  f.setDate(local());
  jest.mocked(repository).mockReturnValue(f.repo);
  jest
    .mocked(Print.printToFileAsync)
    .mockResolvedValue({ uri: "file:///report.pdf", numberOfPages: 6 });
  const ui = render(<History />);
  fireEvent.press(ui.getByLabelText("Previous period"));
  fireEvent.press(ui.getByLabelText(monthToday + "-01 0 of 1 completed"));
  fireEvent.press(ui.getByRole("checkbox", { name: "Practice" }));
  expect(f.repo.read("logs")[0].date).toBe(monthToday + "-01");
  fireEvent.press(ui.getByText("Export PDF"));
  fireEvent.press(ui.getByText("Previous month"));
  fireEvent.press(ui.getByText("Generate PDF"));
  await waitFor(() => expect(ui.getByText("Save PDF")).toBeTruthy());
  const options = jest.mocked(Print.printToFileAsync).mock.calls[0][0];
  expect(options?.html).toContain("Daily tracking matrix");
  expect(options?.html).toMatch(
    new RegExp("<td>" + monthToday + "-01</td><td>\\w+</td><td>Yes</td>"),
  );
  expect(options?.width).toBeGreaterThan(options?.height ?? 0);
  ui.unmount();
});
