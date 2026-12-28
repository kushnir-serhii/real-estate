// Copy of the inner pages (headers, empty and error states). Mock — replace for the real agency.

export const CATALOG_PAGE = {
  eyebrow: "Каталог",
} as const;

export const ABOUT_PAGE = {
  eyebrow: "Про нас",
  lead: "Команда, яка веде угоду від першого перегляду до ключів.",
  contactAction: "Зв'язатися з нами",
  catalogAction: "Перейти до каталогу",
  teamEyebrow: "Команда",
  teamTitle: "Наша команда",
  teamDescription: "Рієлтори, які ведуть вас від першого перегляду до ключів. Телефонуйте напряму.",
  teamRole: "Агент з нерухомості",
} as const;

export const CONTACTS_PAGE = {
  eyebrow: "Контакти",
  contactTitle: "Зателефонуйте або напишіть",
  formTitle: "Залишити заявку",
  formDescription:
    "Напишіть, що шукаєте: купити чи орендувати, який тип, побажання. Підберемо варіанти й зателефонуємо.",
  agentsEyebrow: "Команда",
  agentsTitle: "Наші ріелтори",
  mapEyebrow: "Офіс",
  mapTitle: "Як нас знайти",
} as const;

export const FAVORITES_PAGE = {
  eyebrow: "Збережене",
  title: "Обране",
  lead: "Список зберігається лише на цьому пристрої, у цьому браузері.",
  /** With visitor accounts on: where the list lives depends on signing in, so the prompt says it instead. */
  leadAccounts: "Об'єкти, які вам сподобалися, в одному місці.",
  signInPrompt: "Увійдіть через Google, щоб обране було на всіх пристроях",
  signInNote: "Зараз список зберігається лише в цьому браузері.",
  signInAction: "Увійти",
  suggestionsEyebrow: "Нове в каталозі",
  suggestionsTitle: "Можливо, вам сподобається",
  suggestionsAction: "Увесь каталог",
} as const;

export const SIGN_IN_PAGE = {
  eyebrow: "Акаунт",
  title: "Вхід",
  lead: "Увійдіть, щоб обране було на всіх ваших пристроях.",
  submit: "Увійти через Google",
  pending: "Відкриваємо Google…",
  inAppTitle: "Відкрийте сайт у звичайному браузері",
  inAppText:
    "Google не дозволяє входити з вбудованого браузера застосунку. Скопіюйте посилання й відкрийте його в Chrome, Safari чи іншому браузері.",
  optional: "Акаунт не обов'язковий: переглядати об'єкти, зберігати їх у цьому браузері та залишати заявки можна й без нього.",
} as const;

export const ACCOUNT_PAGE = {
  eyebrow: "Акаунт",
  title: "Мій акаунт",
  profileTitle: "Ваші дані",
  name: "Ім'я",
  email: "Email",
  method: "Спосіб входу",
  methodValue: "Увійшли через Google",
  favoritesTitle: "Обране",
  favoritesEmpty: "Поки що нічого не збережено",
  favoritesText: "Список доступний на всіх пристроях, де ви увійшли.",
  favoritesAction: "Переглянути обране",
  sessionsTitle: "Вихід",
  sessionsText: "Після виходу обране зникне з цього браузера, але залишиться в акаунті.",
  deleteTitle: "Видалити акаунт",
  deleteText: "Акаунт і збережене обране буде видалено назавжди. Заявки, які ви надсилали, залишаться в агентства.",
} as const;

export const ACCOUNT_ERROR = {
  eyebrow: "Акаунт",
  title: "Не вдалося відкрити акаунт",
  lead: "Щось пішло не так під час завантаження сторінки. Спробуйте ще раз або поверніться пізніше.",
  retry: "Спробувати ще раз",
  favorites: "До обраного",
} as const;

export const PRIVACY_PAGE = {
  eyebrow: "Правова інформація",
  draftNote: "Чернетка: текст має перевірити агентство або юрист перед запуском.",
} as const;

export const NOT_FOUND_PAGE = {
  code: "404",
  eyebrow: "Сторінку не знайдено",
  title: "Тут немає нічого, окрім повітря",
  lead: "Можливо, адресу введено з помилкою, або сторінку вже видалено. Поверніться на головну чи перегляньте наші пропозиції в каталозі.",
  home: "На головну",
  catalog: "Перейти до каталогу",
} as const;

export const ERROR_PAGE = {
  eyebrow: "Помилка",
  title: "Щось пішло не так",
  lead: "Не вдалося завантажити сторінку. Спробуйте ще раз або поверніться пізніше.",
  retry: "Спробувати ще",
  home: "На головну",
} as const;

export const CATALOG_ERROR = {
  eyebrow: "Каталог",
  title: "Не вдалося відкрити каталог",
  lead: "Щось пішло не так під час завантаження об'єктів. Спробуйте ще раз або поверніться пізніше.",
  retry: "Спробувати ще раз",
  contacts: "Контакти",
} as const;

export const PROPERTY_ERROR = {
  eyebrow: "Об'єкт",
  title: "Не вдалося відкрити об'єкт",
  lead: "Щось пішло не так під час завантаження сторінки. Спробуйте ще раз або перегляньте інші пропозиції в каталозі.",
  retry: "Спробувати ще раз",
  catalog: "До каталогу",
} as const;

export const PROPERTY_PAGE = {
  back: "До каталогу",
  similarEyebrow: "Вам може сподобатись",
  similarTitle: "Схожі об'єкти",
  similarAction: "Усі об'єкти",
  factsTitle: "Характеристики",
  eoselyaNote:
    "«єОселя»: за оцінкою агентства об'єкт відповідає умовам програми. Остаточне рішення ухвалює банк, воно залежить і від покупця.",
  descriptionTitle: "Опис",
  locationTitle: "Розташування",
} as const;
