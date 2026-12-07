"use client";

import Link from "next/link";
import ConvertZoneLogo from "@/components/ConvertZoneLogo";

export default function Footer({
  tone = "default",
  noTopMargin = false,
}: {
  tone?: "default" | "bay";
  noTopMargin?: boolean;
}) {
  if (tone === "bay") {
    return (
      <footer
        className={`border-t border-[#2B3038] bg-[#121519] py-8 ${
          noTopMargin ? "mt-0" : "mt-12"
        }`}
      >
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 flex flex-col md:flex-row justify-between items-start md:items-center gap-6">
          <div className="flex items-center gap-3">
            <ConvertZoneLogo size={30} tone="bay" />
            <div>
              <div className="text-sm font-bold text-[#F1EFEA]">ConvertZone</div>
              <div className="text-xs text-[#9CA3AF]">
                Your files. Your device. Your privacy.
              </div>
            </div>
          </div>

          <nav
            aria-label="Footer navigation"
            className="flex flex-wrap items-center gap-x-6 gap-y-2 text-sm text-[#B0B6C0]"
          >
            <Link href="/video" className="hover:text-[#F1EFEA] transition-colors py-1">
              Video
            </Link>
            <Link href="/image" className="hover:text-[#F1EFEA] transition-colors py-1">
              Image
            </Link>
            <Link href="/audio" className="hover:text-[#F1EFEA] transition-colors py-1">
              Audio
            </Link>
            <Link href="/quick-convert" className="hover:text-[#F1EFEA] transition-colors py-1">
              Quick Convert
            </Link>
            <Link href="/privacy" className="hover:text-[#F1EFEA] transition-colors py-1">
              Privacy Policy
            </Link>
            <Link href="/terms" className="hover:text-[#F1EFEA] transition-colors py-1">
              Terms of Service
            </Link>
          </nav>

          <p className="text-xs text-[#9CA3AF]">
            © {new Date().getFullYear()} ConvertZone
          </p>
        </div>
      </footer>
    );
  }

  return (
    <footer className="border-t border-gray-200 bg-white mt-16 py-6">
      <div className="container mx-auto px-4">
        <p className="text-gray-500 text-sm text-center">
          © {new Date().getFullYear()} ConvertZone. Local browser-based processing. Privacy First.
        </p>
      </div>
    </footer>
  );
}
