# ЛР8: Локальный демонстрационный сервер работает без внешнего API и интернета.
from http.server import SimpleHTTPRequestHandler, ThreadingHTTPServer  # Сервер и стандартная раздача HTML, CSS, JS, JSON и фотографий.
from pathlib import Path  # Определяем папку проекта независимо от места запуска терминала.
from functools import partial  # Передаём путь проекта обработчику запросов.
from urllib.parse import urlsplit, parse_qs  # Разбираем адрес и параметр api_key.
from email.parser import BytesParser  # Разбираем multipart/form-data из HTTP-запроса.
from email import policy  # Используем современную политику разбора частей формы.
from datetime import datetime  # Получаем время оформления заказа и проверяем время доставки.
from threading import Lock  # Защищаем демонстрационный список заказов от параллельного изменения.
import json  # Преобразуем Python-данные в JSON и обратно.

ROOT = Path(__file__).resolve().parent  # Получаем абсолютный путь к папке lab8.
CATALOG = json.loads((ROOT / 'api.json').read_text(encoding='utf-8'))  # Читаем актуальный демонстрационный каталог.
BY_ID = {item['id']: item for item in CATALOG}  # Создаём словарь поиска блюд по числовому идентификатору.
ORDERS = []  # Храним только демонстрационные заказы в памяти до выключения сервера.
ORDERS_LOCK = Lock()  # Создаём блокировку для безопасного изменения демонстрационного списка.
FIELDS = {'main_course_id': 'main_course', 'salad_id': 'salad', 'soup_id': 'snack', 'drink_id': 'drink', 'dessert_id': 'dessert'}  # Сопоставляем поля API с категориями нашего каталога; снеки заменяют супы только в демо.
COMBOS = [  # Копируем пять разрешённых комбинаций из validation.js для серверной проверки.
    {'snack', 'main_course', 'salad', 'drink'},  # Комбо 1.
    {'snack', 'main_course', 'drink'},  # Комбо 2.
    {'snack', 'salad', 'drink'},  # Комбо 3.
    {'main_course', 'salad', 'drink'},  # Комбо 4.
    {'main_course', 'drink'}  # Комбо 5.
]  # Завершаем список допустимых комбо.


