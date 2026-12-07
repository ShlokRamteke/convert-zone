"use client";

import Link from "next/link";
import ConvertZoneLogo from "@/components/ConvertZoneLogo";
import { Lock, HelpCircle } from "lucide-react";

interface HeaderProps {
  activeTab?: "home" | "image" | "video" | "audio" | "batch" | "privacy" | "terms";
  tone?: "default" | "bay";
}

export default function Header({ activeTab = "home", tone = "default" }: HeaderProps) {
  if (tone === "bay") {
    const links = [
      { id: "video", href: "/video", label: "Video" },
      { id: "image", href: "/image", label: "Image" },
      { id: "audio", href: "/audio", label: "Audio" },
      { id: "batch", href: "/quick-convert", label: "Batch" },
      { id: "privacy", href: "/privacy", label: "Privacy" },
    ] as const;

    return (
      <header className="sticky top-0 z-40 border-b border-[#2B3038] bg-[#16191D]/95 backdrop-blur-sm">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-2.5 sm:py-3 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2 sm:gap-4">
          <div className="flex items-center justify-between gap-3">
            <Link
              href="/"
              aria-current={activeTab === "home" ? "page" : undefined}
              className="flex items-center gap-2.5 shrink-0 min-h-[44px] sm:min-h-0"
            >
              <ConvertZoneLogo size={30} tone="bay" />
              <span className="text-[#F1EFEA] font-bold text-base sm:text-lg tracking-tight">
                ConvertZone
              </span>
            </Link>

            <div
              className="sm:hidden deck-well-inset border border-[#2B3038] rounded-sm px-2.5 py-1 flex items-center gap-2 shrink-0"
              aria-label="Zero bytes uploaded local execution status"
            >
              <span
                className="w-2 h-2 rounded-full bg-[#10B981] deck-tally-led shrink-0"
                aria-hidden="true"
              />
              <span className="deck-tabular text-xs font-medium text-[#F1EFEA] tracking-wide">
                0 B TX · LOCAL
              </span>
            </div>
          </div>

          <nav
            aria-label="Primary converter studios"
            className="flex items-center justify-between sm:justify-center gap-1 sm:gap-2 text-xs sm:text-sm overflow-x-auto"
          >
            {links.map((item) => {
              const isActive = item.id === activeTab;
              return (
                <Link
                  key={item.id}
                  href={item.href}
                  aria-current={isActive ? "page" : undefined}
                  className={`px-2.5 sm:px-3 py-2 rounded-sm transition-colors whitespace-nowrap min-h-[40px] sm:min-h-[36px] inline-flex items-center ${
                    isActive
                      ? "bg-[#F59E0B] text-[#111317] font-bold"
                      : "text-[#B0B6C0] hover:text-[#F1EFEA] hover:bg-[#1D2127]"
                  }`}
                >
                  {item.label}
                </Link>
              );
            })}
          </nav>

          <div
            className="hidden sm:flex deck-well-inset border border-[#2B3038] rounded-sm px-3 py-1.5 items-center gap-2.5 shrink-0"
            aria-label="Zero bytes uploaded local execution status"
          >
            <span
              className="w-2 h-2 rounded-full bg-[#10B981] deck-tally-led shrink-0"
              aria-hidden="true"
            />
            <span className="deck-tabular text-xs font-medium text-[#F1EFEA] tracking-wide">
              0 B TX · LOCAL RAM
            </span>
          </div>
        </div>
      </header>
    );
  }

  return (
    <header className="border-b border-gray-200 bg-white sticky top-0 z-50">
      <div className="container mx-auto px-4 py-4">
        <div className="flex justify-between items-center">
          {/* Logo */}
          <Link href="/" className="flex items-center gap-2">
            <ConvertZoneLogo size={34} />
            <span className="text-gray-900 font-semibold text-lg">ConvertZone</span>
          </Link>

          {/* Segmented Navigation */}
          <nav className="flex items-center gap-1 bg-gray-100 rounded-lg p-1">
            <Link
              href="/image"
              className={`px-4 py-2 rounded-md text-sm font-medium transition-colors ${
                activeTab === "image"
                  ? "bg-blue-600 text-white shadow-sm"
                  : "text-gray-600 hover:text-gray-900"
              }`}
            >
              Images
            </Link>
            <Link
              href="/video"
              className={`px-4 py-2 rounded-md text-sm font-medium transition-colors ${
                activeTab === "video"
                  ? "bg-blue-600 text-white shadow-sm"
                  : "text-gray-600 hover:text-gray-900"
              }`}
            >
              Video
            </Link>
            <Link
              href="/audio"
              className={`px-4 py-2 rounded-md text-sm font-medium transition-colors ${
                activeTab === "audio"
                  ? "bg-blue-600 text-white shadow-sm"
                  : "text-gray-600 hover:text-gray-900"
              }`}
            >
              Audio
            </Link>
          </nav>

          {/* Privacy & Help */}
          <div className="flex items-center gap-4">
            <div className="hidden md:flex items-center gap-2 text-sm text-gray-600">
              <Lock className="w-4 h-4 text-blue-600" />
              <span>Privacy First — No Uploads</span>
            </div>
            <button className="text-gray-400 hover:text-gray-600 transition-colors">
              <HelpCircle className="w-5 h-5" />
            </button>
          </div>
        </div>
      </div>
    </header>
  );
}
