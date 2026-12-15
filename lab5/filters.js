'use strict'; // Включаем строгий режим JavaScript.

/* ЛР5: Работа фильтров для каждой категории; логика основана на исходном script.js. */
document.querySelectorAll('.filter-btn').forEach((btn) => { //Перебираем все кнопки фильтрации.
    btn.addEventListener('click', (e) => { // Обрабатываем нажатие на фильтр.
        const category = e.currentTarget.dataset.category; // Читаем data-category нажатой кнопки, чтобы определить категорию.
        const kind = e.currentTarget.dataset.kind; //  Получаем значение data-kind для сравнения с kind блюда.
        if (activeFilters[category] === kind) { //Проверяем, нажата ли повторно уже активная кнопка.
            delete activeFilters[category]; // Снимаем фильтр, чтобы показать все блюда категории.
        } else { // Если нажат новый фильтр:
            activeFilters[category] = kind; //Запоминаем новый тип блюд только для этой категории.
        } // Завершаем проверку состояния фильтра.
        document.querySelectorAll(`.filter-btn[data-category="${category}"]`).forEach((button) => { // ТРЕБОВАНИЕ ЛР5: Обновляем кнопки только изменённой категории.
            const isActive = activeFilters[category] === button.dataset.kind; // Проверяем, соответствует ли кнопка текущему фильтру.
            button.classList.toggle('active', isActive); // ТРЕБОВАНИЕ ЛР5: Добавляем или удаляем класс active; одновременно активен только один фильтр категории.
            button.setAttribute('aria-pressed', String(isActive)); // Передаём состояние кнопки вспомогательным технологиям.
        }); // Завершаем обновление кнопок фильтров.
        renderCards(); // ТРЕБОВАНИЕ ЛР5: Перерисовываем блюда с учётом активных фильтров и сортировки.
        updateOrder(); // ТРЕБОВАНИЕ ЛР5: Восстанавливаем рамки после отрисовки и сохраняем заказ, сумму и keyword скрытых блюд.
    }); // Завершаем обработчик клика по фильтру.
}); // Завершаем перебор кнопок фильтрации.
