'use strict'; // Включаем строгий режим JavaScript.

const panel = document.getElementById('order-panel'); // ЛР8: Получаем липкую панель перехода к оформлению заказа.
const panelTotal = document.getElementById('panel-total'); // ЛР8: Получаем элемент текущей стоимости заказа.
const panelHint = document.getElementById('panel-hint'); // ЛР8: Получаем элемент подсказки о недостающих блюдах.
const goToOrder = document.getElementById('go-to-order'); // ЛР8: Получаем ссылку на страницу оформления.

function updateOrder() { // ЛР8: Обновляем панель и выделение карточек после выбора, фильтрации и восстановления.
    const hasItems = Object.keys(selectedDishes).length > 0; // Проверяем, выбрано ли хотя бы одно блюдо.
    panel.hidden = !hasItems; // Если заказ пуст, полностью скрываем панель.
    panelTotal.textContent = `${getTotal()}₽`; // Пересчитываем и выводим стоимость выбранных блюд.
    const error = hasItems ? getOrderError(selectedDishes) : 'Заказ пуст'; // Проверяем точное соответствие одному из комбо ЛР6.
    panelHint.textContent = hasItems && error ? error : ''; // Показываем подсказку только для незавершённого комбо.
    if (!error) { // Если набор блюд соответствует допустимому комбо.
        goToOrder.href = 'order.html'; // Делаем ссылку доступной для перехода на отдельную страницу.
        goToOrder.removeAttribute('tabindex'); // Возвращаем ссылку в порядок клавиатурной навигации.
    } else { // Если состав заказа не соответствует ни одному из комбо.
        goToOrder.removeAttribute('href'); // Реально удаляем возможность перехода по ссылке.
        goToOrder.setAttribute('tabindex', '-1'); // Исключаем выключенную ссылку из навигации клавишей Tab.
    } // Завершаем управление ссылкой.
    goToOrder.setAttribute('aria-disabled', String(Boolean(error))); // Передаём состояние доступности вспомогательным технологиям и CSS.
    document.querySelectorAll('.dish-card').forEach((card) => { // Перебираем видимые карточки меню, в том числе после фильтрации.
        const dish = dishes.find((item) => item.id === Number(card.dataset.dish)); // Находим объект по числовому идентификатору карточки.
        if (!dish) return; // Пропускаем карточку, если её блюдо не найдено.
        const isSelected = selectedDishes[dish.category]?.id === dish.id; // Проверяем, совпадает ли карточка с сохранённым выбором.
        card.classList.toggle('selected', isSelected); // Включаем или выключаем оранжевую рамку выбранного блюда.
        card.querySelector('.add-btn').setAttribute('aria-pressed', String(isSelected)); // Обновляем доступное состояние кнопки.
    }); // Завершаем обновление карточек.
} // Завершаем обновление меню и панели.

document.querySelector('main').addEventListener('click', (event) => { // Один обработчик для всех динамических кнопок «Добавить».
    const button = event.target.closest('.add-btn'); // Определяем, нажата ли кнопка добавления.
    if (!button) return; // Игнорируем остальные клики в меню.
    const id = Number(button.closest('.dish-card').dataset.dish); // Получаем числовой id выбранного блюда.
    selectDish(id); // Добавляем или заменяем блюдо и сохраняем его id в localStorage.
    updateOrder(); // Немедленно обновляем сумму, доступность ссылки и выделение карточек.
}); // Завершаем обработчик нажатия.

window.addEventListener('storage', (event) => { // ЛР8: Синхронизируем заказ, если его изменили в другой вкладке.
    if (event.key !== ORDER_KEY && event.key !== null) return; // Игнорируем изменения чужих ключей хранилища.
    if (dishes.length === 0) return; // Дожидаемся получения каталога, чтобы найти блюда по id.
    restoreOrder(); // Восстанавливаем обновившийся состав заказа из localStorage.
    updateOrder(); // Перерисовываем выделение блюд и панель.
}); // Завершаем синхронизацию вкладок.

async function initLunchPage() { // ЛР8: Инициализируем страницу при каждом открытии и обновлении.
    try { // Обрабатываем ошибки загрузки каталога.
        await loadDishes(); // Сначала получаем актуальные цены, фотографии и данные блюд с сервера.
        restoreOrder(); // Затем находим сохранённые id в полученном каталоге.
        renderCards(); // Отображаем все доступные блюда, учитывая фильтры.
        updateOrder(); // Выделяем ранее выбранные блюда и восстанавливаем сумму заказа.
        document.getElementById('menu-status').hidden = true; // Скрываем сообщение о завершённой загрузке.
    } catch (error) { // Если запрос или обработка завершились ошибкой.
        showLoadError(error); // Выводим понятное уведомление пользователю.
    } // Завершаем обработку ошибки.
} // Завершаем инициализацию меню.

initLunchPage(); // Запускаем получение каталога и восстановление заказа при открытии страницы.
