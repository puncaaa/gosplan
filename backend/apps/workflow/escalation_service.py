from django.db import transaction
from django.utils import timezone
from .models import Workflow, EscalationRule, EscalationExecutionLog
from .events import WorkflowEscalated, WorkflowReassigned
from apps.common.events import bus

class EscalationService:
    @staticmethod
    @transaction.atomic
    def evaluate_escalations(workflow):
        """
        Evaluates escalation rules for a given workflow.
        Includes Risk Matrix Automation and Baseline Deviation Automation.
        """
        from apps.finance.models import FinanceEntry
        from apps.projects.models import Project
        from django.db.models import Avg
        from decimal import Decimal

        project = workflow.project
        # Risk Matrix Automation: Escalate to Board if risk * budget > Threshold
        # Threshold Example: 500M KZT "risk equivalent"
        risk_exposure_value = float(project.risk_score) * float(project.total_budget)
        if risk_exposure_value > 500_000_000 or project.total_budget > Decimal('500000000'):
            EscalationService._trigger_board_escalation(workflow, "Risk Matrix Automation: Sovereign threshold (500M KZT) exceeded.")

        # Baseline Deviation Check (40%)
        legacy_projects = Project.objects.filter(
            subsidiary=project.subsidiary, 
            unique_code__startswith='LEG-'
        )
        avg_legacy_budget = FinanceEntry.objects.filter(
            project__in=legacy_projects
        ).aggregate(avg=Avg('amount_planned'))['avg'] or Decimal('0')
        
        if avg_legacy_budget > 0:
            variance = (project.total_budget - avg_legacy_budget) / avg_legacy_budget
            if variance > Decimal('0.4'):
                EscalationService._trigger_board_escalation(workflow, f"Financial Guardrail: Project deviates {variance * 100:.1f}% from historical subsidiary baseline.")

        if workflow.status != Workflow.Status.SLA_BREACHED:
            return

            
        step = workflow.current_step
        if not step or not step.escalation_policy:
            return
            
        # Calculate time since breach
        if not workflow.sla_breach_at:
            return
            
        overdue_time = timezone.now() - workflow.sla_breach_at
        overdue_hours = overdue_time.total_seconds() / 3600
        
        # Find rules that should have triggered but haven't yet
        rules = step.escalation_policy.rules.filter(
            delay_hours__lte=overdue_hours
        ).order_by('order')
        
        for rule in rules:
            # Check if this rule has already been executed for this workflow
            if EscalationExecutionLog.objects.filter(workflow=workflow, rule=rule).exists():
                continue
                
            # Execute rule
            EscalationService.execute_rule(workflow, rule)

    @staticmethod
    @transaction.atomic
    def execute_rule(workflow, rule):
        """
        Executes a specific escalation rule.
        """
        rationale = f"SLA breached by {rule.delay_hours}h. Policy: {rule.policy.name}."
        
        if rule.action_type == EscalationRule.ActionType.REASSIGN_TO_ROLE:
            # Reassign to a role (e.g. CEO, CFO)
            # Logic to find a user with this role
            # For now, we emit an event
            bus.emit(WorkflowReassigned(
                workflow=workflow,
                reason=rationale,
                target_role=rule.target_role
            ))
            
            # Log action
            EscalationExecutionLog.objects.create(
                workflow=workflow,
                rule=rule,
                action_taken=f"Reassigned to Role: {rule.target_role}",
                rationale=rationale
            )
            
        elif rule.action_type == EscalationRule.ActionType.EMERGENCY_OVERRIDE:
            # Critical governance action: move to next step or approve automatically?
            # Sovereign grade systems usually require manual override but this rule flags it.
            bus.emit(WorkflowEscalated(
                workflow=workflow,
                step=workflow.current_step,
                reason=f"CRITICAL: {rationale} - EMERGENCY OVERRIDE TRIGGERED"
            ))
            
            EscalationExecutionLog.objects.create(
                workflow=workflow,
                rule=rule,
                action_taken="Emergency Override Alerted",
                rationale=rationale
            )
            
        # Emit generic escalation event
        bus.emit(WorkflowEscalated(
            workflow=workflow,
            step=workflow.current_step,
            reason=rationale
        ))

    @staticmethod
    def _trigger_board_escalation(workflow, rationale):
        bus.emit(WorkflowReassigned(
            workflow=workflow,
            reason=rationale,
            target_role="BOARD_MEMBER"
        ))
        EscalationExecutionLog.objects.create(
            workflow=workflow,
            action_taken="Risk Matrix Automation: Escalated to BOARD_MEMBER",
            rationale=rationale
        )

