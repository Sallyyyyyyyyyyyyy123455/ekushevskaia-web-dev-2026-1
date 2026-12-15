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

/* ЛР7: Загружаем все блюда из JSON, используя Fetch API. */
async function loadDishes() { // ТРЕБОВАНИЕ ЛР7: Асинхронная функция загрузки данных о блюдах.
    const status = document.getElementById('menu-status'); // Находим строку состояния загрузки.
    if (location.protocol === 'file:') {
        status.textContent = 'Откройте сайт через start_demo.bat или python demo_server.py: fetch требует HTTP-сервер.';
        return;
    }
    try { // Обрабатываем возможные ошибки сети и формата данных.
        const response = await fetch('api.json'); // ТРЕБОВАНИЕ ЛР7: Выполняем GET-запрос к JSON-файлу вместо неработающего API Политеха.
        if (!response.ok) { // ТРЕБОВАНИЕ ЛР7: Проверяем HTTP-статус ответа.
            throw new Error(`HTTP ${response.status}`); // Прерываем загрузку, если сервер вернул ошибку.
        } // Завершаем проверку ответа.
        const data = await response.json(); // ТРЕБОВАНИЕ ЛР7: Преобразуем ответ в массив объектов JavaScript.
        if (!Array.isArray(data)) { // Проверяем, что получен именно массив блюд, а не описание API.
            throw new Error('Ожидался массив блюд'); // Сообщаем об ошибочном формате JSON.
        } // Завершаем проверку формата.
        dishes = data.map((item) => { // ТРЕБОВАНИЕ ЛР7: Заполняем массив исключительно данными из ответа.
            let cat = item.category; // Получаем исходную категорию из JSON.
            if (cat === 'main_course') cat = 'main'; // Приводим категорию главных блюд к id существующей секции.
            if (cat === 'salad') cat = 'salads'; // Приводим категорию салатов к id существующей секции.
            if (cat === 'snack') cat = 'snacks'; // Приводим категорию снеков к id существующей секции.
            if (cat === 'drink') cat = 'drinks'; // Приводим категорию напитков к id существующей секции.
            if (cat === 'dessert') cat = 'desserts'; // Приводим категорию десертов к id существующей секции.
            return { ...item, category: cat }; // Сохраняем все данные блюда, меняя только название категории.
        }); // Завершаем преобразование полученного массива.
        renderCards(); // ТРЕБОВАНИЕ ЛР7: Отображаем блюда только после завершения загрузки; сохраняем фильтрацию и сортировку ЛР4–5.
        updateOrder(); // ТРЕБОВАНИЕ ЛР7: Обновляем состояние заказа, стоимость и рамки карточек.
        status.hidden = true; // Скрываем сообщение о загрузке, чтобы внешний вид остался прежним.
    } catch (error) { // Обрабатываем ошибки запроса или разбора JSON.
        status.textContent = 'Не удалось загрузить меню. Обновите страницу и проверьте подключение к серверу.'; // Показываем понятное сообщение вместо пустого меню.
        console.error('Ошибка загрузки блюд:', error); // Выводим техническую причину ошибки для отладки.
    } // Завершаем обработку ошибок; запасного статического массива нет.
} // Завершаем функцию loadDishes.

// Локальная демонстрация: форма отправляется на наш тестовый сервер, а не в Интернет.
// При обычном размещении сайта исходный action формы не меняется.
if (['127.0.0.1', 'localhost'].includes(location.hostname) &&
    new URLSearchParams(location.search).get('demo') === '1') {
    form.action = '/demo-order';
    const notice = document.createElement('p');
    notice.textContent = 'Локальная демонстрация: меню из api.json, отправка заказа тестовая.';
    notice.setAttribute('role', 'status');
    document.getElementById('menu-status').before(notice);
}

loadDishes(); // ТРЕБОВАНИЕ ЛР7: Запускаем загрузку после построения HTML и объявления функций.
