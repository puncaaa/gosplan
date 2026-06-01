from django.core.management.base import BaseCommand
from django.utils import timezone
from apps.workflow.models import Workflow
from apps.core.models import ActivityLog

class Command(BaseCommand):
    help = "Sends reminders for active workflows that have reached their reminder_time"

    def handle(self, *args, **kwargs):
        now = timezone.now()
        
        # Find workflows that are IN_PROGRESS, have a reminder_time <= now, and maybe we should flag if reminder is sent
        # Since we don't have a "reminder_sent" flag in the model, we'll just log an ActivityLog, 
        # and to prevent spamming, we will check if an ActivityLog for this reminder was already created recently.
        
        workflows = Workflow.objects.filter(
            status='IN_PROGRESS',
            reminder_time__lte=now
        )
        
        count = 0
        for wf in workflows:
            # Check if we already sent a reminder today
            recent_reminder = ActivityLog.objects.filter(
                project=wf.project,
                action="Напоминание о согласовании",
                created_at__date=now.date()
            ).exists()
            
            if not recent_reminder:
                # Get pending assignees
                pending_assignments = wf.assignments.filter(status__in=['PENDING', 'IN_PROGRESS'])
                for assignment in pending_assignments:
                    if assignment.assignee:
                        ActivityLog.objects.create(
                            project=wf.project,
                            user=assignment.assignee,
                            action="Напоминание о согласовании",
                            details=f"Напоминание: требуется ваше действие по проекту {wf.project.unique_code}. Дедлайн: {wf.deadline.strftime('%d.%m.%Y %H:%M') if wf.deadline else 'Не установлен'}."
                        )
                        self.stdout.write(self.style.SUCCESS(f"Sent reminder for {wf.project.unique_code} to {assignment.assignee.email}"))
                        count += 1
                        
        self.stdout.write(self.style.SUCCESS(f"Successfully sent {count} reminders."))
