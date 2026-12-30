import type { Metadata, Viewport } from "next";
import localFont from "next/font/local";
import { EMAIL, GITHUB_URL, LINKEDIN_URL, certification, profile } from "@/lib/content";
import "./globals.css";

// Self-hosted variable fonts (from @fontsource-variable packages). Bundling
// them avoids a network fetch to Google Fonts during `next build`, which is
// what failed the earlier production deploy.
const inter = localFont({
  src: "../node_modules/@fontsource-variable/inter/files/inter-latin-wght-normal.woff2",
  variable: "--font-inter",
  display: "swap",
  weight: "100 900",
});

const manrope = localFont({
  src: "../node_modules/@fontsource-variable/manrope/files/manrope-latin-wght-normal.woff2",
  variable: "--font-manrope",
  display: "swap",
  weight: "200 800",
});

const jetbrains = localFont({
  src: "../node_modules/@fontsource-variable/jetbrains-mono/files/jetbrains-mono-latin-wght-normal.woff2",
  variable: "--font-jetbrains",
  display: "swap",
  weight: "100 800",
  preload: false,
});

const SITE_URL = "https://jahangeershaik.is-a.dev";
const TITLE = "Shaik Jahangeer | Senior Microsoft Dynamics 365 CE/CRM Developer";
const DESCRIPTION =
  "Senior Microsoft Dynamics 365 CE/CRM Developer with 7+ years of experience in enterprise CRM customization, C# plugins, JavaScript, workflows, Azure Functions, Power Automate, WebAPI, integrations and DevOps.";

export const metadata: Metadata = {
  metadataBase: new URL(SITE_URL),
  title: TITLE,
  description: DESCRIPTION,
  keywords: [
    "Shaik Jahangeer",
    "Dynamics 365 Developer",
    "Dynamics 365 CE",
    "Microsoft Dynamics CRM",
    "Dataverse Developer",
    "CRM Developer Hyderabad",
    "C# Plugins",
    "Power Platform",
    "Azure Functions",
    "Power Automate",
    "Azure DevOps",
  ],
  authors: [{ name: "Shaik Jahangeer" }],
  openGraph: {
    title: TITLE,
    description: DESCRIPTION,
    type: "website",
    url: SITE_URL,
    siteName: "Shaik Jahangeer",
  },
  twitter: {
    card: "summary",
    title: TITLE,
    description: DESCRIPTION,
  },
  alternates: { canonical: SITE_URL },
};

export const viewport: Viewport = {
  themeColor: "#030508",
  colorScheme: "dark",
};

// Structured data built only from verified profile content.
const personLd = {
  "@context": "https://schema.org",
  "@type": "Person",
  name: profile.name,
  jobTitle: profile.title,
  url: SITE_URL,
  email: `mailto:${EMAIL}`,
  address: { "@type": "PostalAddress", addressLocality: "Hyderabad", addressCountry: "IN" },
  worksFor: { "@type": "Organization", name: profile.company },
  sameAs: [LINKEDIN_URL, GITHUB_URL],
  hasCredential: {
    "@type": "EducationalOccupationalCredential",
    name: certification.name,
    url: certification.url,
  },
  knowsAbout: ["Microsoft Dynamics 365 CE", "Dataverse", "Power Platform", "C#", "JavaScript", "Azure Functions", "Power Automate"],
};

export default function RootLayout({
  children,
}: Readonly<{ children: React.ReactNode }>) {
  return (
    <html lang="en" className={`${inter.variable} ${manrope.variable} ${jetbrains.variable}`}>
      <body>
        <script
          type="application/ld+json"
          dangerouslySetInnerHTML={{ __html: JSON.stringify(personLd) }}
        />
        {children}
      </body>
    </html>
  );
}
