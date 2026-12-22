'use strict'; // Включаем строгий режим JavaScript.

let orders = []; // ЛР9: Храним полученные с API объекты оформленных заказов в памяти страницы.
let currentOrder = null; // ЛР9: Храним заказ, открытый в модальном окне.
let busy = false; // Предотвращаем повторные запросы при открытии, редактировании и удалении.
const list = document.getElementById('orders-list'); // Получаем тело таблицы истории заказов.
const tableWrap = document.getElementById('orders-table-wrap'); // Получаем контейнер таблицы.
const empty = document.getElementById('orders-empty'); // Получаем сообщение об отсутствии заказов.
const dialog = document.getElementById('history-dialog'); // Получаем общее модальное окно ЛР9.
const detailsPane = document.getElementById('details-pane'); // Получаем раздел просмотра подробностей.
const editForm = document.getElementById('edit-form'); // Получаем форму редактирования.
const deletePane = document.getElementById('delete-pane'); // Получаем раздел подтверждения удаления.
const deliveryType = document.getElementById('edit-delivery-type'); // Получаем поле типа доставки.
const deliveryTime = document.getElementById('edit-time'); // Получаем поле времени доставки.
const dishFields = ['soup_id', 'main_course_id', 'salad_id', 'drink_id', 'dessert_id']; // Порядок полей блюд при формировании состава заказа.
const editFields = ['full_name', 'email', 'phone', 'delivery_address', 'delivery_type', 'delivery_time', 'comment']; // Только эти семь полей доступны для редактирования по заданию.

function formatDate(value) { // ЛР9: Преобразуем дату API в удобный формат на русском языке.
    const date = new Date(value); // Создаём объект даты из ISO-строки сервера.
    if (!value || Number.isNaN(date.getTime())) return 'Не указано'; // Обрабатываем пустое или неверное значение.
    return date.toLocaleString('ru-RU', { year: 'numeric', month: '2-digit', day: '2-digit', hour: '2-digit', minute: '2-digit' }); // Выводим дату и время оформления.
} // Завершаем форматирование даты.

function formatDelivery(order) { // ЛР9: Определяем текст времени доставки для таблицы и модального окна.
    return order.delivery_type === 'by_time' ? (order.delivery_time ? String(order.delivery_time).slice(0, 5) : 'Не указано') : 'Как можно скорее (с 7:00 до 23:00)'; // Для доставки ко времени показываем HH:MM, иначе предусмотренную заданием подпись.
} // Завершаем форматирование доставки.

function getOrderDishes(order) { // ЛР9: Находим полные объекты блюд по идентификаторам в полученном заказе.
    return dishFields.filter((field) => order[field] !== null && order[field] !== undefined).map((field) => { // Перебираем только существующие идентификаторы.
        const id = Number(order[field]); // Преобразуем значение в число.
        return dishes.find((dish) => dish.id === id) || { name: `Блюдо №${id} (нет в каталоге)`, price: null }; // Находим название и цену по ID; если блюдо отсутствует, сообщаем об этом.
    }); // Возвращаем список объектов блюд.
} // Завершаем получение состава заказа.

function getOrderComposition(order) { // ЛР9: Формируем список названий выбранных блюд.
    return getOrderDishes(order).map((dish) => dish.name).join(', ') || 'Нет данных'; // Получаем названия методом map и объединяем через запятую методом join.
} // Завершаем формирование состава.

function getOrderPrice(order) { // ЛР9: Вычисляем общую стоимость заказа по актуальному каталогу.
    const items = getOrderDishes(order); // Получаем объекты выбранных блюд.
    if (items.some((dish) => dish.price === null)) return 'Нет данных'; // Не показываем заведомо неполную сумму при отсутствии блюда в каталоге.
    return `${items.reduce((sum, dish) => sum + Number(dish.price), 0)} ₽`; // Складываем цены всех блюд и добавляем символ рубля.
} // Завершаем вычисление стоимости.

function appendCell(row, value) { // Создаём обычную ячейку таблицы с текстом.
    const cell = document.createElement('td'); // Создаём HTML-элемент td.
    cell.textContent = String(value); // Вставляем текст без интерпретации HTML, чтобы пользовательские данные были безопасными.
    row.append(cell); // Добавляем ячейку к текущей строке.
} // Завершаем создание ячейки.

function makeActionButton(order, action, label) { // Создаём кнопку конкретного действия для заказа.
    const button = document.createElement('button'); // Создаём HTML-элемент кнопки.
    button.type = 'button'; // Не позволяем кнопке случайно отправить форму.
    button.className = 'history-button table-action'; // Назначаем общие стили кнопок истории.
    button.dataset.id = String(order.id); // Записываем числовой идентификатор заказа в data-id.
    button.dataset.action = action; // Записываем тип действия: details, edit или delete.
    button.textContent = label; // Выводим название действия.
    return button; // Возвращаем созданную кнопку.
} // Завершаем создание кнопки.

