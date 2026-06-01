from django.db import transaction
from .models import Workflow, WorkflowStep, ApprovalHistory
from apps.projects.models import Project
from .events import (
    WorkflowStarted, WorkflowStepEntered, WorkflowStepApproved, 
    WorkflowStepRejected, WorkflowStepReturned, WorkflowCompleted
)
from apps.common.events import bus

class WorkflowService:
    @staticmethod
    @transaction.atomic
    def initiate_workflow(project, template, initiator, request=None):
        """
        Starts a new workflow instance for a project with rich audit data.
        """
        # Close any previous active workflows for this project
        Workflow.objects.filter(project=project, status=Workflow.Status.IN_PROGRESS).update(status=Workflow.Status.CANCELLED)
        
        # Get first eligible step starting from order 0
        first_step = WorkflowService._get_next_eligible_step_by_template(template, project, 0)
        
        workflow = Workflow.objects.create(

            project=project,
            template=template,
            status=Workflow.Status.IN_PROGRESS,
            current_step=first_step,
            initiator=initiator
        )
        
        # Capture rich audit data
        ip_address = request.META.get('REMOTE_ADDR') if request else None
        user_agent = request.META.get('HTTP_USER_AGENT', '') if request else ''
        
        # Log initiation with project snapshot
        ApprovalHistory.objects.create(
            workflow=workflow,
            step=first_step,
            approver=initiator,
            action='SUBMIT',
            comments="Governance workflow initiated",
            data_snapshot=WorkflowService._get_project_snapshot(project),
            ip_address=ip_address,
            user_agent=user_agent
        )
        
        # Update project status
        project.status = Project.Status.IN_REVIEW
        project.save()
        
        # Emit Events
        bus.emit(WorkflowStarted(workflow=workflow, initiator=initiator))
        if first_step:
            bus.emit(WorkflowStepEntered(workflow=workflow, step=first_step))
        
        return workflow

    @staticmethod
    @transaction.atomic
    def process_step(workflow, approver, action, comments="", request=None):
        """
        Processes a single step in the workflow with compliance tracking and conditional routing.
        """
        current_step = workflow.current_step
        project = workflow.project
        
        # Capture rich audit data
        ip_address = request.META.get('REMOTE_ADDR') if request else None
        user_agent = request.META.get('HTTP_USER_AGENT', '') if request else ''
        
        # Log action with snapshot
        ApprovalHistory.objects.create(
            workflow=workflow,
            step=current_step,
            approver=approver,
            action=action,
            comments=comments,
            data_snapshot=WorkflowService._get_project_snapshot(project),
            ip_address=ip_address,
            user_agent=user_agent
        )
        
        if action == 'APPROVE':
            # Find next eligible step
            next_step = WorkflowService._get_next_eligible_step(workflow, current_step.order)
            
            # Emit approval event
            bus.emit(WorkflowStepApproved(workflow=workflow, step=current_step, approver=approver, next_step=next_step))
            
            if next_step:
                workflow.current_step = next_step
                workflow.save()
                bus.emit(WorkflowStepEntered(workflow=workflow, step=next_step))
            else:
                # No more steps - workflow complete
                workflow.status = Workflow.Status.APPROVED
                workflow.current_step = None
                workflow.save()
                
                # Finalize project status
                project.status = Project.Status.APPROVED
                project.save()
                bus.emit(WorkflowCompleted(workflow=workflow, status=Workflow.Status.APPROVED))
                
        elif action == 'REJECT':
            workflow.status = Workflow.Status.REJECTED
            workflow.save()
            
            # Revert project status
            project.status = Project.Status.DRAFT
            project.save()
            bus.emit(WorkflowStepRejected(workflow=workflow, step=current_step, approver=approver))
            bus.emit(WorkflowCompleted(workflow=workflow, status=Workflow.Status.REJECTED))
            
        elif action == 'REQUEST_CHANGES':
            # Governance requirement: Reverting to draft but keeping workflow in progress
            project.status = Project.Status.DRAFT
            project.save()
            bus.emit(WorkflowStepReturned(workflow=workflow, step=current_step, approver=approver))
            
        return workflow

    @staticmethod
    def _get_next_eligible_step(workflow, current_order):
        return WorkflowService._get_next_eligible_step_by_template(workflow.template, workflow.project, current_order)

    @staticmethod
    def _get_next_eligible_step_by_template(template, project, current_order):
        """
        Finds the next step that meets routing conditions.
        """
        potential_steps = template.steps.filter(
            order__gt=current_order,
            is_deleted=False
        ).order_by('order')
        
        for step in potential_steps:
            if WorkflowService._evaluate_condition(step, project):
                return step
        return None


    @staticmethod
    def _evaluate_condition(step, project):
        """
        Evaluates routing logic for a step.
        Returns True if the step should be EXECUTED, False if it should be SKIPPED.
        """
        logic = step.condition_logic
        if not logic:
            return True
            
        # Example: Threshold check
        min_budget = logic.get('min_budget_kzt')
        if min_budget and float(project.total_budget) < float(min_budget):
            return False
            
        # Example: Risk check
        min_risk = logic.get('min_risk_score')
        if min_risk and project.risk_score < float(min_risk):
            return False
            
        # Example: Subsidiary check
        allowed_subsidiaries = logic.get('allowed_subsidiary_ids')
        if allowed_subsidiaries and str(project.subsidiary_id) not in allowed_subsidiaries:
            return False
            
        return True

    @staticmethod
    def _get_project_snapshot(project):
        """
        Generates a point-in-time snapshot of the project for immutable audit trails.
        """
        return {
            "title": project.title,
            "unique_code": project.unique_code,
            "total_budget": str(project.total_budget),
            "current_phase": project.current_phase,
            "status": project.status,
            "risk_score": project.risk_score,
            "subsidiary": project.subsidiary.name,
            "dynamic_data": project.dynamic_data
        }

