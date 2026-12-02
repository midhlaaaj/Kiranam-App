"use client";

import { useEffect, useState } from "react";
import { androidStoreUrl, IOS_STORE_URL } from "@/lib/store-links";

function detectPlatform(): "ios" | "android" | "other" {
  if (typeof navigator === "undefined") return "other";
  const ua = navigator.userAgent || "";
  if (/iPad|iPhone|iPod/.test(ua)) return "ios";
  if (/Android/.test(ua)) return "android";
  return "other";
}

// Read synchronously off the URL rather than in an effect + setState —
// this only ever needs to run once, off data that's already there on
// first render (client-side; window is absent during SSR).
function readRefFromUrl(): string | null {
  if (typeof window === "undefined") return null;
  return new URLSearchParams(window.location.search).get("ref");
}

export function JoinRedirect() {
  const [ref] = useState<string | null>(readRefFromUrl);

  useEffect(() => {
    const appUrl = ref ? `kiranamapp://join?ref=${encodeURIComponent(ref)}` : "kiranamapp://join";

    // If Kiranam is already installed, this opens it directly. If not,
    // nothing visibly happens and the page below (with its own store
    // button) is what the person actually sees and taps.
    window.location.href = appUrl;
  }, [ref]);

  const platform = typeof navigator !== "undefined" ? detectPlatform() : "other";

  const handleContinue = () => {
    if (platform === "android") {
      // A tap (user gesture): the Android app reads this link once on first
      // launch to apply the referral code. Never done on iPhone.
      if (ref && navigator.clipboard?.writeText) {
        navigator.clipboard.writeText(window.location.href).catch(() => {});
      }
      window.location.href = androidStoreUrl(ref);
    } else {
      // No App Store listing yet → the landing page (on the main domain,
      // which is where /join is served).
      window.location.href = IOS_STORE_URL ?? "/";
    }
  };

  return (
    <main className="flex min-h-dvh flex-col items-center justify-center gap-6 px-6 text-center">
      <div className="space-y-2">
        <h1 className="text-2xl font-bold text-kiranam-ink">Opening Kiranam…</h1>
        <p className="text-sm text-kiranam-muted">
          If the app doesn&apos;t open automatically, tap below to get it.
        </p>
        {ref && (
          <p className="text-sm text-kiranam-ink">
            Your referral code is <span className="font-bold tracking-wide">{ref}</span>. If it isn&apos;t filled in
            for you, enter it on the sign-up screen under &ldquo;Have a referral code?&rdquo;
          </p>
        )}
      </div>
      <button
        type="button"
        onClick={handleContinue}
        className="rounded-full bg-kiranam-primary px-8 py-3 text-sm font-semibold text-white shadow-sm transition hover:bg-kiranam-primary-strong"
      >
        Continue to Kiranam
      </button>
    </main>
  );
}
