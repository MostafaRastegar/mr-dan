"use client";

import { ConfigProvider } from "antd";
import faIR from "antd/locale/fa_IR";

const theme = {
  token: {
    fontFamily:
      "var(--font-vazirmatn), Vazirmatn, Tahoma, ui-sans-serif, system-ui, sans-serif",
    colorPrimary: "#16a34a",
    colorInfo: "#2e7cd6",
    colorWarning: "#d97706",
    colorError: "#dc2626",
    colorTextBase: "#232b45",
    colorBgLayout: "#faf8f3",
    colorBgContainer: "#ffffff",
    colorBorderSecondary: "#eee9df",
    colorLink: "#16a34a",
    borderRadius: 12,
    borderRadiusLG: 16,
    borderRadiusSM: 8,
    controlHeight: 36,
    fontSize: 14,
  },
  components: {
    Menu: { itemSelectedBg: "#e6f4ec", itemSelectedColor: "#15803d" },
    Button: { fontWeight: 600 },
    Card: { paddingLG: 24 },
  },
};

export default function Providers({ children }: { children: React.ReactNode }) {
  return (
    <ConfigProvider direction="rtl" locale={faIR} theme={theme}>
      {children}
    </ConfigProvider>
  );
}
