import uuid
from django.db import models
from django.conf import settings

class Notification(models.Model):
    id = models.UUIDField(primary_key=True, default=uuid.uuid4, editable=False)
    recipient = models.ForeignKey(settings.AUTH_USER_MODEL, on_delete=models.CASCADE, related_name='notifications')
    
    title = models.CharField(max_length=255)
    message = models.TextField()
    
    # Metadata for deep-linking
    context = models.JSONField(default=dict, blank=True)
    
    is_read = models.BooleanField(default=False, db_index=True)
    created_at = models.DateTimeField(auto_now_add=True, db_index=True)

    class Meta:
        ordering = ['-created_at']

class NotificationDelivery(models.Model):
    class Channel(models.TextChoices):
        IN_APP = 'IN_APP', 'In-App'
        EMAIL = 'EMAIL', 'Email'
        TELEGRAM = 'TELEGRAM', 'Telegram'
        TEAMS = 'TEAMS', 'Microsoft Teams'
        SMS = 'SMS', 'SMS'

    class Status(models.TextChoices):
        PENDING = 'PENDING', 'Pending'
        SENT = 'SENT', 'Sent'
        FAILED = 'FAILED', 'Failed'
        RETRYING = 'RETRYING', 'Retrying'

    notification = models.ForeignKey(Notification, on_delete=models.CASCADE, related_name='deliveries')
    channel = models.CharField(max_length=20, choices=Channel.choices)
    status = models.CharField(max_length=20, choices=Status.choices, default=Status.PENDING)
    
    error_message = models.TextField(blank=True)
    delivery_latency_ms = models.PositiveIntegerField(null=True, blank=True)
    
    sent_at = models.DateTimeField(null=True, blank=True)
    created_at = models.DateTimeField(auto_now_add=True)

    class Meta:
        verbose_name_plural = "Notification deliveries"

class NotificationMatrix(models.Model):
    class EventType(models.TextChoices):
        PROJECT_CREATED = 'PROJECT_CREATED', 'Создан новый проект'
        NEEDS_APPROVAL = 'NEEDS_APPROVAL', 'Требуется согласование'
        APPROVED = 'APPROVED', 'Проект согласован'
        REJECTED = 'REJECTED', 'Проект возвращен на доработку'
        BUDGET_CHANGED = 'BUDGET_CHANGED', 'Бюджет изменен'

    class Role(models.TextChoices):
        INITIATOR = 'INITIATOR', 'Инициатор'
        APPROVER = 'APPROVER', 'Согласующий'
        ADMIN = 'ADMIN', 'Администратор'
        VIEWER = 'VIEWER', 'Наблюдатель'

    event = models.CharField(max_length=50, choices=EventType.choices)
    role = models.CharField(max_length=50, choices=Role.choices)
    
    # Channels
    in_app = models.BooleanField(default=True)
    email = models.BooleanField(default=False)
    telegram = models.BooleanField(default=False)

    class Meta:
        unique_together = ('event', 'role')
        verbose_name_plural = "Notification matrices"
