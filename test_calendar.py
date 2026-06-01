import os
import django
import json

os.environ.setdefault("DJANGO_SETTINGS_MODULE", "config.settings")
django.setup()

from apps.core.models import ActivityLog
from apps.workflow.models import WorkflowStepAssignment
from apps.projects.models import Project
from django.contrib.auth import get_user_model

User = get_user_model()
user = User.objects.first() # Assume first user

projects = Project.objects.filter(created_by=user) | Project.objects.filter(status='ACTIVE')
events = []

for p in projects:
    if p.start_date: events.append(f"Project Start: {p.title} {p.start_date}")
    if p.end_date: events.append(f"Project End: {p.title} {p.end_date}")

assignments = WorkflowStepAssignment.objects.filter(assignee=user)
for a in assignments:
    events.append(f"Assignment: {a.step.name} {a.assigned_at}")

personal = ActivityLog.objects.filter(user=user)
for i in personal:
    if i.action.startswith("Создана задача:"):
        events.append(f"Task: {i.action} | {i.details}")
    elif i.action.startswith("Новое событие:"):
        events.append(f"Event: {i.action} | {i.details}")

for e in events: print(e)
