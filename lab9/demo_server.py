# ЛР9: Локальный HTTP-сервер имитирует API Политеха и сохраняет историю заказов в файл.
from http.server import SimpleHTTPRequestHandler, ThreadingHTTPServer  # Создаём HTTP-сервер и раздачу статических файлов сайта.
from pathlib import Path  # Определяем пути к каталогу проекта и файлу истории.
from functools import partial  # Передаём обработчику корневую папку сайта.
from urllib.parse import urlsplit, parse_qs  # Разбираем маршрут, идентификатор и параметр api_key.
from email.parser import BytesParser  # Разбираем multipart/form-data, используемый при оформлении заказа.
from email import policy  # Используем современную политику обработки multipart.
from datetime import datetime, timezone  # Работаем с датой создания, обновления и временем доставки.
from threading import Lock  # Защищаем файл истории от одновременной записи нескольких запросов.
import json  # Считываем и записываем данные в формате JSON.
import re  # Проверяем формат адреса электронной почты и времени доставки.

ROOT = Path(__file__).resolve().parent  # Абсолютный путь к папке lab9.
DATA_FILE = ROOT / 'demo_orders.json'  # ЛР9: Файл истории создаётся после первого оформленного заказа.
CATALOG = json.loads((ROOT / 'api.json').read_text(encoding='utf-8'))  # Загружаем каталог блюд предыдущей лабораторной.
BY_ID = {dish['id']: dish for dish in CATALOG}  # Создаём словарь блюд по ID.
FIELDS = {'main_course_id': 'main_course', 'salad_id': 'salad', 'soup_id': 'snack', 'drink_id': 'drink', 'dessert_id': 'dessert'}  # Соответствие полей категориям демонстрационного каталога.
EDIT_FIELDS = ('full_name', 'email', 'phone', 'delivery_address', 'delivery_type', 'delivery_time', 'comment')  # ЛР9: Разрешённые поля редактирования.
COMBOS = [{'snack', 'main_course', 'salad', 'drink'}, {'snack', 'main_course', 'drink'}, {'snack', 'salad', 'drink'}, {'main_course', 'salad', 'drink'}, {'main_course', 'drink'}]  # Пять комбо из ЛР6.
LOCK = Lock()  # Создаём блокировку операций с файлом истории.


def load_state():  # ЛР9: Получаем актуальные записи из локального файла истории.
    if not DATA_FILE.exists():  # При первом запуске готовых заказов нет.
        return {'next_id': 1, 'orders': []}  # Создаём начальное состояние с первым ID и пустым списком.
    return json.loads(DATA_FILE.read_text(encoding='utf-8'))  # Читаем ранее сохранённые демонстрационные заказы.


def save_state(state):  # ЛР9: Сохраняем изменения списка заказов на диск.
    temporary = DATA_FILE.with_suffix('.tmp')  # Записываем сначала во временный файл в той же папке.
    temporary.write_text(json.dumps(state, ensure_ascii=False, indent=2), encoding='utf-8')  # Записываем JSON с русскими символами без экранирования.
    temporary.replace(DATA_FILE)  # Заменяем файл истории готовым содержимым одной операцией.


def timestamp():  # Формируем серверную дату в стандартном формате ISO.
    return datetime.now(timezone.utc).isoformat(timespec='seconds')  # Сохраняем часовой пояс для корректного отображения даты браузером.


