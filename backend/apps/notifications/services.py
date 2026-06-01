from apps.notifications.models import NotificationMatrix
from apps.core.models_collaboration import ActivityLog
from django.contrib.auth import get_user_model

User = get_user_model()

class NotificationService:
    @staticmethod
    def send_notification(event_type, project, actor, action_text, target_user=None, log_type='SYSTEM'):
        """
        Отправляет уведомления согласно матрице (NotificationMatrix).
        
        event_type: 'PROJECT_CREATED', 'NEEDS_APPROVAL', etc.
        project: Project instance
        actor: User instance who performed the action
        action_text: Description of the event
        target_user: Specific user to notify (optional, e.g. next approver)
        """
        # Save to ActivityLog (IN-APP)
        ActivityLog.objects.create(
            project=project,
            user=actor,
            action=action_text,
            log_type=log_type
        )
        
        # In a real system, we'd find all users related to the project and their roles
        # For simplicity, we just log what we would send based on the matrix.
        
        roles = []
        if actor == project.created_by:
            roles.append(NotificationMatrix.Role.INITIATOR)
            
        # Mock logic to determine if we should send emails/telegram based on target_user
        matrices = NotificationMatrix.objects.filter(event=event_type)
        
        for matrix in matrices:
            print(f"[NotificationService] Event: {event_type} | Role: {matrix.role}")
            if matrix.in_app:
                pass # Already logged in ActivityLog
            if matrix.email:
                print(f" -> [EMAIL] to {matrix.role}: {action_text}")
            if matrix.telegram:
                print(f" -> [TELEGRAM] to {matrix.role}: {action_text}")