function renderOrders() { // ЛР9: Сортируем и динамически отображаем историю заказов.
    const sorted = [...orders].sort((a, b) => new Date(b.created_at) - new Date(a.created_at) || b.id - a.id); // Новые заказы отображаем первыми; при одинаковом времени выбираем больший ID.
    list.replaceChildren(); // Очищаем прежние строки, чтобы избежать дубликатов при обновлении.
    sorted.forEach((order, index) => { // Перебираем заказы в отсортированном порядке.
        const row = document.createElement('tr'); // Создаём новую строку таблицы.
        appendCell(row, index + 1); // Показываем порядковый номер в текущем списке, а не ID из базы.
        appendCell(row, formatDate(order.created_at)); // Показываем дату оформления.
        appendCell(row, getOrderComposition(order)); // Показываем названия блюд через запятую.
        appendCell(row, getOrderPrice(order)); // Показываем общую стоимость выбранных блюд.
        appendCell(row, formatDelivery(order)); // Показываем время доставки или текст «Как можно скорее».
        const actions = document.createElement('td'); // Создаём ячейку действий.
        actions.className = 'order-actions'; // Применяем стили размещения кнопок.
        actions.append(makeActionButton(order, 'details', 'Подробнее'), makeActionButton(order, 'edit', 'Редактирование'), makeActionButton(order, 'delete', 'Удаление')); // ЛР9: Добавляем три кнопки действий.
        row.append(actions); // Добавляем ячейку действий к строке.
        list.append(row); // Вставляем готовую строку в таблицу.
    }); // Завершаем отображение всех заказов.
    tableWrap.hidden = sorted.length === 0; // Скрываем пустую таблицу.
    empty.hidden = sorted.length > 0; // Показываем сообщение только при отсутствии заказов.
} // Завершаем отображение истории.

function addDetail(label, value) { // Добавляем одну пару «название — значение» в модальное окно просмотра.
    const term = document.createElement('dt'); // Создаём название поля списка определений.
    term.textContent = label; // Вставляем подпись поля.
    const description = document.createElement('dd'); // Создаём элемент значения поля.
    description.textContent = value === null || value === undefined || value === '' ? 'Не указано' : String(value); // Вставляем безопасный текст или подпись для пустого поля.
    document.getElementById('order-details').append(term, description); // Добавляем название и его значение в окно.
} // Завершаем добавление подробности.

function renderDetails(order) { // ЛР9: Формируем полную информацию о конкретном заказе.
    document.getElementById('order-details').replaceChildren(); // Очищаем данные предыдущего просмотренного заказа.
    addDetail('Номер заказа', order.id); // Показываем настоящий идентификатор заказа в API.
    addDetail('Дата оформления', formatDate(order.created_at)); // Показываем дату создания.
    addDetail('Последнее изменение', formatDate(order.updated_at)); // Показываем дату обновления.
    addDetail('Имя', order.full_name); // Показываем имя заказчика.
    addDetail('Email', order.email); // Показываем электронную почту.
    addDetail('Телефон', order.phone); // Показываем телефон.
    addDetail('Адрес доставки', order.delivery_address); // Показываем адрес.
    addDetail('Время доставки', formatDelivery(order)); // Показываем выбранный вариант доставки.
    addDetail('Состав заказа', getOrderComposition(order)); // Показываем названия всех блюд.
    addDetail('Стоимость', getOrderPrice(order)); // Показываем рассчитанную стоимость.
    addDetail('Комментарий', order.comment); // Показываем комментарий.
    addDetail('Подписка на рассылку', Number(order.subscribe) ? 'Да' : 'Нет'); // Показываем значение подписки в понятном виде.
} // Завершаем отображение подробностей.

function updateEditTime() { // Управляем полем времени в форме редактирования.
    const byTime = deliveryType.value === 'by_time'; // Проверяем выбранный тип доставки.
    document.getElementById('edit-time-group').hidden = !byTime; // Показываем время только для доставки по расписанию.
    deliveryTime.disabled = !byTime; // Отключаем поле, если точное время не требуется.
    deliveryTime.required = byTime; // Устанавливаем обязательность при доставке ко времени.
} // Завершаем управление полем времени.