def validate_contact(data, check_current_time=True):  # Проверяем обязательные поля и время доставки.
    for field in ('full_name', 'email', 'phone', 'delivery_address'):  # Перебираем обязательные поля клиента.
        if not isinstance(data.get(field), str) or not data[field].strip():  # Проверяем, что поле содержит непустую строку.
            raise ValueError('Заполните все обязательные контактные поля')  # Возвращаем понятную ошибку пользователю.
    if not re.fullmatch(r'\S+@\S+\.\S+', data['email']):  # Проверяем базовый формат электронной почты.
        raise ValueError('Укажите корректный email')  # Сообщаем об ошибке электронной почты.
    if data.get('delivery_type') not in ('now', 'by_time'):  # Разрешаем только предусмотренные заданием типы доставки.
        raise ValueError('Некорректный тип доставки')  # Отклоняем неизвестный тип.
    if data['delivery_type'] == 'now':  # При доставке как можно скорее точное время не нужно.
        data['delivery_time'] = None  # Удаляем время из объекта заказа.
    else:  # При доставке к указанному времени проверяем HH:MM.
        value = str(data.get('delivery_time') or '')  # Получаем строковое значение времени.
        if not re.fullmatch(r'\d{2}:\d{2}', value):  # Проверяем наличие и формат поля.
            raise ValueError('Укажите время доставки')  # Отклоняем заказ без нужного времени.
        hours, minutes = map(int, value.split(':'))  # Преобразуем часы и минуты в целые числа.
        total = hours * 60 + minutes  # Получаем минуты от начала суток.
        now = datetime.now()  # Получаем текущие локальные часы и минуты.
        if hours > 23 or minutes > 59 or not 420 <= total <= 1380 or minutes % 5:  # Проверяем диапазон 07:00–23:00 и шаг 5 минут.
            raise ValueError('Доставка доступна с 07:00 до 23:00 с шагом 5 минут')  # Возвращаем ошибку диапазона.
        if check_current_time and total < now.hour * 60 + now.minute:  # Проверяем, что новое время доставки не прошло.
            raise ValueError('Время доставки не должно быть раньше текущего')  # Запрещаем прошедшее новое время.
        data['delivery_time'] = value  # Сохраняем проверенное время.


def make_order(data):  # ЛР8–9: Создаём проверенный объект нового заказа из данных формы.
    validate_contact(data)  # Проверяем обязательные поля и доставку.
    order = {field: data.get(field, '' if field == 'comment' else None) for field in EDIT_FIELDS}  # Копируем только контактные поля.
    order['subscribe'] = int(data.get('subscribe', 0))  # Преобразуем подписку в число.
    if order['subscribe'] not in (0, 1):  # Проверяем допустимые значения подписки.
        raise ValueError('Подписка должна быть равна 0 или 1')  # Отклоняем неправильное значение.
    chosen = set()  # Собираем категории выбранных блюд.
    for field, category in FIELDS.items():  # Перебираем поля ID блюд.
        if data.get(field) in (None, ''):  # Если необязательная категория не выбрана.
            continue  # Пропускаем её.
        dish_id = int(data[field])  # Преобразуем идентификатор блюда в число.
        if dish_id not in BY_ID or BY_ID[dish_id]['category'] != category:  # Проверяем существование блюда и правильность его категории.
            raise ValueError('Неизвестное блюдо или неверная категория')  # Возвращаем ошибку состава.
        order[field] = dish_id  # Записываем числовой ID.
        chosen.add(category)  # Добавляем категорию в множество.
    if chosen - {'dessert'} not in COMBOS:  # Сверяем выбранные категории с разрешёнными комбо без десерта.
        raise ValueError('Состав заказа не соответствует доступному комбо')  # Отклоняем неправильный состав заказа.
    order['created_at'] = timestamp()  # Устанавливаем дату создания на сервере.
    order['updated_at'] = order['created_at']  # Устанавливаем начальную дату изменения.
    order['student_id'] = 1  # Устанавливаем идентификатор единственного тестового аккаунта.
    return order  # Возвращаем проверенный объект нового заказа.


