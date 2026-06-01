from django.db.models.signals import post_save, post_delete
from django.dispatch import receiver
from .models import Project, Risk, ProjectKPI
from .models_collaboration import ActivityLog, Comment
from django.contrib.auth import get_user_model

@receiver(post_save, sender=Project)
def log_project_save(sender, instance, created, **kwargs):
    action = "Создание проекта" if created else "Обновление параметров"
    # Try to get user from a thread-local or skip if not available (middleware would be better but this is a start)
    # For now, we log with the creator if it's new, otherwise 'System'
    user = instance.created_by
    ActivityLog.objects.create(
        project=instance,
        user=user,
        action=action,
        details=f"Проект {instance.unique_code}: {instance.status}"
    )

@receiver(post_save, sender=Comment)
def log_comment_save(sender, instance, created, **kwargs):
    if created:
        ActivityLog.objects.create(
            project=instance.project,
            user=instance.user,
            action="Новый комментарий",
            details=f"Текст: {instance.text[:50]}..."
        )

@receiver(post_save, sender=Risk)
def log_risk_save(sender, instance, created, **kwargs):
    action = "Добавлен риск" if created else "Изменен риск"
    ActivityLog.objects.create(
        project=instance.project,
        user=None, # In a real app we'd track who added it
        action=action,
        details=f"Риск: {instance.title} (Уровень: {instance.impact})"
    )

@receiver(post_save, sender=ProjectKPI)
def log_kpi_save(sender, instance, created, **kwargs):
    action = "Добавлен KPI" if created else "Обновлен KPI"
    ActivityLog.objects.create(
        project=instance.project,
        user=None,
        action=action,
        details=f"KPI: {instance.title} (Цель: {instance.target_value} {instance.unit})"
    )
