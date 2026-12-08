import "./globals.css";

export const metadata = {
  title: "MeetMyMitra — A friend who becomes family | Companion Platform",
  description:
    "MeetMyMitra — verified companions across India for elder visits, companionship, outings, house checks, hospital escort and errands. Website-only dealing. A friend who becomes family.",
};

export default function RootLayout({ children }) {
  return (
    <html lang="en">
      <body>{children}</body>
    </html>
  );
}
