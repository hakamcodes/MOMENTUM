import React from "react";
import { fireEvent, render, waitFor } from "@testing-library/react-native";
import { hashSync } from "bcryptjs";
import Letters from "../app/(tabs)/letters";
import { repository } from "../src/db/native";
import { fixture } from "./sqlite";
import { local, shift } from "../src/domain/dates";
import { sealLetter } from "../src/services/letters";

jest.mock("expo-router", () => ({
  useFocusEffect: (cb: () => void) => jest.requireActual("react").useEffect(cb, [cb]),
}));
jest.mock("expo-crypto", () => ({ getRandomBytes: jest.fn() }));
jest.mock("expo-image-picker", () => ({ launchImageLibraryAsync: jest.fn() }));
jest.mock("../src/db/native", () => ({ repository: jest.fn() }));
jest.mock("@expo/vector-icons", () => ({ Feather: () => null }));
jest.mock(
  "react-native-safe-area-context",
  () => jest.requireActual("react-native-safe-area-context/jest/mock").default,
);
jest.mock("@react-native-community/datetimepicker", () => ({
  DateTimePickerAndroid: { open: jest.fn() },
}));
test("unlocking the tab reveals only letters eligible to be read", async () => {
  const { repo } = fixture(local());
  jest.mocked(repository).mockReturnValue(repo);
  const date = shift(local(), 3);
  sealLetter(repo, "Visible message", date, false, []);
  sealLetter(repo, "Hidden message", date, true, []);
  repo.set(
    "letterPassword",
    hashSync("test password", "$2b$04$abcdefghijklmnopqrstuu"),
  );
  const ui = render(<Letters />);
  expect(ui.queryByText("Read letter")).toBeNull();
  fireEvent.changeText(ui.getByLabelText("Current password"), "test password");
  fireEvent.press(ui.getByText("Unlock letters"));
  await waitFor(() => expect(ui.getAllByText("Read letter")).toHaveLength(1));
  fireEvent.press(ui.getByText("Read letter"));
  expect(ui.getByText("Visible message")).toBeTruthy();
  expect(ui.queryByText("Hidden message")).toBeNull();
  expect(ui.queryByText("Delete letter")).toBeNull();
  ui.unmount();
});
