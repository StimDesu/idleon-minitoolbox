# Вспомогательный оверлей

[Скачать для Windows](https://stimdesu.github.io/idleon-minitoolbox/overlay/overlay.zip) · [Инструкция и горячие клавиши](OVERLAY.txt)

Распакуйте архив целиком и запустите `Start.cmd`. В общем окне выберите режим.

- **Лаборатория** принимает код LAB1 или файл маршрута из [планировщика](https://stimdesu.github.io/idleon-minitoolbox/#lab).
- **Шестерёнки** принимают код перестановок из [оптимизатора](https://stimdesu.github.io/idleon-minitoolbox/#cogs).

Оверлей показывает подсказки поверх активного окна игры. Снимки обрабатываются локально. Переключение в игру выполняется по кнопке.

## Разработка

В этой папке хранятся приложение Windows (`app.py`), распознавание шестерёнок (`cog_tracker.py`), экспорт для обеих страниц (`web.js`), тесты и сборщик. Сборщик берёт общие изображения и разметку из `lab/` и `cogs/` и включает их в автономный архив.

Из корня репозитория выполните

```sh
node --test overlay/tests/web.test.js
python -B -m unittest discover -s overlay/tests
python -B overlay/build.py
```

После изменения настольного приложения или его ресурсов добавьте обновлённый `overlay/overlay.zip` в тот же коммит.
