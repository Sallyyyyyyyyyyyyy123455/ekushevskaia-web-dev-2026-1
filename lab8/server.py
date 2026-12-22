# Импортируем классы для создания HTTP-сервера и обработки запросов
from http.server import SimpleHTTPRequestHandler, ThreadingHTTPServer

# Импортируем функцию для передачи дополнительных параметров обработчику
from functools import partial

# Импортируем класс для работы с путями к файлам
from pathlib import Path

# Создаем собственный класс обработчика HTTP-запросов
class LocalAPI(SimpleHTTPRequestHandler):

    # Переопределяем метод обработки GET-запросов
    def do_GET(self):

        # Проверяем, обращается ли клиент к API для получения блюд
        if self.path == '/api/dishes':

            # Направляем запрос к локальному файлу с данными о блюдах
            self.path = '/api.json'

        # Выполняем стандартную обработку запроса и отправляем содержимое файла клиенту
        super().do_GET()


# Получаем абсолютный путь к папке, в которой находится server.py
root = Path(__file__).resolve().parent

# Указываем папку проекта, из которой сервер будет загружать файлы
handler = partial(LocalAPI, directory=str(root))

# Создаем локальный HTTP-сервер на порту 8000
server = ThreadingHTTPServer(('127.0.0.1', 8000), handler)

# Выводим адрес страницы в терминал
print('Сайт запущен: http://127.0.0.1:8000/lunch.html')

# Выводим адрес локального API в терминал
print('API запущен: http://127.0.0.1:8000/api/dishes')

# Запускаем сервер для постоянной обработки запросов
server.serve_forever()