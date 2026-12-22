'use strict'; // Включаем строгий режим JavaScript.

const activeFilters = {}; // ЛР5: Храним выбранный фильтр для каждой категории.

function createDishCard(dish, orderPage = false) { // ЛР8: Одна функция создаёт карточки как на странице меню, так и на странице заказа.
    const card = document.createElement('div'); // Создаём контейнер карточки блюда.
    card.className = 'dish-card'; // Сохраняем внешний вид карточек из предыдущих лабораторных.
    card.dataset.dish = String(dish.id); // ЛР8: Записываем в атрибут data-dish числовой идентификатор блюда.
    const image = document.createElement('img'); // Создаём элемент фотографии.
    image.src = dish.image; // Устанавливаем путь изображения из загруженного JSON.
    image.alt = dish.name; // Указываем альтернативное описание фотографии.
    const price = document.createElement('p'); // Создаём элемент цены.
    price.className = 'price'; // Используем существующие стили цены.
    price.textContent = `${dish.price}₽`; // Выводим цену блюда в рублях.
    const name = document.createElement('p'); // Создаём элемент названия.
    name.className = 'name'; // Назначаем прежний класс оформления названия.
    name.textContent = dish.name; // Вставляем название из актуального каталога.
    const weight = document.createElement('p'); // Создаём элемент веса или объёма.
    weight.className = 'weight'; // Подключаем имеющееся оформление веса.
    weight.textContent = dish.count; // Выводим вес, объём или количество.
    const button = document.createElement('button'); // Создаём кнопку действия с блюдом.
    button.type = 'button'; // Не позволяем кнопке случайно отправлять форму.
    button.className = orderPage ? 'remove-btn' : 'add-btn'; // ЛР8: Выбираем класс действия в зависимости от страницы.
    button.textContent = orderPage ? 'Удалить' : 'Добавить'; // ЛР8: На странице заказа кнопка удаляет блюдо, на странице меню добавляет.
    card.append(image, price, name, weight, button); // Собираем карточку из созданных элементов.
    return card; // Возвращаем готовую карточку для вставки в нужный контейнер.
} // Завершаем создание карточки.

function renderCards() { // ЛР4–5: Рисуем все доступные блюда на странице «Собрать ланч».
    categories.forEach((cat) => { // Перебираем пять категорий меню.
        const container = document.getElementById(`category-${cat}`); // Находим сетку текущей категории.
        let categoryDishes = dishes.filter((dish) => dish.category === cat); // Отбираем блюда текущей категории.
        if (activeFilters[cat]) categoryDishes = categoryDishes.filter((dish) => dish.kind === activeFilters[cat]); // Применяем сохранённый фильтр категории.
        categoryDishes.sort((a, b) => a.name.localeCompare(b.name, 'ru')); // Сортируем блюда по русскому алфавиту.
        container.replaceChildren(); // Очищаем старые карточки перед повторной отрисовкой.
        categoryDishes.forEach((dish) => container.append(createDishCard(dish))); // Создаём и добавляем карточки с кнопкой «Добавить».
    }); // Завершаем перебор категорий.
} // Завершаем отображение меню.

function renderOrderCards() { // ЛР8: Отображаем исключительно выбранные блюда на странице оформления.
    const container = document.getElementById('order-grid'); // Находим контейнер карточек заказа.
    container.replaceChildren(); // Удаляем прежние карточки, чтобы не создавать дубликаты.
    categories.forEach((cat) => { // Перебираем категории в том же порядке, что и в меню.
        const dish = selectedDishes[cat]; // Получаем сохранённое блюдо текущей категории.
        if (dish) container.append(createDishCard(dish, true)); // Если блюдо выбрано, создаём карточку с кнопкой «Удалить».
    }); // Завершаем отрисовку сохранённых блюд.
    document.getElementById('order-empty').hidden = Object.keys(selectedDishes).length > 0; // Показываем сообщение со ссылкой только при пустом заказе.
} // Завершаем отображение состава заказа.
