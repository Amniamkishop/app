type SearchableUser = {
  first_name: string | null;
  last_name: string | null;
  username: string | null;
  telegram_id: number | null;
};

export function filterAdminUsers<T extends SearchableUser>(users: T[], query: string): T[] {
  const tokens = query.trim().toLocaleLowerCase("ru").split(/\s+/).filter(Boolean);
  if (!tokens.length) return users;
  return users.filter((user) => {
    const name = `${user.first_name ?? ""} ${user.last_name ?? ""}`.toLocaleLowerCase("ru");
    const username = (user.username ?? "").toLowerCase();
    const telegramId = String(user.telegram_id ?? "");
    return tokens.every((token) => token.startsWith("@")
      ? username.includes(token.slice(1)) && username.length > 0
      : name.includes(token) || username.includes(token) || telegramId.includes(token));
  });
}
