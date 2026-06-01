from celery import shared_task
from django.utils import timezone
from .models import Workflow
from .events import WorkflowSlaBreached, WorkflowSlaWarning
from apps.common.events import bus
from .escalation_service import EscalationService


@shared_task
def check_workflow_slas():
    """
    Periodic task to check all active workflows for SLA breaches and trigger escalations.
    """
    active_workflows = Workflow.objects.filter(
        status__in=[Workflow.Status.IN_PROGRESS, Workflow.Status.SLA_BREACHED]
    ).select_related('current_step', 'current_step__escalation_policy')
    
    for workflow in active_workflows:
        if not workflow.current_step or not workflow.last_step_start_at:
            continue
            
        elapsed_time = timezone.now() - workflow.last_step_start_at
        elapsed_hours = elapsed_time.total_seconds() / 3600
        
        sla_hours = workflow.current_step.sla_hours
        
        # Check for breach
        if elapsed_hours > sla_hours:
            if workflow.status != Workflow.Status.SLA_BREACHED:
                workflow.status = Workflow.Status.SLA_BREACHED
                workflow.sla_breach_at = workflow.last_step_start_at + timezone.timedelta(hours=sla_hours)
                workflow.save()
                
                bus.emit(WorkflowSlaBreached(
                    workflow=workflow, 
                    step=workflow.current_step,
                    overdue_hours=int(elapsed_hours - sla_hours)
                ))
            
            # Trigger Escalation Engine logic
            EscalationService.evaluate_escalations(workflow)
        
        # Check for warning (e.g., 80% of SLA reached)
        elif elapsed_hours > (sla_hours * 0.8):

            bus.emit(WorkflowSlaWarning(
                workflow=workflow,
                step=workflow.current_step,
                hours_remaining=int(sla_hours - elapsed_hours)
            ))
