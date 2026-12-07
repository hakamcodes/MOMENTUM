import React from "react";
import { render, fireEvent } from "@testing-library/react-native";
import Skills from "../app/(tabs)/skills";
import { repository } from "../src/db/native";
import { fixture } from "./sqlite";
import { local } from "../src/domain/dates";
jest.mock("../src/db/native", () => ({ repository: jest.fn() }));
jest.mock("@expo/vector-icons", () => ({ Feather: () => null }));
jest.mock("expo-router", () => ({ router: { push: jest.fn() } }));
jest.mock("@react-native-community/datetimepicker", () => ({
  DateTimePickerAndroid: { open: jest.fn() },
}));
jest.mock(
  "react-native-safe-area-context",
  () => jest.requireActual("react-native-safe-area-context/jest/mock").default,
);
test("create a skill and log a practice session from the Skills tab", () => {
  const { repo } = fixture(local());
  jest.mocked(repository).mockReturnValue(repo);
  const ui = render(<Skills />);
  fireEvent.press(ui.getByText("Add skill"));
  fireEvent.changeText(ui.getByLabelText("Skill name"), "Piano");
  fireEvent.changeText(ui.getByLabelText("Target learning hours"), "10");
  fireEvent.press(ui.getByText("Save skill"));
  fireEvent.press(ui.getByText("Log practice"));
  fireEvent.press(ui.getByText("1 hr"));
  fireEvent.press(ui.getByText("Save session"));
  expect(repo.read("sessions")[0].minutes).toBe(60);
  expect(ui.getByText("10% of time target · 9 h remaining")).toBeTruthy();
  ui.unmount();
});
