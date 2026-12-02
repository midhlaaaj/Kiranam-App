"use client";

import { useEffect, useState } from "react";

const REF_RE = /^[A-Za-z0-9]{4,20}$/;

// Shows the coordinator's referral code from ?ref= so someone installing the
// app can see it and type it at sign-up. On Android the store button also
// copies the link for the app to pick up automatically (see StoreLink).
export function ReferralCode({ className }: { className?: string }) {
  const [code, setCode] = useState<string | null>(null);
  useEffect(() => {
    const ref = new URLSearchParams(window.location.search).get("ref");
    // eslint-disable-next-line react-hooks/set-state-in-effect -- reads the URL once after hydration
    setCode(ref && REF_RE.test(ref) ? ref.toUpperCase() : null);
  }, []);

  if (!code) return null;
  return (
    <p className={className}>
      Your referral code is <span className="font-bold tracking-wide">{code}</span>. If it isn&apos;t filled in
      for you, enter it when you sign up, under &ldquo;Have a referral code?&rdquo;
    </p>
  );
}