class DemoAPI(SimpleHTTPRequestHandler):  # Создаём класс, обрабатывающий файлы проекта и тестовые POST-запросы.
    def send_json(self, payload, status):  # Отправляем объект в формате JSON с заданным HTTP-статусом.
        body = json.dumps(payload, ensure_ascii=False).encode('utf-8')  # Сериализуем ответ и сохраняем русский текст.
        self.send_response(status)  # Устанавливаем HTTP-статус ответа.
        self.send_header('Content-Type', 'application/json; charset=utf-8')  # Сообщаем браузеру формат и кодировку.
        self.send_header('Content-Length', str(len(body)))  # Указываем размер ответа в байтах.
        self.end_headers()  # Завершаем заголовки ответа.
        self.wfile.write(body)  # Отправляем браузеру тело JSON-ответа.

    def do_POST(self):  # Обрабатываем создание демонстрационного заказа методом POST.
        url = urlsplit(self.path)  # Разбираем путь и строку запроса.
        if url.path != '/labs/api/orders':  # Проверяем, совпадает ли маршрут с адресом API заказов.
            self.send_json({'error': 'Маршрут не найден'}, 404)  # Возвращаем ошибку для неизвестного маршрута.
            return  # Не выполняем дальнейшую обработку.
        if parse_qs(url.query).get('api_key') != ['demo']:  # В демо используем только тестовый ключ, не настоящий персональный ключ.
            self.send_json({'error': 'Передайте тестовый api_key=demo'}, 401)  # Имитируем ошибку авторизации.
            return  # Завершаем обработку неавторизованного запроса.
        try:  # Обрабатываем ошибки проверки и преобразования полученных данных.
            length = int(self.headers.get('Content-Length', '0'))  # Определяем длину тела POST-запроса.
            if not 0 < length <= 65536:  # Ограничиваем допустимый размер тестовой формы.
                raise ValueError('Неверный размер запроса')  # Передаём понятную ошибку пользователю.
            content_type = self.headers.get('Content-Type', '')  # Получаем формат переданных данных.
            if not content_type.startswith('multipart/form-data'):  # Проверяем соответствие формату FormData из задания.
                raise ValueError('Ожидался формат multipart/form-data')  # Не принимаем неправильный формат тела запроса.
            body = self.rfile.read(length)  # Считываем тело запроса.
            message = BytesParser(policy=policy.default).parsebytes(('Content-Type: ' + content_type + '\r\n\r\n').encode() + body)  # Разбираем части multipart-формы.
            data = {}  # Создаём словарь полей полученного заказа.
            for part in message.iter_parts():  # Перебираем отдельные части формы.
                name = part.get_param('name', header='content-disposition')  # Получаем имя очередного поля.
                if name:  # Проверяем, содержит ли часть имя поля.
                    data[name] = part.get_payload(decode=True).decode('utf-8')  # Декодируем и сохраняем значение поля.
            required = ['full_name', 'email', 'phone', 'delivery_address', 'delivery_type', 'drink_id']  # Поля, обязательные по заданию ЛР8.
            if any(not data.get(field, '').strip() for field in required):  # Проверяем заполнение каждого обязательного поля.
                raise ValueError('Заполните все обязательные поля заказа')  # Возвращаем ошибку вместо создания пустого заказа.
            if data['delivery_type'] not in ('now', 'by_time'):  # Проверяем допустимые виды доставки.
                raise ValueError('Некорректный тип доставки')  # Запрещаем неизвестные значения.
            if data['delivery_type'] == 'by_time':  # Проверяем время, только если пользователь выбрал доставку по расписанию.
                delivery = datetime.strptime(data.get('delivery_time', ''), '%H:%M').time()  # Преобразуем HH:MM в объект времени.
                minutes = delivery.hour * 60 + delivery.minute  # Получаем количество минут от начала суток.
                now = datetime.now()  # Получаем текущее время сервера.
                if minutes < max(420, now.hour * 60 + now.minute) or minutes > 1380 or delivery.minute % 5:  # Проверяем текущий момент, диапазон и шаг.
                    raise ValueError('Недопустимое время доставки')  # Не создаём заказ с некорректным временем.
            chosen = set()  # Собираем категории выбранных блюд.
            for field, category in FIELDS.items():  # Перебираем поля идентификаторов блюда.
                if field not in data:  # Необязательная категория может отсутствовать.
                    continue  # Переходим к следующему полю.
                dish_id = int(data[field])  # Преобразуем полученную строку в целое число.
                if dish_id not in BY_ID or BY_ID[dish_id]['category'] != category:  # Проверяем существование блюда и его категорию.
                    raise ValueError('Неизвестное блюдо или неверная категория')  # Не принимаем некорректный идентификатор.
                data[field] = dish_id  # Сохраняем идентификатор как целое число, как требуется API.
                chosen.add(category)  # Добавляем категорию блюда в множество.
            if chosen - {'dessert'} not in COMBOS:  # Проверяем набор категорий без учёта необязательного десерта.
                raise ValueError('Состав заказа не соответствует доступному комбо')  # Возвращаем ошибку проверки комбо.
            data['subscribe'] = int(data.get('subscribe', '0'))  # Приводим признак подписки к числу.
            if data['subscribe'] not in (0, 1):  # Проверяем допустимые значения подписки.
                raise ValueError('Подписка должна быть равна 0 или 1')  # Не принимаем неизвестные значения.
            with ORDERS_LOCK:  # Выполняем добавление в список под блокировкой.
                if len(ORDERS) >= 10:  # Имитируем ограничение задания: не более десяти заказов за сессию демо.
                    raise ValueError('Достигнут лимит 10 демонстрационных заказов; перезапустите сервер')  # Сохраняем текущий выбор на клиенте при ошибке.
                data['id'] = len(ORDERS) + 1  # Назначаем новый демонстрационный идентификатор заказа.
                data['created_at'] = datetime.now().isoformat(timespec='seconds')  # Записываем момент создания заказа.
                data['updated_at'] = data['created_at']  # При создании дата обновления совпадает с датой создания.
                ORDERS.append(data)  # Сохраняем тестовый заказ в памяти локального сервера.
            self.send_json(data, 201)  # Отправляем созданный демонстрационный заказ и статус Created.
        except (ValueError, UnicodeError) as error:  # Перехватываем ошибки входных данных.
            self.send_json({'error': str(error)}, 400)  # Возвращаем информацию об ошибке без оформления заказа.


if __name__ == '__main__':  # Запускаем сервер только при непосредственном запуске данного файла.
    handler = partial(DemoAPI, directory=str(ROOT))  # Указываем папку проекта для раздачи статических файлов.
    with ThreadingHTTPServer(('127.0.0.1', 8000), handler) as server:  # Создаём локальный сервер, доступный только на этом компьютере.
        print('ЛР8: http://127.0.0.1:8000/lunch.html')  # Выводим адрес страницы меню.
        print('POST /labs/api/orders?api_key=demo — тестовый API')  # Выводим адрес демонстрационного обработчика заказа.
        server.serve_forever()  # Сервер непрерывно обрабатывает запросы до нажатия Ctrl+C.
