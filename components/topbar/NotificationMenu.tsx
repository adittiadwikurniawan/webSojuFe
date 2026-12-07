"use client";

import { NotificationBellMenu } from "@/components/notifications/NotificationBellMenu";
import type { NotificationMode } from "@/components/notifications/useNotificationStream";

export function NotificationMenu({ mode = "admin" }: { mode?: NotificationMode }) {
  return <NotificationBellMenu mode={mode} variant="light" />;
}
