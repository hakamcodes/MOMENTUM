import React, { type ReactNode } from "react";
import {
  Alert,
  KeyboardAvoidingView,
  Modal,
  Pressable,
  ScrollView,
  Text,
  TextInput,
  View,
  type TextStyle,
  type ViewStyle,
} from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { Feather } from "@expo/vector-icons";
import { DateTimePickerAndroid } from "@react-native-community/datetimepicker";
import { useColors } from "../hooks/state";
import { local, parse, label } from "../domain/dates";
export type IconName = React.ComponentProps<typeof Feather>["name"];
export function run(fn: () => unknown) {
  try {
    Promise.resolve(fn()).catch(problem);
  } catch (e) {
    problem(e);
  }
}
export function problem(e: unknown) {
  Alert.alert("Could not complete", e instanceof Error ? e.message : String(e));
}
export function confirm(
  title: string,
  body: string,
  action: string,
  fn: () => unknown,
) {
  Alert.alert(title, body, [
    { text: "Cancel", style: "cancel" },
    { text: action, style: "destructive", onPress: () => run(fn) },
  ]);
}
export function T({
  children,
  numberOfLines,
  size = 15,
  bold = false,
  muted = false,
  color,
  style,
}: {
  children: ReactNode;
  numberOfLines?: number;
  size?: number;
  bold?: boolean;
  muted?: boolean;
  color?: string;
  style?: TextStyle;
}) {
  const c = useColors();
  return (
    <Text
      numberOfLines={numberOfLines}
      style={[
        {
          fontSize: size,
          color: color ?? (muted ? c.muted : c.text),
          fontWeight: bold ? "700" : "400",
        },
        style,
      ]}
    >
      {children}
    </Text>
  );
}
export function Icon({
  name,
  color,
  size = 19,
}: {
  name: IconName;
  color?: string;
  size?: number;
}) {
  const c = useColors();
  return <Feather name={name} size={size} color={color ?? c.accent} />;
}
export function Row({
  children,
  wrap = false,
  style,
}: {
  children: ReactNode;
  wrap?: boolean;
  style?: ViewStyle;
}) {
  return (
    <View
      style={[
        {
          flexDirection: "row",
          alignItems: "center",
          gap: 8,
          flexWrap: wrap ? "wrap" : "nowrap",
        },
        style,
      ]}
    >
      {children}
    </View>
  );
}
export function Btn({
  children,
  onPress,
  icon,
  kind = "soft",
  disabled = false,
}: {
  children: string;
  onPress: () => unknown;
  icon?: IconName;
  kind?: "primary" | "soft" | "plain" | "danger";
  disabled?: boolean;
}) {
  const c = useColors(),
    color = kind === "primary" ? c.bg : kind === "danger" ? c.danger : c.accent;
  return (
    <Pressable
      accessibilityRole="button"
      disabled={disabled}
      onPress={() => run(onPress)}
      style={({ pressed }) => ({
        backgroundColor:
          kind === "primary"
            ? c.accent
            : kind === "soft"
              ? c.soft
              : "transparent",
        paddingHorizontal: 13,
        minHeight: 44,
        borderRadius: 12,
        flexDirection: "row",
        alignItems: "center",
        justifyContent: "center",
        gap: 7,
        opacity: disabled ? 0.4 : pressed ? 0.75 : 1,
      })}
    >
      {icon && <Icon name={icon} color={color} size={17} />}
      <T bold size={14} color={color}>
        {children}
      </T>
    </Pressable>
  );
}
export function Tool({
  name,
  label,
  disabled = false,
  onPress,
}: {
  name: IconName;
  label: string;
  disabled?: boolean;
  onPress: () => unknown;
}) {
  return (
    <Pressable
      disabled={disabled}
      accessibilityLabel={label}
      accessibilityRole="button"
      onPress={() => run(onPress)}
      style={{
        opacity: disabled ? 0.35 : 1,
        minWidth: 44,
        minHeight: 44,
        alignItems: "center",
        justifyContent: "center",
      }}
    >
      <Icon name={name} />
    </Pressable>
  );
}
export function Card({
  children,
  style,
}: {
  children: ReactNode;
  style?: ViewStyle;
}) {
  const c = useColors();
  return (
    <View
      style={[
        {
          backgroundColor: c.panel,
          borderWidth: 1,
          borderColor: c.line,
          borderRadius: 16,
          padding: 14,
          gap: 9,
        },
        style,
      ]}
    >
      {children}
    </View>
  );
}
export function Screen({ children }: { children: ReactNode }) {
  const c = useColors();
  return (
    <SafeAreaView
      edges={["top", "left", "right"]}
      style={{ flex: 1, backgroundColor: c.bg }}
    >
      <ScrollView
        keyboardShouldPersistTaps="handled"
        contentContainerStyle={{
          paddingHorizontal: 18,
          paddingTop: 12,
          paddingBottom: 36,
          gap: 14,
        }}
      >
        {children}
      </ScrollView>
    </SafeAreaView>
  );
}
export function Heading({
  children,
  action,
}: {
  children: ReactNode;
  action?: ReactNode;
}) {
  return (
    <Row>
      <View style={{ flex: 1 }}>
        <T size={23} bold>
          {children}
        </T>
      </View>
      {action}
    </Row>
  );
}
export function Bar({ value }: { value: number }) {
  const c = useColors();
  return (
    <View
      style={{
        height: 6,
        backgroundColor: c.line,
        borderRadius: 4,
        overflow: "hidden",
      }}
    >
      <View
        style={{
          height: 6,
          backgroundColor: c.accent,
          width: `${Math.min(100, Math.max(0, value))}%`,
        }}
      />
    </View>
  );
}
export function Field({
  title,
  value,
  set,
  secure = false,
  numeric = false,
  multi = false,
}: {
  title: string;
  value: string;
  set: (v: string) => void;
  secure?: boolean;
  numeric?: boolean;
  multi?: boolean;
}) {
  const c = useColors();
  return (
    <View style={{ gap: 6 }}>
      <T bold size={14}>
        {title}
      </T>
      <TextInput
        accessibilityLabel={title}
        secureTextEntry={secure}
        multiline={multi}
        keyboardType={numeric ? "decimal-pad" : "default"}
        maxLength={multi ? 2000 : 180}
        value={value}
        onChangeText={set}
        selectionColor={c.accent}
        style={{
          minHeight: 48,
          paddingHorizontal: 12,
          paddingVertical: 9,
          borderWidth: 1,
          borderColor: c.line,
          borderRadius: 10,
          color: c.text,
          fontSize: 16,
          backgroundColor: c.panel,
        }}
      />
    </View>
  );
}
export function Sheet({
  title,
  close,
  children,
}: {
  title: string;
  close: () => void;
  children: ReactNode;
}) {
  const c = useColors();
  return (
    <Modal visible animationType="slide" onRequestClose={close}>
      <SafeAreaView style={{ flex: 1, backgroundColor: c.bg }}>
        <KeyboardAvoidingView style={{ flex: 1 }} behavior="height">
          <View
            style={{
              paddingHorizontal: 18,
              paddingVertical: 8,
              borderBottomWidth: 1,
              borderColor: c.line,
            }}
          >
            <Heading action={<Tool name="x" label="Close" onPress={close} />}>
              {title}
            </Heading>
          </View>
          <ScrollView
            keyboardShouldPersistTaps="handled"
            contentContainerStyle={{ padding: 18, gap: 14, paddingBottom: 42 }}
          >
            {children}
          </ScrollView>
        </KeyboardAvoidingView>
      </SafeAreaView>
    </Modal>
  );
}
export function DateField({
  title,
  value,
  set,
  min,
  max,
}: {
  title: string;
  value: string;
  set: (v: string) => void;
  min?: string;
  max?: string;
}) {
  return (
    <Btn
      icon="calendar"
      onPress={() =>
        DateTimePickerAndroid.open({
          mode: "date",
          value: parse(value),
          minimumDate: min ? parse(min) : undefined,
          maximumDate: max ? parse(max) : undefined,
          onChange: (e, d) => {
            if (e.type === "set" && d) set(local(d));
          },
        })
      }
    >
      {title + " · " + label(value)}
    </Btn>
  );
}
export function TimeField({
  value,
  set,
}: {
  value: string;
  set: (v: string) => void;
}) {
  return (
    <Btn
      icon="clock"
      onPress={() => {
        const d = new Date(),
          [h, m] = value.split(":").map(Number);
        d.setHours(h, m);
        DateTimePickerAndroid.open({
          mode: "time",
          value: d,
          onChange: (e, v) => {
            if (e.type === "set" && v)
              set(
                [v.getHours(), v.getMinutes()]
                  .map((n) => String(n).padStart(2, "0"))
                  .join(":"),
              );
          },
        });
      }}
    >
      {value}
    </Btn>
  );
}
export function Empty({
  icon,
  title,
  body,
}: {
  icon: IconName;
  title: string;
  body: string;
}) {
  const c = useColors();
  return (
    <Card style={{ alignItems: "center", paddingVertical: 24 }}>
      <View style={{ backgroundColor: c.soft, padding: 12, borderRadius: 14 }}>
        <Icon name={icon} size={24} />
      </View>
      <T bold size={17}>
        {title}
      </T>
      <T muted style={{ textAlign: "center" }}>
        {body}
      </T>
    </Card>
  );
}
