import type { User } from "@/types/auth";

const initials = (name: string) =>
  name
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((part) => part[0]?.toUpperCase())
    .join("") || "?";

interface Props {
  user: Pick<User, "name" | "profile_picture">;
  size?: number;
}

export function Avatar({ user, size = 40 }: Props) {
  const style = { width: size, height: size };

  if (user.profile_picture) {
    return (
      // eslint-disable-next-line @next/next/no-img-element
      <img
        src={user.profile_picture}
        alt={user.name}
        style={style}
        className="rounded-full object-cover"
      />
    );
  }

  return (
    <div
      style={{ ...style, fontSize: size * 0.4 }}
      className="flex items-center justify-center rounded-full bg-indigo-100 font-medium text-indigo-700"
      aria-label={user.name}
    >
      {initials(user.name)}
    </div>
  );
}