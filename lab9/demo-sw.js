'use strict'; // Включаем строгий режим JavaScript в Service Worker.

const ROOT = new URL('labs/api/orders', self.registration.scope).pathname; // Определяем путь демо API в текущей папке сайта.
const DB_NAME = `shawarma-lab9-${self.registration.scope}`; // Используем отдельную базу данных IndexedDB для этого проекта.
const STORE = 'orders'; // Название хранилища оформленных заказов.
const DISH_FIELDS = { main_course_id: 'main_course', salad_id: 'salad', soup_id: 'snack', drink_id: 'drink', dessert_id: 'dessert' }; // Соответствие полей API категориям; снеки заменяют супы только в демо.
const COMBOS = ['drink,main_course,salad,snack', 'drink,main_course,snack', 'drink,salad,snack', 'drink,main_course,salad', 'drink,main_course']; // Пять допустимых комбо ЛР6, отсортированные по названиям категорий.
const EDIT_FIELDS = ['full_name', 'email', 'phone', 'delivery_address', 'delivery_type', 'delivery_time', 'comment']; // Разрешаем редактировать только указанные в задании поля.

self.addEventListener('install', (event) => { // Вызывается при установке Service Worker.
    event.waitUntil(self.skipWaiting()); // Активируем новую версию обработчика сразу после установки.
}); // Завершаем обработчик установки.
self.addEventListener('activate', (event) => { // Вызывается при активации обработчика.
    event.waitUntil(self.clients.claim()); // Начинаем контролировать уже открытые страницы проекта.
}); // Завершаем обработчик активации.
self.addEventListener('message', (event) => { // Обрабатываем запрос страницы после обновления браузера.
    if (event.data?.type === 'CLAIM_CLIENTS') event.waitUntil(self.clients.claim()); // Повторно назначаем активный Service Worker открытым страницам проекта.
}); // Завершаем обработчик сообщения.

function json(data, status = 200) { // Создаём демонстрационный HTTP-ответ формата JSON.
    return new Response(JSON.stringify(data), { status, headers: { 'Content-Type': 'application/json; charset=utf-8', 'Cache-Control': 'no-store' } }); // Устанавливаем статус, формат и запрещаем кешировать историю заказов.
} // Завершаем создание ответа.

function openDatabase() { // Открываем постоянное браузерное хранилище IndexedDB.
    return new Promise((resolve, reject) => { // Преобразуем событийный интерфейс IndexedDB в Promise.
        const request = indexedDB.open(DB_NAME, 1); // Открываем базу данных первой версии.
        request.onupgradeneeded = () => { // При первом открытии создаём структуру хранилища.
            request.result.createObjectStore(STORE, { keyPath: 'id', autoIncrement: true }); // Каждому заказу автоматически присваивается уникальный ID.
        }; // Завершаем создание структуры.
        request.onsuccess = () => resolve(request.result); // Возвращаем открытую базу данных.
        request.onerror = () => reject(request.error); // Передаём ошибку открытия базы данных.
    }); // Завершаем создание обещания.
} // Завершаем открытие IndexedDB.

function resultOf(request) { // Получаем результат запроса IndexedDB через Promise.
    return new Promise((resolve, reject) => { // Ожидаем завершения операции.
        request.onsuccess = () => resolve(request.result); // Возвращаем результат чтения или записи.
        request.onerror = () => reject(request.error); // Передаём ошибки операции.
    }); // Завершаем создание обещания.
} // Завершаем получение результата.

function validateContact(data, checkCurrentTime = true) { // Проверяем обязательные поля и время доставки.
    for (const field of ['full_name', 'email', 'phone', 'delivery_address']) { // Перебираем обязательные контактные поля.
        if (typeof data[field] !== 'string' || !data[field].trim()) throw new Error('Заполните все обязательные контактные поля.'); // Не принимаем пустые значения.
    } // Завершаем проверку контактов.
    if (!/^\S+@\S+\.\S+$/.test(data.email)) throw new Error('Укажите корректный email.'); // Проверяем базовый формат адреса электронной почты.
    if (!['now', 'by_time'].includes(data.delivery_type)) throw new Error('Некорректный тип доставки.'); // Разрешаем только два предусмотренных заданием типа.
    if (data.delivery_type === 'now') data.delivery_time = null; // Для доставки как можно скорее удаляем ненужное точное время.
    else { // Для доставки к указанному времени проверяем время.
        const time = String(data.delivery_time || ''); // Получаем значение HH:MM в виде строки.
        if (!/^\d{2}:\d{2}$/.test(time)) throw new Error('Укажите время доставки.'); // Требуем время правильного формата.
        const [h, m] = time.split(':').map(Number); // Преобразуем часы и минуты в числа.
        const minutes = h * 60 + m; // Переводим время в минуты от начала суток.
        const now = new Date(); // Получаем текущее время браузера.
        if (h > 23 || m > 59 || minutes < 420 || minutes > 1380 || m % 5 !== 0) throw new Error('Доставка доступна с 07:00 до 23:00 с шагом 5 минут.'); // Проверяем диапазон и шаг.
        if (checkCurrentTime && minutes < now.getHours() * 60 + now.getMinutes()) throw new Error('Время доставки не должно быть раньше текущего.'); // Проверяем новое время, не мешая редактировать исторический заказ без изменения времени.
        data.delivery_time = time; // Сохраняем нормализованное значение времени.
    } // Завершаем проверку доставки.
} // Завершаем проверку контактов.

