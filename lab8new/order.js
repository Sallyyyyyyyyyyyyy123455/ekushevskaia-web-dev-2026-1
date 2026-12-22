'use strict'; // Включаем строгий режим JavaScript.

const form = document.getElementById('checkout-form'); // ЛР8: Получаем перенесённую на отдельную страницу форму заказа.
const orderGrid = document.getElementById('order-grid'); // ЛР8: Находим контейнер карточек выбранных блюд.
const submitButton = form.querySelector('.btn-submit'); // Находим кнопку отправки формы.
const resetButton = form.querySelector('.btn-reset'); // Находим кнопку сброса контактных данных.
const exactTime = document.getElementById('exact_time'); // Получаем поле точного времени доставки.
let catalogReady = false; // Не разрешаем отправлять заказ, пока каталог не загрузился.
let sending = false; // Защищаем от повторного нажатия «Отправить» во время запроса.

const fieldNames = { // Соответствие категорий сайта именам полей API ЛР8.
    main: 'main_course_id', // Числовой идентификатор главного блюда.
    salads: 'salad_id', // Числовой идентификатор салата.
    snacks: 'soup_id', // Только в демонстрации: снеки заменяют супы, как в нашей ЛР6.
    drinks: 'drink_id', // Числовой идентификатор напитка.
    desserts: 'dessert_id' // Числовой идентификатор десерта.
}; // Завершаем таблицу соответствий.

function updateOrderSummary() { // ЛР8: Обновляем левую часть формы с названиями и ценами блюд.
    categories.forEach((cat) => { // Перебираем все допустимые категории.
        const dish = selectedDishes[cat]; // Получаем выбранное блюдо текущей категории.
        const text = document.getElementById(`selected-${cat}`); // Получаем текстовое поле названия и цены.
        const input = document.getElementById(`order-${cat}`); // Получаем скрытое поле для передачи идентификатора.
        if (dish) { // Если блюдо в данной категории выбрано.
            text.textContent = `${dish.name} — ${dish.price}₽`; // Показываем его название и стоимость.
            text.classList.add('has-dish'); // Применяем прежний класс оформления выбранного блюда.
            input.value = String(dish.id); // Записываем числовой идентификатор, а не название или keyword.
            input.disabled = false; // Включаем поле для отправки вместе с формой.
        } else { // Если блюдо не выбрано или его только что удалили.
            text.textContent = cat === 'main' ? 'Не выбрано' : 'Не выбран'; // Показываем сообщение о невыбранной категории.
            text.classList.remove('has-dish'); // Убираем оформление выбранного блюда.
            input.value = ''; // Очищаем скрытый идентификатор.
            input.disabled = true; // Не отправляем отсутствующие необязательные блюда на сервер.
        } // Завершаем проверку категории.
    }); // Завершаем перебор всех категорий.
    document.getElementById('total-price').textContent = `${getTotal()}₽`; // Пересчитываем и выводим итоговую стоимость.
} // Завершаем обновление левой части формы.

function updateControls() { // ЛР8: Управляем доступностью кнопок во время загрузки и отправки.
    submitButton.disabled = !catalogReady || sending; // Кнопка отправки доступна после загрузки каталога, если запрос ещё не выполняется.
    resetButton.disabled = sending; // Запрещаем изменять форму сбросом во время запроса.
    orderGrid.querySelectorAll('.remove-btn').forEach((button) => { // Перебираем кнопки удаления карточек.
        button.disabled = sending; // Не позволяем менять уже отправляемый состав заказа.
    }); // Завершаем обновление кнопок удаления.
} // Завершаем управление кнопками.

function refreshOrderPage() { // ЛР8: Обновляем страницу после восстановления, удаления или отправки заказа.
    renderOrderCards(); // Создаём только карточки выбранных блюд и обновляем сообщение о пустом заказе.
    updateOrderSummary(); // Обновляем названия, цены, скрытые поля и итоговую сумму.
    updateControls(); // Обновляем доступность кнопок.
} // Завершаем обновление страницы.

orderGrid.addEventListener('click', (event) => { // ЛР8: Делегируем обработку кликов по динамическим кнопкам удаления.
    const button = event.target.closest('.remove-btn'); // Проверяем, была ли нажата кнопка «Удалить».
    if (!button || sending) return; // Игнорируем остальные клики и изменения во время отправки.
    const id = Number(button.closest('.dish-card').dataset.dish); // Получаем числовой идентификатор удаляемого блюда.
    removeDish(id); // Удаляем блюдо из памяти и localStorage.
    refreshOrderPage(); // Убираем карточку со страницы и пересчитываем состав и стоимость формы.
}); // Завершаем обработчик удаления.