class DemoAPI(SimpleHTTPRequestHandler):  # ЛР9: Обработчик HTTP-запросов к файлам и демонстрационному API.
    def send_json(self, payload, status=200):  # Отправляем данные в формате JSON.
        body = json.dumps(payload, ensure_ascii=False).encode('utf-8')  # Преобразуем ответ в байты UTF-8.
        self.send_response(status)  # Устанавливаем HTTP-статус ответа.
        self.send_header('Content-Type', 'application/json; charset=utf-8')  # Указываем формат JSON и кодировку.
        self.send_header('Content-Length', str(len(body)))  # Сообщаем размер тела ответа.
        self.send_header('Cache-Control', 'no-store')  # Не кешируем изменяемую историю заказов.
        self.end_headers()  # Завершаем HTTP-заголовки.
        self.wfile.write(body)  # Отправляем тело ответа браузеру.

    def read_data(self):  # Получаем данные POST или PUT из тела HTTP-запроса.
        length = int(self.headers.get('Content-Length', '0'))  # Определяем размер тела запроса.
        if not 0 < length <= 65536:  # Ограничиваем допустимый размер демонстрационного запроса.
            raise ValueError('Неверный размер запроса')  # Отклоняем пустые или чрезмерно большие данные.
        content_type = self.headers.get('Content-Type', '')  # Получаем формат тела запроса.
        body = self.rfile.read(length)  # Читаем переданные байты.
        if content_type.startswith('application/json'):  # При редактировании ожидаем JSON.
            data = json.loads(body)  # Преобразуем JSON в словарь Python.
            if not isinstance(data, dict):  # Проверяем, что получен объект, а не массив или число.
                raise ValueError('Ожидался объект JSON')  # Сообщаем об ошибочном формате.
            return data  # Возвращаем разобранный объект.
        if content_type.startswith('multipart/form-data'):  # При оформлении принимаем FormData из ЛР8.
            message = BytesParser(policy=policy.default).parsebytes(('Content-Type: ' + content_type + '\r\n\r\n').encode() + body)  # Разбираем отдельные части формы.
            return {part.get_param('name', header='content-disposition'): part.get_payload(decode=True).decode('utf-8') for part in message.iter_parts() if part.get_param('name', header='content-disposition')}  # Собираем поля формы в словарь.
        raise ValueError('Неподдерживаемый формат тела запроса')  # Отклоняем неподдерживаемый формат.

    def handle_orders(self, method):  # ЛР9: Обрабатываем CRUD-операции над заказами.
        url = urlsplit(self.path)  # Разбираем путь и строку запроса.
        match = re.fullmatch(r'/labs/api/orders(?:/(\d+))?', url.path)  # Проверяем маршрут списка или конкретного заказа.
        if not match:  # Если маршрут не соответствует API заказа.
            self.send_json({'error': 'Маршрут не найден'}, 404)  # Возвращаем ошибку маршрута.
            return  # Прекращаем обработку.
        if parse_qs(url.query).get('api_key') != ['demo']:  # Проверяем тестовый ключ в строке запроса.
            self.send_json({'error': 'Передайте тестовый api_key=demo'}, 401)  # Имитируем ошибку авторизации.
            return  # Прекращаем обработку.
        order_id = int(match.group(1)) if match.group(1) else None  # Получаем числовой идентификатор из URL.
        if (method == 'POST' and order_id is not None) or (method in ('PUT', 'DELETE') and order_id is None):  # Проверяем правильность сочетания метода и маршрута.
            self.send_json({'error': 'Неверный маршрут'}, 405)  # Отклоняем неподходящий маршрут.
            return  # Завершаем обработку.
        try:  # Обрабатываем возможные ошибки проверки данных заказа.
            data = self.read_data() if method in ('POST', 'PUT') else None  # Читаем тело только для POST и PUT.
            with LOCK:  # Синхронизируем доступ к файлу истории.
                state = load_state()  # Получаем текущие сохранённые заказы.
                orders = state['orders']  # Извлекаем массив оформленных заказов.
                status = 200  # По умолчанию возвращаем HTTP 200 OK.
                if method == 'GET' and order_id is None:  # ЛР9: GET списка заказов.
                    result = orders  # Возвращаем все заказы текущего демонстрационного аккаунта.
                elif method == 'POST':  # ЛР8–9: Создаём новый заказ.
                    if len(orders) >= 10:  # Проверяем ограничение на десять заказов.
                        raise ValueError('Достигнут лимит 10 заказов')  # Сохраняем корзину при ошибке лимита.
                    result = make_order(data)  # Проверяем состав и поля нового заказа.
                    result['id'] = state['next_id']  # Присваиваем новый уникальный ID.
                    state['next_id'] += 1  # Следующий заказ получит другой ID даже после удаления предыдущего.
                    orders.append(result)  # Добавляем заказ в массив.
                    save_state(state)  # Сохраняем историю на диск.
                    status = 201  # Возвращаем HTTP 201 Created.
                else:  # GET, PUT или DELETE конкретного заказа.
                    order = next((item for item in orders if item['id'] == order_id), None)  # Находим заказ по ID.
                    if order is None:  # Если запрошенный заказ отсутствует.
                        self.send_json({'error': 'Заказ не найден'}, 404)  # Возвращаем HTTP 404.
                        return  # Не изменяем историю.
                    result = order  # GET отдельного заказа возвращает его полную информацию.
                    if method == 'PUT':  # ЛР9: Изменяем существующий заказ.
                        if any(field not in EDIT_FIELDS for field in data):  # Запрещаем редактирование ID, состава, подписки и дат напрямую.
                            raise ValueError('Переданы запрещённые поля')  # Возвращаем ошибку незаконного изменения.
                        result = {**order, **data}  # Объединяем старые и изменённые значения.
                        validate_contact(result, result.get('delivery_type') != order.get('delivery_type') or result.get('delivery_time') != order.get('delivery_time'))  # Проверяем контакты и новое время доставки.
                        result['updated_at'] = timestamp()  # Устанавливаем новую дату изменения.
                        orders[orders.index(order)] = result  # Заменяем прежнюю запись в массиве.
                        save_state(state)  # Сохраняем отредактированный заказ на диск.
                    elif method == 'DELETE':  # ЛР9: Удаляем существующий заказ.
                        orders.remove(order)  # Удаляем объект из массива.
                        save_state(state)  # Сохраняем оставшиеся заказы на диск.
                self.send_json(result, status)  # Возвращаем результат выбранной операции.
        except (ValueError, TypeError) as error:  # Обрабатываем некорректные входные данные.
            self.send_json({'error': str(error)}, 400)  # Отправляем ошибку HTTP 400.
        except OSError:  # Обрабатываем ошибку сохранения истории на диск.
            self.send_json({'error': 'Не удалось сохранить историю заказов'}, 500)  # Отправляем сообщение об ошибке сервера.

    def do_GET(self):  # Обрабатываем получение данных и статических файлов.
        path = urlsplit(self.path).path  # Получаем путь запроса без строки параметров.
        if path == '/labs/api/orders' or path.startswith('/labs/api/orders/'):  # Если запрошен список или конкретный заказ.
            self.handle_orders('GET')  # Вызываем обработчик получения заказов.
        elif self.translate_path(path) in (str(DATA_FILE), str(DATA_FILE.with_suffix('.tmp'))):  # Запрещаем открывать внутренний файл истории напрямую.
            self.send_json({'error': 'Файл недоступен'}, 404)  # Отдаём ошибку вместо необработанного файла.
        else:  # Если запрошена обычная страница, стиль, JSON каталога или фотография.
            super().do_GET()  # Используем стандартную раздачу файлов.

    def do_POST(self):  # Обрабатываем создание заказа.
        self.handle_orders('POST')  # Передаём POST-запрос общему обработчику.

    def do_PUT(self):  # ЛР9: Обрабатываем изменение заказа.
        self.handle_orders('PUT')  # Передаём PUT-запрос общему обработчику.

    def do_DELETE(self):  # ЛР9: Обрабатываем удаление заказа.
        self.handle_orders('DELETE')  # Передаём DELETE-запрос общему обработчику.


if __name__ == '__main__':  # Выполняем запуск сервера только при непосредственном запуске файла.
    handler = partial(DemoAPI, directory=str(ROOT))  # Устанавливаем папку проекта для раздачи файлов.
    with ThreadingHTTPServer(('127.0.0.1', 8000), handler) as server:  # Запускаем сервер на локальном адресе и порту 8000.
        print('ЛР9: http://127.0.0.1:8000/lunch.html')  # Показываем адрес меню.
        print('История: http://127.0.0.1:8000/orders.html')  # Показываем адрес страницы заказов.
        server.serve_forever()  # Продолжаем обработку запросов до нажатия Ctrl+C.