function fillEditForm(order) { // ЛР9: Заполняем форму текущими данными редактируемого заказа.
    editFields.forEach((field) => { // Перебираем только разрешённые поля.
        const input = editForm.elements.namedItem(field); // Находим элемент формы по атрибуту name.
        input.value = field === 'delivery_time' ? String(order[field] || '').slice(0, 5) : (order[field] ?? ''); // Устанавливаем существующее значение.
    }); // Завершаем заполнение формы.
    updateEditTime(); // Настраиваем поле времени после установки типа доставки.
} // Завершаем заполнение формы.

function setBusy(value) { // Управляем кнопками во время сетевой операции.
    busy = value; // Запоминаем состояние запроса.
    dialog.querySelectorAll('button').forEach((button) => { // Перебираем кнопки модального окна.
        button.disabled = value; // Предотвращаем повторные действия и случайное закрытие во время запроса.
    }); // Завершаем изменение доступности кнопок.
} // Завершаем управление состоянием.

function openDialog(action, order) { // ЛР9: Открываем нужный режим общего модального окна.
    currentOrder = order; // Сохраняем заказ для последующего редактирования или удаления.
    detailsPane.hidden = action !== 'details'; // Показываем подробности только при действии просмотра.
    editForm.hidden = action !== 'edit'; // Показываем форму только при редактировании.
    deletePane.hidden = action !== 'delete'; // Показываем подтверждение только при удалении.
    const title = document.getElementById('history-dialog-title'); // Получаем заголовок модального окна.
    if (action === 'details') { // Пользователь выбрал просмотр.
        title.textContent = 'Просмотр заказа'; // Устанавливаем заголовок режима.
        renderDetails(order); // Заполняем окно подробной информацией.
    } else if (action === 'edit') { // Пользователь выбрал редактирование.
        title.textContent = 'Редактирование заказа'; // Устанавливаем заголовок режима.
        fillEditForm(order); // Заполняем поля значениями текущего заказа.
    } else { // Пользователь выбрал удаление.
        title.textContent = 'Удаление заказа'; // Устанавливаем заголовок подтверждения.
        document.getElementById('delete-message').textContent = `Вы уверены, что хотите удалить заказ №${order.id}?`; // Выводим вопрос с идентификатором заказа.
    } // Завершаем выбор режима.
    dialog.showModal(); // ЛР9: Показываем нативное модальное окно поверх страницы.
} // Завершаем открытие окна.

list.addEventListener('click', async (event) => { // ЛР9: Один обработчик управляет всеми динамическими кнопками таблицы.
    const button = event.target.closest('button[data-action]'); // Определяем, был ли клик по кнопке действия.
    if (!button || busy || dialog.open) return; // Игнорируем клики вне кнопок и повторные действия.
    busy = true; // Блокируем повторное открытие во время загрузки конкретного заказа.
    button.disabled = true; // Временно отключаем выбранную кнопку.
    try { // Обрабатываем ошибку запроса подробностей.
        const order = await requestOrder('GET', Number(button.dataset.id)); // ЛР9: Выполняем GET /labs/api/orders/{id} для актуальных данных.
        openDialog(button.dataset.action, order); // Открываем соответствующее модальное окно.
    } catch (error) { // Если запрос завершился ошибкой.
        showNotification(`Не удалось получить заказ: ${error.message}`); // Показываем сообщение об ошибке.
    } finally { // Выполняем после любого результата.
        button.disabled = false; // Возвращаем кнопке доступность.
        busy = false; // Разрешаем дальнейшие действия.
    } // Завершаем обработку запроса.
}); // Завершаем обработчик кнопок таблицы.

dialog.querySelectorAll('[data-close], #history-close').forEach((button) => { // Получаем все кнопки закрытия: крестик, Ок и Отмена.
    button.addEventListener('click', () => { // Обрабатываем нажатие каждой кнопки.
        if (!busy) dialog.close(); // Закрываем окно без изменения данных, если нет активного запроса.
    }); // Завершаем обработчик кнопки закрытия.
}); // Завершаем подключение всех кнопок.
dialog.addEventListener('cancel', (event) => { // Обрабатываем закрытие модального окна клавишей Escape.
    if (busy) event.preventDefault(); // Не закрываем окно, пока операция ещё выполняется.
}); // Завершаем обработчик Escape.
dialog.addEventListener('close', () => { currentOrder = null; }); // После закрытия очищаем ссылку на выбранный заказ.
deliveryType.addEventListener('change', updateEditTime); // Меняем обязательность времени при изменении типа доставки.