async function makeOrder(data) { // Проверяем новый демонстрационный заказ перед сохранением.
    validateContact(data); // Проверяем контакты и доставку.
    const catalogResponse = await fetch(new URL('api.json', self.registration.scope)); // Загружаем существующий каталог из ЛР7–8.
    if (!catalogResponse.ok) throw new Error('Не удалось получить каталог блюд.'); // Проверяем HTTP-ответ каталога.
    const catalog = await catalogResponse.json(); // Получаем массив объектов блюд.
    const order = Object.fromEntries(EDIT_FIELDS.map((field) => [field, data[field] ?? (field === 'comment' ? '' : null)])); // Копируем только разрешённые поля клиента.
    order.subscribe = Number(data.subscribe || 0); // Нормализуем значение подписки к целому числу.
    if (![0, 1].includes(order.subscribe)) throw new Error('Некорректное значение подписки.'); // Разрешаем значения 0 или 1.
    const chosen = []; // Собираем категории для проверки комбо.
    for (const [field, category] of Object.entries(DISH_FIELDS)) { // Перебираем поля идентификаторов блюд.
        if (data[field] == null || data[field] === '') continue; // Пропускаем отсутствующую необязательную категорию.
        const id = Number(data[field]); // Преобразуем идентификатор в число.
        const dish = catalog.find((item) => item.id === id && item.category === category); // Проверяем, существует ли блюдо нужной категории.
        if (!dish) throw new Error('Неизвестное блюдо или неверная категория.'); // Не сохраняем неизвестный идентификатор.
        order[field] = id; // Записываем целочисленный идентификатор в заказ.
        if (category !== 'dessert') chosen.push(category); // Десерт не влияет на допустимость комбо.
    } // Завершаем проверку идентификаторов.
    if (!COMBOS.includes(chosen.sort().join(','))) throw new Error('Состав заказа не соответствует комбо.'); // Проверяем один из пяти вариантов ЛР6.
    order.created_at = new Date().toISOString(); // Устанавливаем дату создания на стороне демонстрационного API.
    order.updated_at = order.created_at; // Устанавливаем первоначальную дату обновления.
    order.student_id = 1; // Используем один тестовый аккаунт внутри браузера.
    return order; // Возвращаем проверенный объект для записи.
} // Завершаем подготовку заказа.

