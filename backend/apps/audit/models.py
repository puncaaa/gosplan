from django.db import models
from django.conf import settings

class AuditLog(models.Model):
    SOURCE_CHOICES = [
        ('SYSTEM', 'System'),
        ('USER', 'User'),
        ('AI_ENGINE', 'AI Engine'),
    ]
    user = models.ForeignKey(settings.AUTH_USER_MODEL, on_delete=models.SET_NULL, null=True)
    source_type = models.CharField(max_length=20, choices=SOURCE_CHOICES, default='SYSTEM')
    action = models.CharField(max_length=10) # CREATE, UPDATE, DELETE
    model_name = models.CharField(max_length=100)
    object_id = models.CharField(max_length=50)
    old_values = models.JSONField(null=True)
    new_values = models.JSONField(null=True)
    ip_address = models.GenericIPAddressField(null=True)
    timestamp = models.DateTimeField(auto_now_add=True)

    class Meta:
        ordering = ['-timestamp']