editForm.addEventListener('submit', async (event) => { // ЛР9: Обрабатываем нажатие «Сохранить» в форме редактирования.
    event.preventDefault(); // Отменяем обычную отправку HTML-формы.
    if (!currentOrder || busy || !editForm.reportValidity()) return; // Проверяем наличие заказа, отсутствие активного запроса и заполнение полей.
    const data = Object.fromEntries(new FormData(editForm)); // Собираем введённые значения редактируемых полей.
    if (data.delivery_type === 'now') data.delivery_time = null; // Удаляем точное время, если выбран заказ как можно скорее.
    const changed = {}; // Формируем объект только с изменившимися полями.
    editFields.forEach((field) => { // Перебираем разрешённые поля.
        const previous = field === 'delivery_time' ? (currentOrder[field] ? String(currentOrder[field]).slice(0, 5) : null) : (currentOrder[field] ?? ''); // Получаем прежнее значение в том же формате.
        if (data[field] !== previous) changed[field] = data[field]; // Добавляем поле только при изменении значения.
    }); // Завершаем формирование изменений.
    if (Object.keys(changed).length === 0) { // Если пользователь не изменил ни одного поля.
        dialog.close(); // Закрываем форму без лишнего запроса.
        showNotification('Изменений нет.'); // Сообщаем о неизменившемся заказе.
        return; // Завершаем обработчик.
    } // Завершаем проверку наличия изменений.
    const id = currentOrder.id; // Запоминаем ID редактируемого заказа до начала асинхронного запроса.
    setBusy(true); // Блокируем кнопки до получения результата.
    try { // Выполняем запрос изменения заказа.
        const updated = await requestOrder('PUT', id, changed); // ЛР9: Отправляем изменённые поля в JSON на /labs/api/orders/{id}.
        orders = orders.map((order) => order.id === id ? updated : order); // Заменяем старый объект в списке актуальным ответом API.
        renderOrders(); // ЛР9: Обновляем таблицу без перезагрузки страницы.
        dialog.close(); // Закрываем модальное окно после успеха.
        showNotification('Заказ успешно изменён.'); // Показываем предусмотренное заданием уведомление.
    } catch (error) { // Если сервер не принял изменение.
        showNotification(`Не удалось изменить заказ: ${error.message}`); // Показываем ошибку; форма и старый заказ остаются.
    } finally { // Выполняем в любом случае.
        setBusy(false); // Возвращаем возможность действий.
    } // Завершаем обработку результата.
}); // Завершаем обработчик редактирования.

document.getElementById('confirm-delete').addEventListener('click', async () => { // ЛР9: Отправляем DELETE только после явного подтверждения «Да».
    if (!currentOrder || busy) return; // Проверяем наличие заказа и отсутствие активного запроса.
    const id = currentOrder.id; // Запоминаем числовой идентификатор удаляемого заказа.
    setBusy(true); // Временно блокируем кнопки модального окна.
    try { // Выполняем запрос удаления.
        await requestOrder('DELETE', id); // ЛР9: Отправляем DELETE /labs/api/orders/{id}.
        orders = orders.filter((order) => order.id !== id); // Исключаем удалённый заказ из массива только при успешном ответе.
        renderOrders(); // ЛР9: Перерисовываем таблицу и пересчитываем порядковые номера.
        dialog.close(); // Закрываем окно подтверждения.
        showNotification('Заказ успешно удалён.'); // Сообщаем об успешном удалении.
    } catch (error) { // Если запрос удаления завершился ошибкой.
        showNotification(`Не удалось удалить заказ: ${error.message}`); // Уведомляем пользователя; заказ остаётся в списке.
    } finally { // Выполняем после любого ответа.
        setBusy(false); // Разрешаем дальнейшие действия.
    } // Завершаем обработку результата удаления.
}); // Завершаем обработчик подтверждения удаления.

async function initOrdersPage() { // ЛР9: Загружаем историю при открытии или обновлении страницы.
    try { // Обрабатываем возможные ошибки получения данных.
        const [, loadedOrders] = await Promise.all([loadDishes(), requestOrder('GET')]); // Параллельно получаем каталог блюд и список заказов с API.
        if (!Array.isArray(loadedOrders)) throw new Error('Ожидался массив заказов.'); // Проверяем формат ответа API.
        orders = loadedOrders; // Сохраняем полученные заказы в массив страницы.
        renderOrders(); // Сортируем и отображаем историю заказов.
        document.getElementById('menu-status').hidden = true; // Скрываем сообщение о загрузке.
    } catch (error) { // Если запрос каталога или заказов не удался.
        document.getElementById('menu-status').textContent = `Не удалось загрузить заказы: ${error.message}`; // Показываем сообщение на странице.
        console.error('Ошибка загрузки заказов:', error); // Выводим причину для разработчика.
    } // Завершаем обработку ошибки загрузки.
} // Завершаем инициализацию страницы.

initOrdersPage(); // Запускаем загрузку каталога и истории сразу после открытия страницы.
