import json
from channels.generic.websocket import AsyncWebsocketConsumer

class NotificationConsumer(AsyncWebsocketConsumer):
    async def connect(self):
        self.user_id = self.scope['url_route']['kwargs']['user_id']
        self.group_name = f'user_{self.user_id}'

        # Присоединяемся к группе пользователя
        await self.channel_layer.group_add(
            self.group_name,
            self.channel_name
        )

        await self.accept()

    async def disconnect(self, close_code):
        # Покидаем группу
        await self.channel_layer.group_discard(
            self.group_name,
            self.channel_name
        )

    # Получение сообщения от группы
    async def send_notification(self, event):
        message = event['message']
        notification_type = event.get('notification_type', 'info')

        # Отправляем сообщение через веб-сокет
        await self.send(text_data=json.dumps({
            'message': message,
            'type': notification_type
        }))
