from .events import EventBus, PROJECT_DELAYED, BUDGET_EXCEEDED, DomainEvent
from .notifications import NotificationService
from apps.accounts.models import User
import logging

logger = logging.getLogger(__name__)

def handle_project_delayed(event: DomainEvent):
    project_id = event.data.get('project_id')
    logger.warning(f"Project {project_id} is delayed! Notifying stakeholders.")
    
    # Notify Admin and Company Approvers
    approvers = User.objects.filter(role__in=['APPROVER', 'ADMIN'])
    for approver in approvers:
        NotificationService.send(
            user=approver,
            title="⚠️ Project Delay Alert",
            message=f"Project ID {project_id} has significant milestone delays.",
            category='WORKFLOW'
        )

def handle_budget_exceeded(event: DomainEvent):
    project_id = event.data.get('project_id')
    amount = event.data.get('amount')
    logger.error(f"Project {project_id} exceeded budget by {amount}!")
    
    # Critical notification to CFO/Admin
    admins = User.objects.filter(role='ADMIN')
    for admin in admins:
        NotificationService.send(
            user=admin,
            title="🛑 BUDGET EXCEEDED",
            message=f"Project {project_id} has exceeded its approved budget.",
            category='FINANCE',
            send_email=True
        )

def register_handlers():
    EventBus.subscribe(PROJECT_DELAYED, handle_project_delayed)
    EventBus.subscribe(BUDGET_EXCEEDED, handle_budget_exceeded)
