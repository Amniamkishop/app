import type { User } from "@tma.js/sdk";

export const telegramUserMock = {
  id: 0,
  first_name: "Тестовый",
  last_name: "Пользователь",
  username: "demo_user",
  language_code: "ru",
  photo_url: "/telegram-user-mock.svg",
  is_bot: false,
  is_premium: false,
  allows_write_to_pm: false,
  added_to_attachment_menu: false,
} satisfies Required<User>;