async function handleOrders(request, url, id) { // Обрабатываем входящие GET, POST, PUT и DELETE запросы.
    if (url.searchParams.get('api_key') !== 'demo') return json({ error: 'Необходимо передать тестовый api_key=demo.' }, 401); // Проверяем тестовый ключ авторизации.
    const method = request.method; // Определяем выбранный HTTP-метод.
    if (!['GET', 'POST', 'PUT', 'DELETE'].includes(method)) return json({ error: 'Метод не поддерживается.' }, 405); // Отклоняем неизвестные методы.
    if ((method === 'POST' && id !== null) || (['PUT', 'DELETE'].includes(method) && id === null)) return json({ error: 'Неверный маршрут.' }, 405); // Проверяем, нужен ли идентификатор в пути.
    let data = null; // Создаём переменную для тела запроса.
    try { // Читаем тело, если оно предусмотрено выбранным методом.
        if (method === 'POST') data = await makeOrder(Object.fromEntries(await request.formData())); // POST принимает FormData из ЛР8 и проверяет новый заказ.
        if (method === 'PUT') { // Для изменения заказа принимаем JSON-объект.
            data = await request.json(); // Разбираем переданное тело запроса.
            if (!data || Array.isArray(data) || typeof data !== 'object' || Object.keys(data).some((key) => !EDIT_FIELDS.includes(key))) throw new Error('Переданы запрещённые поля.'); // Защищаем поля id, цены, состава и серверные даты от изменения.
        } // Завершаем подготовку PUT-запроса.
    } catch (error) { // Если тело запроса не прошло проверку.
        return json({ error: error.message }, 400); // Возвращаем понятную ошибку данных.
    } // Завершаем обработку тела запроса.
    const db = await openDatabase(); // Открываем постоянное хранилище текущего браузера.
    const transaction = db.transaction(STORE, method === 'GET' ? 'readonly' : 'readwrite'); // Для чтения используем readonly, для создания, изменения и удаления — readwrite.
    const store = transaction.objectStore(STORE); // Получаем объект хранилища заказов.
    const done = new Promise((resolve, reject) => { // Отдельно ждём окончания всей транзакции.
        transaction.oncomplete = resolve; // Запись считается успешной только после завершения транзакции.
        transaction.onabort = () => reject(transaction.error || new Error('Операция отменена.')); // Обрабатываем отмену записи.
        transaction.onerror = () => reject(transaction.error || new Error('Ошибка хранения заказа.')); // Обрабатываем ошибки IndexedDB.
    }); // Завершаем настройку ожидания транзакции.
    done.catch(() => {}); // Предотвращаем необработанное отклонение, пока ожидается отдельная операция.
    try { // Выполняем выбранное действие в базе данных.
        let result; // Здесь будет результат операции.
        let status = 200; // По умолчанию возвращаем HTTP 200 OK.
        if (method === 'GET' && id === null) result = await resultOf(store.getAll()); // GET списка возвращает все заказы текущего браузера.
        else if (method === 'POST') { // Создаём новый заказ.
            if (await resultOf(store.count()) >= 10) { // Проверяем ограничение задания на десять заказов.
                await done; // Завершаем транзакцию без записи.
                return json({ error: 'Достигнут лимит 10 заказов.' }, 400); // Уведомляем о превышении лимита.
            } // Завершаем проверку количества заказов.
            const newId = await resultOf(store.add(data)); // Сохраняем заказ с автоматически присвоенным ID.
            result = { ...data, id: newId }; // Возвращаем оформленный заказ с идентификатором.
            status = 201; // Для создания заказа возвращаем HTTP 201 Created.
        } else { // Для остальных действий находим конкретный заказ по ID.
            const order = await resultOf(store.get(id)); // Получаем объект заказа из IndexedDB.
            if (!order) { // Если указанный заказ отсутствует.
                await done; // Завершаем текущую транзакцию.
                return json({ error: 'Заказ не найден.' }, 404); // Возвращаем HTTP 404.
            } // Завершаем проверку существования заказа.
            if (method === 'GET') result = order; // Возвращаем подробности существующего заказа.
            if (method === 'PUT') { // Изменяем только разрешённые поля.
                result = { ...order, ...data }; // Объединяем прежние данные и изменения.
                validateContact(result, result.delivery_type !== order.delivery_type || result.delivery_time !== order.delivery_time); // Проверяем обновлённые контакты и новое время.
                result.updated_at = new Date().toISOString(); // Обновляем дату изменения заказа.
                await resultOf(store.put(result)); // Сохраняем изменённый объект под прежним ID.
            } // Завершаем редактирование.
            if (method === 'DELETE') { // Удаляем существующий заказ.
                await resultOf(store.delete(id)); // Удаляем запись по ID.
                result = order; // Возвращаем удалённый заказ.
            } // Завершаем удаление.
        } // Завершаем выбор действия.
        await done; // Ждём окончательного сохранения изменений в IndexedDB.
        return json(result, status); // Возвращаем JSON с соответствующим статусом.
    } catch (error) { // Обрабатываем ошибки проверки или хранения.
        try { transaction.abort(); } catch {} // Отменяем незавершённую транзакцию, если она ещё активна.
        await done.catch(() => {}); // Ждём окончания отмены без дополнительной ошибки.
        return json({ error: error.message }, 400); // Сообщаем причину неуспешного запроса.
    } finally { // Выполняется после любого результата.
        db.close(); // Закрываем соединение с IndexedDB.
    } // Завершаем обработку операции.
} // Завершаем демонстрационный обработчик API.

self.addEventListener('fetch', (event) => { // Перехватываем только запросы к собственному демонстрационному API.
    const url = new URL(event.request.url); // Получаем адрес сетевого запроса.
    if (url.origin !== self.location.origin) return; // Не вмешиваемся в запросы к другим сайтам.
    if (url.pathname !== ROOT && !url.pathname.startsWith(ROOT + '/')) return; // Оставляем обычную загрузку HTML, CSS, JS, JSON и фотографий без изменений.
    const suffix = url.pathname === ROOT ? '' : url.pathname.slice(ROOT.length + 1); // Получаем идентификатор из пути запроса.
    if (suffix && !/^\d+$/.test(suffix)) { // Если идентификатор не является целым числом.
        event.respondWith(json({ error: 'Некорректный идентификатор.' }, 400)); // Возвращаем ошибку маршрута.
        return; // Не выполняем запрос к IndexedDB.
    } // Завершаем проверку маршрута.
    event.respondWith(handleOrders(event.request, url, suffix ? Number(suffix) : null).catch((error) => json({ error: error.message }, 500))); // Возвращаем синтетический HTTP-ответ или сообщение об ошибке демо API.
}); // Завершаем перехват запросов к API.
