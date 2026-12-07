'use strict'; // Включаем строгий режим JavaScript.

/* ЛР4: Выбор блюд, обновление формы и подсчёт стоимости. */
let selectedDishes = {}; // ТРЕБОВАНИЕ ЛР4: Храним одно выбранное блюдо для каждой категории только в памяти страницы.
const form = document.getElementById('checkout-form'); // Находим существующую форму заказа из ЛР3.
const emptyOrder = document.getElementById('empty-order'); // Находим сообщение «Ничего не выбрано».
const selectedBlock = document.getElementById('selected-dishes'); // Находим блок категорий заказа.
const totalBlock = document.getElementById('order-total'); // Находим блок итоговой стоимости.
const totalEl = document.getElementById('total-price'); // Находим элемент, в который выводится сумма.

const updateOrder = () => { // ТРЕБОВАНИЕ ЛР4: Обновляем раздел «Ваш заказ» после выбора блюда.
    const hasItems = Object.keys(selectedDishes).length > 0; // Проверяем, выбрано ли хотя бы одно блюдо.
    emptyOrder.hidden = hasItems; // ТРЕБОВАНИЕ ЛР4: Скрываем сообщение о пустом заказе при первом выборе.
    selectedBlock.hidden = !hasItems; // ТРЕБОВАНИЕ ЛР4: Показываем категории только при наличии выбранных блюд.
    totalBlock.hidden = !hasItems; // ТРЕБОВАНИЕ ЛР4: Скрываем стоимость, если заказ пуст.
    let total = 0; // ТРЕБОВАНИЕ ЛР4: Начинаем подсчёт общей стоимости с нуля.
    categories.forEach((cat) => { // Перебираем все пять категорий меню.
        const dish = selectedDishes[cat]; // Получаем текущее выбранное блюдо категории.
        const text = document.getElementById(`selected-${cat}`); // Находим строку категории в форме.
        const input = document.getElementById(`order-${cat}`); // Находим скрытое поле этой категории.
        if (dish) { // Проверяем, есть ли выбранное блюдо в данной категории.
            text.textContent = `${dish.name} ${dish.price}₽`; // ТРЕБОВАНИЕ ЛР4: Показываем название и цену выбранного блюда.
            text.classList.add('has-dish'); // Добавляем класс оформления выбранного блюда.
            input.value = dish.keyword; // ТРЕБОВАНИЕ ЛР4: Записываем keyword в поле, отправляемое методом POST.
            input.disabled = false; // ТРЕБОВАНИЕ ЛР4: Включаем поле, чтобы выбранное блюдо попало в отправляемые данные.
            total += dish.price; // ТРЕБОВАНИЕ ЛР4: Прибавляем цену блюда к общей стоимости.
        } else { // Если блюдо этой категории не выбрано:
            text.textContent = cat === 'drinks' ? 'Напиток не выбран' : 'Блюдо не выбрано'; // ТРЕБОВАНИЕ ЛР4: Выводим нужное сообщение для пустой категории.
            text.classList.remove('has-dish'); // Возвращаем серое оформление сообщения.
            input.value = ''; // Очищаем скрытое поле невыбранной категории.
            input.disabled = true; // Не отправляем невыбранные блюда на сервер.
        } // Завершаем условие выбора.
    }); // Завершаем перебор категорий.
    totalEl.textContent = `${total}₽`; // ТРЕБОВАНИЕ ЛР4: Выводим итоговую стоимость всех выбранных блюд.
    document.querySelectorAll('.dish-card').forEach((card) => { // Перебираем динамически созданные карточки.
        const dish = dishes.find((d) => d.keyword === card.dataset.dish); // ТРЕБОВАНИЕ ЛР4: Находим объект по data-dish.
        const isSelected = selectedDishes[dish.category]?.keyword === dish.keyword; // Проверяем, выбрано ли именно это блюдо.
        card.classList.toggle('selected', isSelected); // ТРЕБОВАНИЕ ЛР4: Добавляем или снимаем рамку выбранной карточки.
        card.querySelector('.add-btn').setAttribute('aria-pressed', String(isSelected)); // Сообщаем вспомогательным технологиям состояние кнопки.
    }); // Завершаем обновление карточек.
}; // Завершаем функцию обновления заказа.

/* ТРЕБОВАНИЕ ЛР4: Обработка кнопок «Добавить» через делегирование событий. */
document.querySelector('main').addEventListener('click', (e) => { // Один обработчик для всех динамических карточек в main.
    const button = e.target.closest('.add-btn'); // Определяем, была ли нажата кнопка добавления.
    if (!button) return; // Игнорируем клики по остальным элементам меню.
    const card = button.closest('.dish-card'); // Находим карточку, которой принадлежит кнопка.
    const keyword = card.dataset.dish; // ТРЕБОВАНИЕ ЛР4: Читаем значение атрибута data-dish.
    const dish = dishes.find((d) => d.keyword === keyword); // ТРЕБОВАНИЕ ЛР4: Находим блюдо в массиве по keyword.
    if (!dish) return; // Защита на случай отсутствующего объекта.
    selectedDishes[dish.category] = dish; // ТРЕБОВАНИЕ ЛР4: Добавляем блюдо или заменяем предыдущее в той же категории.
    updateOrder(); // ТРЕБОВАНИЕ ЛР4: Обновляем название, цену, рамки и общую стоимость.
}); // Завершаем обработчик кликов.

form.addEventListener('reset', () => { // ТРЕБОВАНИЕ ЛР3, ЛР4: Сброс формы должен сбрасывать и динамический заказ.
    selectedDishes = {}; // Удаляем все выбранные блюда из памяти страницы.
    updateOrder(); // Очищаем скрытые поля, рамки, сумму и возвращаем сообщение о пустом заказе.
}); // Завершаем обработчик сброса.

updateOrder(); // ТРЕБОВАНИЕ ЛР4: При первом открытии страницы показываем «Ничего не выбрано».
