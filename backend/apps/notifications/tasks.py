from celery import shared_task
from django.utils import timezone
from .models import Notification, NotificationDelivery

@shared_task(bind=True, max_retries=3)
def send_notification_task(self, notification_id, channel):
    """
    Asynchronous task to deliver a notification through a specific channel.
    """
    try:
        notification = Notification.objects.get(id=notification_id)
        delivery = NotificationDelivery.objects.create(
            notification=notification,
            channel=channel,
            status=NotificationDelivery.Status.PENDING
        )
        
        start_time = timezone.now()
        
        # Placeholder for actual delivery logic (Email, Telegram, etc.)
        success = True 
        
        if success:
            delivery.status = NotificationDelivery.Status.SENT
            delivery.sent_at = timezone.now()
            delivery.delivery_latency_ms = int((timezone.now() - start_time).total_seconds() * 1000)
            delivery.save()
        else:
            raise Exception("Delivery failed")
            
    except Exception as exc:
        if delivery:
            delivery.status = NotificationDelivery.Status.FAILED
            delivery.error_message = str(exc)
            delivery.save()
        
        # Retry logic
        self.retry(exc=exc, countdown=60)
