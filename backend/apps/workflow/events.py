from dataclasses import dataclass
from apps.common.events import DomainEvent
from .models import Workflow, WorkflowStep
from apps.accounts.models import User

@dataclass(kw_only=True)
class WorkflowEvent(DomainEvent):
    workflow: Workflow

@dataclass(kw_only=True)
class WorkflowStarted(WorkflowEvent):
    initiator: User

@dataclass(kw_only=True)
class WorkflowStepEntered(WorkflowEvent):
    step: WorkflowStep

@dataclass(kw_only=True)
class WorkflowStepApproved(WorkflowEvent):
    step: WorkflowStep
    approver: User
    next_step: WorkflowStep = None

@dataclass(kw_only=True)
class WorkflowStepRejected(WorkflowEvent):
    step: WorkflowStep
    approver: User

@dataclass(kw_only=True)
class WorkflowStepReturned(WorkflowEvent):
    step: WorkflowStep
    approver: User

@dataclass(kw_only=True)
class WorkflowSlaWarning(WorkflowEvent):
    step: WorkflowStep
    hours_remaining: int

@dataclass(kw_only=True)
class WorkflowSlaBreached(WorkflowEvent):
    step: WorkflowStep
    overdue_hours: int

@dataclass(kw_only=True)
class WorkflowEscalated(WorkflowEvent):
    step: WorkflowStep
    reason: str

@dataclass(kw_only=True)
class WorkflowReassigned(WorkflowEvent):
    reason: str
    target_role: str = None
    target_user: User = None

@dataclass(kw_only=True)
class WorkflowDeadlockDetected(WorkflowEvent):
    reason: str

@dataclass(kw_only=True)
class WorkflowOverrideRequested(WorkflowEvent):
    requester: User
    reason: str

@dataclass(kw_only=True)
class WorkflowOverrideApproved(WorkflowEvent):
    approver: User
    action: str


