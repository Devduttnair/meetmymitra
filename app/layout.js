import "./globals.css";

export const metadata = {
  title: "MeetMyMitra — A friend who becomes family | Companion Platform",
  description:
    "MeetMyMitra — verified companions across India for elder visits, companionship, outings, house checks, hospital escort and errands. Website-only dealing. A friend who becomes family.",
  manifest: "/manifest.webmanifest",
  appleWebApp: { capable: true, title: "MeetMyMitra", statusBarStyle: "default" },
  icons: { icon: "/icon-192.png", apple: "/icon-192.png" },
};
export const viewport = { themeColor: "#0e4f4a", width: "device-width", initialScale: 1 };

export default function RootLayout({ children }) {
  return (
    <html lang="en">
      <body>{children}</body>
    </html>
  );
}
