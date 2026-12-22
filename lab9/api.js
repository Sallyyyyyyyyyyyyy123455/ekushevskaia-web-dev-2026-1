'use strict'; // Включаем строгий режим JavaScript.

const DEMO_API_KEY = 'demo'; // ЛР9: Тестовый ключ демонстрационного API, не персональный ключ Политеха.
let apiReady = null; // Запоминаем результат подготовки демонстрационного API для повторных запросов.

function isLocalServer() { // Определяем, запущен ли локальный Python-сервер из папки проекта.
    return ['127.0.0.1', 'localhost'].includes(location.hostname) && location.port === '8000'; // На порту 8000 используем настоящий локальный HTTP-сервер.
} // Завершаем проверку режима запуска.

function prepareOrderApi() { // ЛР9: Подготавливаем API, чтобы один фронтенд работал локально и на Netlify.
    if (isLocalServer()) return Promise.resolve(); // Python-сервер уже умеет обрабатывать запросы самостоятельно.
    if (!apiReady) { // Выполняем подготовку браузерного API один раз для открытой страницы.
        apiReady = (async () => { // Запускаем асинхронную регистрацию Service Worker.
            if (!('serviceWorker' in navigator)) throw new Error('Для демонстрации откройте сайт через HTTPS или localhost.'); // Service Worker работает только в безопасном контексте.
            const scriptUrl = new URL('./demo-sw.js', location.href).href; // Получаем абсолютный адрес обработчика демонстрационных запросов.
            const registration = await navigator.serviceWorker.register('./demo-sw.js'); // Регистрируем обработчик в пределах папки проекта.
            await navigator.serviceWorker.ready; // Ожидаем его активации.
            if (navigator.serviceWorker.controller?.scriptURL === scriptUrl) return; // Если обработчик уже контролирует страницу, можно отправлять запросы.
            await new Promise((resolve, reject) => { // При первом открытии ждём, пока Service Worker начнёт контролировать страницу.
                const finish = (error) => { // Завершаем ожидание и освобождаем обработчик события.
                    clearTimeout(timer); // Удаляем таймер ожидания.
                    navigator.serviceWorker.removeEventListener('controllerchange', check); // Удаляем временный обработчик смены контроллера.
                    if (error) reject(error); // Передаём ошибку при невозможности активировать API.
                    else resolve(); // Успешно завершаем подготовку API.
                }; // Завершаем функцию очистки ожидания.
                const check = () => { // Проверяем, начал ли наш обработчик контролировать страницу.
                    if (navigator.serviceWorker.controller?.scriptURL === scriptUrl) finish(); // Разрешаем запросы только после активации нашего обработчика.
                }; // Завершаем проверку контроллера.
                const timer = setTimeout(() => finish(new Error('Не удалось запустить демо API. Обновите страницу.')), 10000); // Не оставляем пользователя в бесконечном ожидании.
                navigator.serviceWorker.addEventListener('controllerchange', check); // Следим за сменой контроллера.
                registration.active?.postMessage({ type: 'CLAIM_CLIENTS' }); // Просим активный обработчик вновь взять страницу под контроль после принудительного обновления.
                check(); // Повторно проверяем состояние на случай быстрой активации.
            }); // Завершаем ожидание активации.
        })().catch((error) => { // Обрабатываем ошибку подготовки, чтобы следующая попытка могла повторить регистрацию.
            apiReady = null; // Сбрасываем сохранённое обещание.
            throw error; // Передаём ошибку вызывающей функции.
        }); // Завершаем создание обещания подготовки.
    } // Завершаем проверку готовности API.
    return apiReady; // Возвращаем одно обещание для всех одновременных запросов.
} // Завершаем подготовку API.

function getOrderEndpoint(id = null) { // ЛР9: Формируем адрес списка или отдельного заказа.
    const path = id === null ? './labs/api/orders' : `./labs/api/orders/${id}`; // Добавляем числовой id в путь для GET, PUT и DELETE отдельного заказа.
    return `${path}?api_key=${encodeURIComponent(DEMO_API_KEY)}`; // Передаём тестовый ключ в строке запроса, как требует условие.
} // Завершаем формирование URL.

async function requestOrder(method, id = null, data = null) { // ЛР8–9: Общая асинхронная функция для GET, POST, PUT и DELETE.
    await prepareOrderApi(); // Сначала ждём готовности локального или браузерного демо API.
    const options = { method }; // Указываем HTTP-метод запроса.
    if (data instanceof FormData) { // При создании заказа из ЛР8 данные уже собраны из формы.
        options.body = data; // Браузер самостоятельно кодирует multipart/form-data.
    } else if (data !== null) { // При редактировании передаём обычный объект с изменяемыми полями.
        options.headers = { 'Content-Type': 'application/json' }; // Сообщаем серверу, что тело запроса содержит JSON.
        options.body = JSON.stringify(data); // Преобразуем объект в строку JSON.
    } // GET и DELETE не содержат тела запроса.
    const response = await fetch(getOrderEndpoint(id), options); // ЛР9: Выполняем запрос к выбранному маршруту.
    const result = await response.json(); // Преобразуем ответ API из JSON в данные JavaScript.
    if (!response.ok || result.error) throw new Error(result.error || `HTTP ${response.status}`); // Обрабатываем HTTP-ошибки и сообщения API.
    return result; // Возвращаем массив заказов или объект конкретного заказа.
} // Завершаем общую функцию HTTP-запросов.
