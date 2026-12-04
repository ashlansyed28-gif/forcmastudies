export const AVATARS = [
  { id: "owl", emoji: "🦉", label: "Scholar Owl" },
  { id: "fox", emoji: "🦊", label: "Clever Fox" },
  { id: "lion", emoji: "🦁", label: "Bold Lion" },
  { id: "panda", emoji: "🐼", label: "Calm Panda" },
  { id: "eagle", emoji: "🦅", label: "Sharp Eagle" },
  { id: "lotus", emoji: "🪷", label: "Lotus" },
] as const;

export function getAvatarEmoji(avatarId?: string | null): string {
  return AVATARS.find((a) => a.id === avatarId)?.emoji ?? "🦉";
}

export function AvatarBadge({
  avatarId,
  size = "md",
}: {
  avatarId?: string | null;
  size?: "sm" | "md" | "lg";
}) {
  const sizes = {
    sm: "h-8 w-8 text-base",
    md: "h-10 w-10 text-xl",
    lg: "h-14 w-14 text-3xl",
  };
  return (
    <span
      className={`inline-flex items-center justify-center rounded-full bg-slate-100 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 ${sizes[size]}`}
      aria-hidden="true"
    >
      {getAvatarEmoji(avatarId)}
    </span>
  );
}
