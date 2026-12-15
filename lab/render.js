'use strict'; // Включаем строгий режим JavaScript.

/* ЛР4: Динамическое отображение карточек блюд. */
const categories = ['main', 'salads', 'snacks', 'drinks', 'desserts']; // Список категорий из исходного проекта; соответствует id контейнеров.

const activeFilters = {}; // ТРЕБОВАНИЕ ЛР5: Храним активный фильтр отдельно для каждой категории; изначально фильтров нет.

const renderCards = () => { // ТРЕБОВАНИЕ ЛР4: Функция отрисовки карточек из массива dishes.
    categories.forEach((cat) => { // ТРЕБОВАНИЕ ЛР4: Перебираем все категории.
        const container = document.getElementById(`category-${cat}`); // ТРЕБОВАНИЕ ЛР4: Находим соответствующий контейнер через DOM.
        let categoryDishes = dishes.filter((d) => d.category === cat); // Отбираем блюда текущей категории.
        if (activeFilters[cat]) { // ТРЕБОВАНИЕ ЛР5: Проверяем, выбран ли фильтр для этой категории.
            categoryDishes = categoryDishes.filter((d) => d.kind === activeFilters[cat]); // ТРЕБОВАНИЕ ЛР5: Оставляем блюда с подходящим kind.
        } // Завершаем проверку активного фильтра.
        categoryDishes.sort((a, b) => a.name.localeCompare(b.name, 'ru')); // ТРЕБОВАНИЕ ЛР4: Сортируем блюда по русскому алфавиту методом sort().
        container.innerHTML = ''; // Очищаем контейнер, чтобы не создавать дубликаты при повторном вызове.
        categoryDishes.forEach((dish) => { // ТРЕБОВАНИЕ ЛР4: Перебираем блюда категории.
            const card = document.createElement('div'); // ТРЕБОВАНИЕ ЛР4: Динамически создаём HTML-элемент карточки.
            card.className = 'dish-card'; // ТРЕБОВАНИЕ ЛР2: Используем существующий класс оформления.
            card.dataset.dish = dish.keyword; // ТРЕБОВАНИЕ ЛР4: Устанавливаем data-dish с уникальным keyword.
            const image = document.createElement('img'); // ТРЕБОВАНИЕ ЛР2, ЛР4: Создаём изображение блюда через DOM.
            image.src = dish.image; // Подставляем путь к фотографии из массива.
            image.alt = dish.name; // Добавляем альтернативный текст изображения.
            const price = document.createElement('p'); // ТРЕБОВАНИЕ ЛР2: Создаём абзац цены.
            price.className = 'price'; // Используем существующий CSS-класс цены.
            price.textContent = `${dish.price}₽`; // Выводим цену в рублях.
            const name = document.createElement('p'); // ТРЕБОВАНИЕ ЛР2: Создаём абзац названия.
            name.className = 'name'; // Используем существующий CSS-класс названия.
            name.textContent = dish.name; // Выводим название блюда из объекта.
            const weight = document.createElement('p'); // ТРЕБОВАНИЕ ЛР2: Создаём абзац веса или объёма.
            weight.className = 'weight'; // Используем существующий CSS-класс веса.
            weight.textContent = dish.count; // Выводим вес, объём или количество.
            const button = document.createElement('button'); // ТРЕБОВАНИЕ ЛР2, ЛР4: Создаём кнопку выбора блюда.
            button.type = 'button'; // Кнопка не отправляет форму заказа.
            button.className = 'add-btn'; // Сохраняем класс кнопки из исходного скрипта.
            button.textContent = 'Добавить'; // ТРЕБОВАНИЕ ЛР4: Подписываем кнопку добавления.
            card.append(image, price, name, weight, button); // ТРЕБОВАНИЕ ЛР4: Собираем карточку из созданных элементов DOM.
            container.appendChild(card); // ТРЕБОВАНИЕ ЛР4: Добавляем карточку в нужную секцию страницы.
        }); // Завершаем перебор блюд.
    }); // Завершаем перебор категорий.
}; // Завершаем функцию renderCards.

// ТРЕБОВАНИЕ ЛР7: renderCards() вызывается только после получения данных в loadDishes(), а также при переключении фильтров.