function updateDeliveryTime() { // ЛР8: Настраиваем обязательность времени в зависимости от варианта доставки.
    const byTime = document.getElementById('delivery-by-time').checked; // Проверяем, выбрана ли доставка к заданному времени.
    exactTime.disabled = !byTime; // Отключаем время, если выбрана доставка как можно скорее.
    exactTime.required = byTime; // Требуем заполнить время только для доставки по расписанию.
    if (!byTime) exactTime.value = ''; // Очищаем время, чтобы не отправлять ненужное значение.
} // Завершаем настройку поля времени.

form.querySelectorAll('[name="delivery_type"]').forEach((radio) => { // Находим два переключателя типа доставки.
    radio.addEventListener('change', updateDeliveryTime); // Перенастраиваем поле после изменения выбранного варианта.
}); // Завершаем подключение обработчиков переключателей.

form.addEventListener('reset', (event) => { // ЛР8: Сброс формы не должен удалять уже выбранные блюда.
    if (sending) { // Если отправка уже выполняется.
        event.preventDefault(); // Отменяем сброс на время запроса.
        return; // Завершаем обработчик.
    } // Завершаем проверку отправки.
    setTimeout(() => { // Ждём, пока браузер сбросит значения полей формы.
        updateDeliveryTime(); // Восстанавливаем состояние поля времени.
        updateOrderSummary(); // Возвращаем идентификаторы и цены выбранных блюд.
    }, 0); // Запускаем обновление после стандартного сброса формы.
}); // Завершаем обработчик сброса.

function getDeliveryError() { // ЛР8: Проверяем правила времени доставки из задания.
    if (!document.getElementById('delivery-by-time').checked) return ''; // Для доставки как можно скорее время не требуется.
    if (!exactTime.value) return 'Укажите время доставки.'; // Проверяем обязательность времени при доставке по расписанию.
    const [hours, minutes] = exactTime.value.split(':').map(Number); // Получаем числовые часы и минуты.
    const totalMinutes = hours * 60 + minutes; // Переводим выбранное время в минуты от начала суток.
    if (totalMinutes < 7 * 60 || totalMinutes > 23 * 60 || minutes % 5 !== 0) return 'Выберите время с 07:00 до 23:00 с шагом 5 минут.'; // Проверяем допустимый диапазон и шаг.
    const now = new Date(); // Получаем текущее локальное время пользователя.
    const currentMinutes = now.getHours() * 60 + now.getMinutes(); // Переводим текущее время в минуты.
    if (totalMinutes < currentMinutes) return 'Время доставки не должно быть раньше текущего времени.'; // Запрещаем выбрать прошедшее время.
    return ''; // Пустая строка означает, что ошибок времени нет.
} // Завершаем проверку времени.

function getOrderEndpoint() { // ЛР8: Определяем адрес демонстрационного POST-сервера.
    const isLocalDemo = ['127.0.0.1', 'localhost'].includes(location.hostname) && location.port === '8000'; // Проверяем, запущен ли включённый в проект локальный сервер.
    return isLocalDemo ? '/labs/api/orders?api_key=demo' : 'https://httpbin.org/post'; // Локальный сервер имитирует API; на Netlify используется тестовый HTTP-сервис.
} // Завершаем выбор адреса отправки.

function buildOrderData() { // ЛР8: Формируем тело запроса в формате multipart/form-data согласно заданию.
    const data = new FormData(form); // Создаём объект FormData из всех активных полей формы.
    data.set('subscribe', document.getElementById('subscribe').checked ? '1' : '0'); // Всегда передаём 0 или 1 для подписки.
    categories.forEach((cat) => { // Перебираем категории для передачи числовых идентификаторов.
        const dish = selectedDishes[cat]; // Получаем объект выбранного блюда.
        if (dish) data.set(fieldNames[cat], String(dish.id)); // Добавляем только идентификатор выбранного блюда.
        else data.delete(fieldNames[cat]); // Не отправляем отсутствующие необязательные блюда.
    }); // Завершаем формирование полей блюд.
    if (!document.getElementById('delivery-by-time').checked) data.delete('delivery_time'); // Не отправляем точное время для доставки как можно скорее.
    return data; // Возвращаем готовое тело запроса.
} // Завершаем подготовку данных заказа.

