"use client";

import { useEffect } from "react";
import { useRouter } from "next/navigation";

export default function PendataanRedirectPage() {
  const router = useRouter();

  useEffect(() => {
    router.replace("/dashboard/data?tab=pendataan");
  }, [router]);

  return null;
}
