import React from "react";
import { render, fireEvent, act } from "@testing-library/react-native";
import { StyleSheet } from "react-native";
import Today from "../app/(tabs)/index";
import { repository } from "../src/db/native";
import { fixture } from "./sqlite";
import { local } from "../src/domain/dates";
import { light, dark } from "../src/theme/palette";
jest.mock("@react-native-community/datetimepicker", () => ({
  DateTimePickerAndroid: { open: jest.fn() },
}));
jest.mock("../src/db/native", () => ({ repository: jest.fn() }));
jest.mock("@expo/vector-icons", () => ({ Feather: () => null }));
jest.mock(
  "react-native-safe-area-context",
  () => jest.requireActual("react-native-safe-area-context/jest/mock").default,
);
test.each([
  ["light", light],
  ["dark", dark],
] as const)(
  "Today renders the %s palette, saves a new habit, toggles and undoes completion",
  (theme, palette) => {
    const { repo } = fixture(local());
    jest.mocked(repository).mockReturnValue(repo);
    repo.set("theme", theme);
    const ui = render(<Today />);
    expect(StyleSheet.flatten(ui.getByText("Momentum").props.style).color).toBe(
      palette.text,
    );
    fireEvent.press(ui.getByText("Add habit"));
    fireEvent.changeText(ui.getByLabelText("Habit name"), "Read after lunch");
    fireEvent.press(ui.getByText("Save habit"));
    const check = () => ui.getByRole("checkbox", { name: "Read after lunch" });
    fireEvent.press(check());
    expect(check().props.accessibilityState.checked).toBe(true);
    expect(repo.read("logs")[0].done).toBe(1);
    fireEvent.press(check());
    expect(repo.read("logs")[0].done).toBe(0);
    ui.unmount();
  },
);
test("open checklist rolls over at midnight without resetting yesterday", () => {
  jest.useFakeTimers();
  try {
    jest.setSystemTime(new Date(2024, 1, 29, 23, 59, 59));
    const f = fixture("2024-02-29");
    jest.mocked(repository).mockReturnValue(f.repo);
    f.repo.habit(null, "Reading", "circle", "#337252", 127);
    f.repo.toggle(1, "2024-02-29");
    const ui = render(<Today />);
    expect(ui.getByRole("checkbox").props.accessibilityState.checked).toBe(
      true,
    );
    f.setDate("2024-03-01");
    act(() => jest.advanceTimersByTime(1100));
    expect(ui.getByRole("checkbox").props.accessibilityState.checked).toBe(
      false,
    );
    expect(f.repo.read("logs")[0].done).toBe(1);
    ui.unmount();
  } finally {
    jest.useRealTimers();
  }
});

test("deadline radar creates and completes an offline deadline", () => {
  const { repo } = fixture(local());
  jest.mocked(repository).mockReturnValue(repo);
  const ui = render(<Today />);
  fireEvent.press(ui.getByText("Add deadline"));
  fireEvent.changeText(ui.getByLabelText("Deadline title"), "Semester exam");
  fireEvent.press(ui.getByText("Save deadline"));
  expect(repo.read("deadlines")).toHaveLength(1);
  fireEvent.press(ui.getByText("Semester exam"));
  fireEvent.press(ui.getByText("Mark completed"));
  expect(repo.read("deadlines")[0].done).toBe(1);
  expect(ui.queryByText("Semester exam")).toBeNull();
  ui.unmount();
});