form.addEventListener('submit', async (event) => { // ЛР8: Перехватываем отправку формы и выполняем асинхронный запрос.
    event.preventDefault(); // Отменяем стандартную отправку формы, чтобы страница не перезагружалась.
    if (sending || !catalogReady) return; // Не отправляем повторный запрос или заказ без загруженного каталога.
    const orderError = getOrderError(selectedDishes); // Проверяем точное соответствие одному из комбо ЛР6.
    if (orderError) { // Если заказ не соответствует допустимому комбо.
        showNotification(orderError); // Показываем уведомление из ЛР6.
        return; // Не выполняем HTTP-запрос и сохраняем выбор пользователя.
    } // Завершаем проверку комбо.
    const deliveryError = getDeliveryError(); // Проверяем правила выбранного времени доставки.
    if (deliveryError) { // Если время содержит ошибку.
        showNotification(deliveryError); // Объясняем пользователю ошибку.
        return; // Прекращаем отправку, не очищая заказ.
    } // Завершаем проверку времени.
    if (!form.reportValidity()) return; // Дополнительно проверяем обязательные HTML-поля формы.
    const data = buildOrderData(); // Формируем FormData до блокировки элементов формы.
    sending = true; // Отмечаем начало отправки запроса.
    updateControls(); // Временно блокируем повторную отправку и удаление блюд.
    submitButton.textContent = 'Отправляем...'; // Показываем состояние отправки.
    try { // Обрабатываем сетевые ошибки и ошибки ответа сервера.
        const response = await fetch(getOrderEndpoint(), { // ЛР8: Выполняем настоящий асинхронный HTTP-запрос.
            method: 'POST', // Метод POST передаёт новый заказ серверу.
            body: data // Отправляем multipart/form-data; заголовок с границей частей браузер устанавливает автоматически.
        }); // Завершаем настройку POST-запроса.
        const result = await response.json(); // Читаем JSON-ответ тестового сервера.
        if (!response.ok || result.error) throw new Error(result.error || `HTTP ${response.status}`); // Проверяем HTTP-статус и возможное сообщение об ошибке.
        clearOrder(); // ЛР8: Удаляем выбранные идентификаторы из localStorage только после успешного ответа.
        sending = false; // Разрешаем сброс формы после окончания запроса.
        form.reset(); // Очищаем введённые контактные данные.
        refreshOrderPage(); // Удаляем карточки и обнуляем итоговую стоимость.
        showNotification('Демонстрационный заказ успешно принят тестовым сервером.'); // Показываем честное сообщение об успешной отправке в режиме демонстрации.
    } catch (error) { // Выполняем этот блок при ошибке сети, сервера или формата ответа.
        console.error('Ошибка отправки заказа:', error); // Показываем техническую причину в консоли.
        showNotification(`Не удалось оформить заказ: ${error.message}. Выбранные блюда сохранены.`); // Уведомляем пользователя и не удаляем его данные.
    } finally { // Этот блок выполняется после любого результата запроса.
        sending = false; // Снимаем флаг выполнения запроса.
        submitButton.textContent = 'Отправить'; // Возвращаем обычную надпись на кнопке.
        updateControls(); // Снова разрешаем доступные действия.
    } // Завершаем обработку результата запроса.
}); // Завершаем обработчик отправки формы.

window.addEventListener('storage', (event) => { // ЛР8: Обновляем состав, если его изменили в другой вкладке сайта.
    if (!catalogReady || sending || (event.key !== ORDER_KEY && event.key !== null)) return; // Игнорируем посторонние изменения и изменения во время отправки.
    restoreOrder(); // Восстанавливаем новый список идентификаторов по данным каталога.
    refreshOrderPage(); // Обновляем карточки и стоимость.
}); // Завершаем синхронизацию вкладок.

async function initOrderPage() { // ЛР8: Выполняем действия при открытии страницы оформления заказа.
    updateControls(); // Блокируем кнопку отправки до окончания загрузки.
    updateDeliveryTime(); // Устанавливаем правильное начальное состояние поля времени.
    try { // Обрабатываем возможные ошибки получения каталога.
        await loadDishes(); // ЛР8: Получаем полную информацию обо всех блюдах с сервера.
        restoreOrder(); // ЛР8: Восстанавливаем выбранные блюда только по сохранённым числовым id.
        catalogReady = true; // Сообщаем программе, что каталог получен успешно.
        refreshOrderPage(); // Отображаем карточки, состав формы и общую стоимость.
        document.getElementById('menu-status').hidden = true; // Скрываем сообщение о завершении загрузки.
    } catch (error) { // Если каталог не удалось загрузить.
        showLoadError(error); // Сообщаем об ошибке, не изменяя сохранённый заказ.
    } // Завершаем обработку загрузки.
} // Завершаем инициализацию страницы заказа.

initOrderPage(); // Загружаем данные и восстанавливаем заказ при каждом открытии страницы.
