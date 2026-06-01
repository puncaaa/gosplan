from django.utils import timezone
from .models import WorkflowInstance, WorkflowStepInstance, ApprovalMatrix

class WorkflowEngine:
    @staticmethod
    def transition(step_instance, action, user, comments=""):
        """
        Handles the transition of a workflow step.
        Actions: 'approve', 'reject', 'return'
        """
        workflow = step_instance.workflow
        
        # 1. Update current step
        step_instance.status = 'APPROVED' if action == 'approve' else 'REJECTED' if action == 'reject' else 'RETURNED'
        step_instance.approver = user
        step_instance.comments = comments
        step_instance.action_at = timezone.now()
        step_instance.save()

        if action == 'approve':
            # Look for next step in matrix
            next_step_num = workflow.current_step + 1
            next_matrix_step = ApprovalMatrix.objects.filter(
                template=workflow.template, 
                step_order=next_step_num
            ).first()

            if next_matrix_step:
                # Check conditions (amount, etc)
                if workflow.project.total_budget >= next_matrix_step.min_amount:
                    # Create next step instance
                    WorkflowStepInstance.objects.create(
                        workflow=workflow,
                        matrix_step=next_matrix_step,
                        status='PENDING'
                    )
                    workflow.current_step = next_step_num
                    workflow.save()
                else:
                    # Skip this step if condition not met and move to next or finish
                    workflow.current_step = next_step_num
                    workflow.save()
                    # Recursively try next step
                    return WorkflowEngine.transition_to_next(workflow)
            else:
                # No more steps -> Workflow Completed
                workflow.status = 'COMPLETED'
                workflow.completed_at = timezone.now()
                workflow.save()
                
                # Update project status
                project = workflow.project
                project.status = 'APPROVED'
                project.save()
        
        elif action == 'reject':
            workflow.status = 'REJECTED'
            workflow.completed_at = timezone.now()
            workflow.save()
            
            project = workflow.project
            project.status = 'REJECTED'
            project.save()

    @staticmethod
    def transition_to_next(workflow):
        # Helper to find next valid step or finish
        next_step_num = workflow.current_step + 1
        # (Logic similar to above to find next valid matrix step)
        # For demo purposes, we'll keep it simple for now.
        pass
