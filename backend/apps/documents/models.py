from django.db import models
from django.conf import settings
import uuid

def project_document_path(instance, filename):
    return f'projects/{instance.project.id}/documents/{uuid.uuid4()}/{filename}'

class Document(models.Model):
    project = models.ForeignKey('projects.Project', on_delete=models.CASCADE, related_name='documents')
    title = models.CharField(max_length=255)
    file = models.FileField(upload_to=project_document_path)
    version = models.IntegerField(default=1)
    
    metadata = models.JSONField(default=dict) # For OCR/Extracted text
    content_type = models.CharField(max_length=100)
    
    uploaded_by = models.ForeignKey(settings.AUTH_USER_MODEL, on_delete=models.SET_NULL, null=True)
    created_at = models.DateTimeField(auto_now_add=True)

class DocumentVersion(models.Model):
    document = models.ForeignKey(Document, on_delete=models.CASCADE, related_name='versions')
    file = models.FileField(upload_to=project_document_path)
    version_number = models.IntegerField()
    change_summary = models.TextField(blank=True)
    created_at = models.DateTimeField(auto_now_add=True)
