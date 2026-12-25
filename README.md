# kerosinelab.com

Сайт студии Kerosine Lab. Публикуется через GitHub Pages из корня ветки `main`.

## Где что менять

| Что | Файл |
|---|---|
| Тексты главной и меню (EN / RU / RO) | `src/i18n/en.json`, `ru.json`, `ro.json` |
| Список игр | `src/games.json` |
| Политика конфиденциальности | `src/privacy/en.html`, `ru.html`, `ro.html` |
| Разметка страниц | `src/layout.html`, `src/home.html`, `src/404.html` |
| Стили и «песочница» с блоками | `assets/site.css`, `assets/site.js` |
| Логотип в шапке | `assets/logo.svg` |
| Значок сайта (вкладка браузера, экран телефона) | `favicon.svg`, `favicon.ico`, `apple-touch-icon.png` |
| Картинка для ссылок в соцсетях и мессенджерах | `assets/og.png` (1200×630) |

Файлы `index.html`, `privacy.html`, `ru/`, `ro/`, `404.html`, `sitemap.xml`, `robots.txt` собираются автоматически — руками их не правим.

## Как обновить сайт

```
node build.mjs
git add -A
git commit -m "что поменяли"
git push
```

Через минуту-две изменения будут на kerosinelab.com.

## Новая игра

Добавить запись в `src/games.json` (тексты на всех языках, картинку в `assets/`), статус: `dev`, `testing` или `live`; для вышедшей игры заполнить `play` ссылкой на Google Play (кнопка «Google Play») или на саму игру в браузере (кнопка «Играть»). `platform` — одна строка для всех языков (`"Android"`) или текст на каждый язык. Затем `node build.mjs`.

## Новый язык

Скопировать `src/i18n/en.json` и `src/privacy/en.html` под новым кодом языка, перевести, добавить код в `LANGS` в `build.mjs`, добавить тексты игр в `src/games.json`.
