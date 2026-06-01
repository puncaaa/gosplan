from apps.notifications.models import NotificationMatrix, Notification, NotificationDelivery
from apps.core.models_collaboration import ActivityLog
from django.contrib.auth import get_user_model
from django.core.mail import send_mail
from django.conf import settings
from django.utils import timezone
import logging

logger = logging.getLogger(__name__)
User = get_user_model()


class NotificationService:
    @staticmethod
    def _get_project_users_by_role(project) -> dict:
        """Returns dict mapping role -> list of Users for a given project."""
        role_map = {
            NotificationMatrix.Role.INITIATOR: [],
            NotificationMatrix.Role.APPROVER: [],
            NotificationMatrix.Role.ADMIN: [],
            NotificationMatrix.Role.VIEWER: [],
        }
        # Initiator
        if project.created_by:
            role_map[NotificationMatrix.Role.INITIATOR].append(project.created_by)
        # Admins
        for u in User.objects.filter(role='ADMIN', is_active=True):
            role_map[NotificationMatrix.Role.ADMIN].append(u)
        # Approvers — users who are approvers in the active workflow
        try:
            from apps.workflow.models import Workflow
            wf = Workflow.objects.filter(project=project, status='IN_PROGRESS').first()
            if wf and wf.current_step:
                required_role = wf.current_step.role_required
                approvers = User.objects.filter(role=required_role, is_active=True)
                role_map[NotificationMatrix.Role.APPROVER].extend(approvers)
        except Exception:
            pass
        # Subscribers / Viewers
        try:
            from apps.core.models import NotificationSubscriber
            subs = NotificationSubscriber.objects.filter(project=project).select_related('user')
            for sub in subs:
                role_map[NotificationMatrix.Role.VIEWER].append(sub.user)
        except Exception:
            pass
        return role_map

    @staticmethod
    def _send_in_app(user, title, message, context=None):
        """Create in-app Notification object."""
        notif = Notification.objects.create(
            recipient=user,
            title=title,
            message=message,
            context=context or {}
        )
        NotificationDelivery.objects.create(
            notification=notif,
            channel=NotificationDelivery.Channel.IN_APP,
            status=NotificationDelivery.Status.SENT,
            sent_at=timezone.now()
        )

    @staticmethod
    def _send_email(user, subject, message):
        """Send real email via Django email backend."""
        if not user.email:
            return
        try:
            send_mail(
                subject=subject,
                message=message,
                from_email=getattr(settings, 'DEFAULT_FROM_EMAIL', 'noreply@samruk.kz'),
                recipient_list=[user.email],
                fail_silently=True,
            )
            logger.info(f"[EMAIL] Sent to {user.email}: {subject}")
        except Exception as e:
            logger.error(f"[EMAIL] Failed to send to {user.email}: {e}")

    @staticmethod
    def _send_telegram(user, message):
        """Placeholder for Telegram integration."""
        telegram_id = getattr(user, 'telegram_id', None)
        if telegram_id:
            logger.info(f"[TELEGRAM] Would send to {telegram_id}: {message}")
        else:
            logger.debug(f"[TELEGRAM] User {user.email} has no telegram_id, skipped")

    @staticmethod
    def send_notification(event_type, project, actor, action_text,
                          target_user=None, log_type='SYSTEM'):
        """
        Sends notifications according to NotificationMatrix.

        event_type: 'PROJECT_CREATED', 'NEEDS_APPROVAL', 'APPROVED', etc.
        project: Project instance
        actor: User who performed the action
        action_text: Human-readable description
        target_user: Specific user to override role-based targeting (optional)
        """
        # 1. Always save to ActivityLog (in-app feed)
        try:
            ActivityLog.objects.create(
                project=project,
                user=actor,
                action=action_text,
                log_type=log_type
            )
        except Exception as e:
            logger.error(f"[ActivityLog] Failed: {e}")

        # 2. Find all matrix entries for this event
        matrices = NotificationMatrix.objects.filter(event=event_type)
        if not matrices.exists():
            logger.debug(f"[NotificationService] No matrix entries for event: {event_type}")
            return

        # 3. Build role → users map
        role_map = NotificationService._get_project_users_by_role(project)

        title = f"[{project.unique_code}] {action_text}"
        project_url = f"/projects/{project.id}/"
        context = {'project_id': project.id, 'url': project_url}

        for matrix in matrices:
            # If a specific user is targeted, override role mapping
            if target_user:
                recipients = [target_user]
            else:
                recipients = role_map.get(matrix.role, [])

            # Deduplicate
            seen = set()
            unique_recipients = []
            for u in recipients:
                if u.id not in seen:
                    seen.add(u.id)
                    unique_recipients.append(u)

            for user in unique_recipients:
                if user == actor and event_type in ('PROJECT_CREATED',):
                    continue  # Don't notify the creator about their own creation

                if matrix.in_app:
                    NotificationService._send_in_app(user, title, action_text, context)

                if matrix.email:
                    email_body = (
                        f"{action_text}\n\n"
                        f"Проект: {project.title} ({project.unique_code})\n"
                        f"Выполнено: {actor.get_full_name() or actor.email}\n\n"
                        f"Перейти к проекту: {getattr(settings, 'FRONTEND_URL', 'http://localhost:3000')}{project_url}"
                    )
                    NotificationService._send_email(user, title, email_body)

                if matrix.telegram:
                    NotificationService._send_telegram(user, f"{title}\n{action_text}")
