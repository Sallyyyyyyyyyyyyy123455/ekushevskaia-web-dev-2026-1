'use strict'; // Включаем строгий режим JavaScript.

/* ЛР6 — проверка пяти допустимых комбинаций и динамические уведомления. */
const lunchVariants = [ // ТРЕБОВАНИЕ ЛР6: Массив пяти разрешённых составов ланча; снеки заменяют супы.
    ['snacks', 'main', 'salads', 'drinks'], // Комбо 1: снеки, главное блюдо, салат, напиток.
    ['snacks', 'main', 'drinks'], // Комбо 2: снеки, главное блюдо, напиток.
    ['snacks', 'salads', 'drinks'], // Комбо 3: снеки, салат, напиток.
    ['main', 'salads', 'drinks'], // Комбо 4: главное блюдо, салат, напиток.
    ['main', 'drinks'] // Комбо 5: главное блюдо и напиток.
]; // Завершаем список допустимых вариантов.

const showNotification = (message) => { // ТРЕБОВАНИЕ ЛР6: Динамически создаём уведомление при каждой ошибке.
    const dialog = document.createElement('dialog'); // ТРЕБОВАНИЕ ЛР6: Создаём модальное окно через DOM.
    dialog.className = 'order-notification'; // Назначаем класс для фиксированного центрированного окна.
    const text = document.createElement('p'); // ТРЕБОВАНИЕ ЛР6: Создаём элемент сообщения.
    text.id = 'notification-message'; // Идентификатор сообщения для доступности.
    text.textContent = message; // ТРЕБОВАНИЕ ЛР6: Выводим текст о недостающих блюдах.
    dialog.setAttribute('aria-labelledby', text.id); // Связываем название диалога с его сообщением.
    const button = document.createElement('button'); // ТРЕБОВАНИЕ ЛР6: Создаём кнопку закрытия.
    button.type = 'button'; // Кнопка не должна отправлять форму.
    button.className = 'notification-ok'; // Подключаем стили кнопки и hover.
    button.textContent = 'Окей'; // ТРЕБОВАНИЕ ЛР6: Подписываем кнопку.
    button.addEventListener('click', () => { // ТРЕБОВАНИЕ ЛР6: Обрабатываем нажатие на кнопку.
        dialog.close(); // ТРЕБОВАНИЕ ЛР6: Закрываем модальное окно.
    }); // Завершаем обработчик нажатия.
    dialog.addEventListener('close', () => { // Обрабатываем закрытие кнопкой или клавишей Escape.
        dialog.remove(); // ТРЕБОВАНИЕ ЛР6: Удаляем уведомление из DOM, чтобы следующее создавалось заново.
    }); // Завершаем обработчик закрытия.
    dialog.append(text, button); // ТРЕБОВАНИЕ ЛР6: Добавляем текст и кнопку внутрь окна.
    document.body.append(dialog); // ТРЕБОВАНИЕ ЛР6: Вставляем уведомление в документ.
    dialog.showModal(); // ТРЕБОВАНИЕ ЛР6: Показываем модальное окно поверх всех элементов страницы.
}; // Завершаем функцию создания уведомления.

const getOrderError = (selection) => { // ТРЕБОВАНИЕ ЛР6: Проверяем состав и возвращаем сообщение об ошибке.
    const chosen = Object.keys(selection); // Получаем названия всех выбранных категорий.
    const withoutDessert = chosen.filter((category) => category !== 'desserts'); // ТРЕБОВАНИЕ ЛР6: Десерт не влияет на допустимость комбо.
    const isValid = lunchVariants.some((variant) => { // ТРЕБОВАНИЕ ЛР6: Ищем точное совпадение с одним из пяти вариантов.
        return variant.length === withoutDessert.length && variant.every((category) => withoutDessert.includes(category)); // Сравниваем число и состав категорий независимо от порядка выбора.
    }); // Завершаем поиск подходящего варианта.
    if (isValid) return ''; // ТРЕБОВАНИЕ ЛР6: При корректном составе ошибки нет.
    if (chosen.length === 0) return 'Ничего не выбрано. Выберите блюда для заказа'; // ТРЕБОВАНИЕ ЛР6: Уведомление 1 для пустого заказа.
    const hasMain = chosen.includes('main'); // Проверяем наличие главного блюда.
    const hasSalad = chosen.includes('salads'); // Проверяем наличие салата или стартера.
    const hasSnack = chosen.includes('snacks'); // Проверяем наличие снеков вместо супа.
    const hasDrink = chosen.includes('drinks'); // Проверяем наличие напитка.
    if (!hasDrink && (hasMain || (hasSnack && hasSalad))) return 'Выберите напиток'; // ТРЕБОВАНИЕ ЛР6: Уведомление 2, если не хватает только напитка.
    if (hasSnack && !hasMain && !hasSalad) return 'Выберите главное блюдо/салат/стартер'; // ТРЕБОВАНИЕ ЛР6: Уведомление 3, если выбраны снеки без главного и салата.
    if (hasSalad && !hasSnack && !hasMain) return 'Выберите снеки или главное блюдо'; // ТРЕБОВАНИЕ ЛР6: Уведомление 4 для салата без снеков и главного блюда.
    return 'Выберите главное блюдо'; // ТРЕБОВАНИЕ ЛР6: Уведомление 5 для напитка и/или десерта без остальных блюд.
}; // Завершаем функцию проверки состава.
