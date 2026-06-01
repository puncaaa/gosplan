from django.core.mail import send_mail
from django.conf import settings
from django.db import models

class Notification(models.Model):
    recipient = models.ForeignKey(settings.AUTH_USER_MODEL, on_delete=models.CASCADE)
    title = models.CharField(max_length=255)
    message = models.TextField()
    is_read = models.BooleanField(default=False)
    created_at = models.DateTimeField(auto_now_add=True)
    
    # Metadata for deep linking
    link_url = models.CharField(max_length=255, blank=True)
    category = models.CharField(max_length=50, default='SYSTEM') # WORKFLOW, RISK, FINANCE, etc.

class NotificationService:
    @staticmethod
    def send(user, title, message, link_url='', category='SYSTEM', send_email=False):
        # 1. In-app notification
        Notification.objects.create(
            recipient=user,
            title=title,
            message=message,
            link_url=link_url,
            category=category
        )
        
        # 2. Email notification (async ideally)
        if send_email and user.email:
            send_mail(
                title,
                message,
                settings.DEFAULT_FROM_EMAIL,
                [user.email],
                fail_silently=True
            )
