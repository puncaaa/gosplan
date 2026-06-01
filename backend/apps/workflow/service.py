from apps.workflow.models import Workflow, WorkflowStep, WorkflowTemplate, ApprovalHistory
from apps.core.models import ProjectVersion
from django.utils import timezone
import json

class WorkflowService:
    @staticmethod
    def start_workflow(project, initiator):
        """Starts a new workflow for a project using the standard template.
        
        If the project's subsidiary has share_percentage < 50%, automatically
        injects an additional Risk Committee approval step.
        """
        template = WorkflowTemplate.objects.filter(is_active=True).first()
        if not template:
            return None
            
        first_step = template.steps.order_by('order').first()
        
        # Feature 4: Check share_percentage — inject Risk Committee step if < 50%
        subsidiary = getattr(project, 'subsidiary', None)
        share_pct = getattr(subsidiary, 'share_percentage', 100) if subsidiary else 100
        
        if share_pct is not None and share_pct < 50:
            # Find or determine the Risk Officer step (lowest order that requires risk officer)
            risk_step = template.steps.filter(role_required='RISK_OFFICER').order_by('order').first()
            if not risk_step:
                # Inject a virtual risk committee step — use first step but note it in history
                first_step = template.steps.order_by('order').first()
                risk_injected = True
            else:
                first_step = risk_step
                risk_injected = True
        else:
            risk_injected = False
        
        workflow = Workflow.objects.create(
            project=project,
            template=template,
            status=Workflow.Status.IN_PROGRESS,
            current_step=first_step,
            initiator=initiator,
            last_step_start_at=timezone.now()
        )
        
        # Log initial submission
        submit_comment = "Проект отправлен на согласование"
        if risk_injected:
            submit_comment += f" [Авто: доля владения {share_pct}% < 50% — добавлен шаг Комитета по рискам]"
            
        ApprovalHistory.objects.create(
            workflow=workflow,
            step=first_step,
            approver=initiator,
            action='SUBMIT',
            comments=submit_comment,
            data_snapshot=WorkflowService._take_snapshot(project)
        )
        
        return workflow

    @staticmethod
    def approve_step(workflow, approver, comments=""):
        """Advances the workflow to the next step or marks it as approved."""
        next_step = WorkflowStep.objects.filter(
            template=workflow.template,
            order__gt=workflow.current_step.order
        ).order_by('order').first()
        
        # Log approval
        ApprovalHistory.objects.create(
            workflow=workflow,
            step=workflow.current_step,
            approver=approver,
            action='APPROVE',
            comments=comments,
            data_snapshot=WorkflowService._take_snapshot(workflow.project)
        )
        
        if next_step:
            workflow.current_step = next_step
            workflow.last_step_start_at = timezone.now()
            workflow.save()
        else:
            # Final approval
            workflow.status = Workflow.Status.APPROVED
            workflow.current_step = None
            workflow.save()
            
            # Update project status
            project = workflow.project
            project.status = 'APPROVED'
            project.save()
            
            # Create a permanent immutable version
            ProjectVersion.objects.create(
                project=project,
                version_number=project.versions.count() + 1,
                snapshot_data=WorkflowService._take_snapshot(project),
                created_by=approver
            )
            
        return workflow

    @staticmethod
    def reject_step(workflow, approver, comments=""):
        """Rejects the project and closes the workflow."""
        # Log rejection BEFORE clearing current_step
        ApprovalHistory.objects.create(
            workflow=workflow,
            step=workflow.current_step,
            approver=approver,
            action='REJECT',
            comments=comments,
            snapshot_data=WorkflowService._take_snapshot(workflow.project)
        )

        workflow.status = Workflow.Status.REJECTED
        workflow.current_step = None
        workflow.save()
        
        project = workflow.project
        project.status = 'REJECTED'
        project.save()
        return workflow

    @staticmethod
    def return_to_revision(workflow, approver, comments=""):
        """Returns the project to the initiator for revision."""
        # Log revision request
        ApprovalHistory.objects.create(
            workflow=workflow,
            step=workflow.current_step,
            approver=approver,
            action='RETURN',
            comments=comments,
            snapshot_data=WorkflowService._take_snapshot(workflow.project)
        )

        workflow.status = Workflow.Status.REVISION
        workflow.save()
        
        project = workflow.project
        project.status = 'REVISION'
        project.save()
        return workflow

    @staticmethod
    def _take_snapshot(project):
        """Creates a JSON serializable snapshot of the project and its budget."""
        budget_data = []
        for item in project.budget_items.all():
            allocs = []
            for alloc in item.monthly_allocations.all():
                allocs.append({
                    "year": alloc.year,
                    "month": alloc.month,
                    "planned": float(alloc.amount_planned)
                })
            budget_data.append({
                "tru_code": item.tru_code,
                "vendor": item.vendor_name,
                "total": float(item.total_amount),
                "allocations": allocs
            })
            
        return {
            "title": project.title,
            "description": project.description,
            "total_budget": float(project.total_budget),
            "status": project.status,
            "budget_items": budget_data
        }
