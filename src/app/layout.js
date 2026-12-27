import "@fontsource-variable/inter";
import "./globals.css";
import AuthProvider from "@/components/AuthProvider";
export const metadata = {
  title: "Hardware Assistant • AI Shopping",
  description:
    "Browse tools, compare specifications and try Razorpay test checkout.",
  icons: { icon: "/hardware-assistant.svg" },
};
export default function RootLayout({ children }) {
  return (
    <html lang="en">
      <body>
        <AuthProvider>{children}</AuthProvider>
      </body>
    </html>
  );
}
