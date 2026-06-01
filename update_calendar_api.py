import re

file_path = '/Users/alenpak/Desktop/sk_project/backend/apps/core/views.py'
with open(file_path, 'r', encoding='utf-8') as f:
    content = f.read()

old_assignment_logic = """            # 2. System Assignments
            from apps.workflow.models import WorkflowStepAssignment
            assignments = WorkflowStepAssignment.objects.filter(
                assignee=request.user
            ).select_related('workflow__project', 'step')
            
            for assignee in assignments:
                try:
                    date_str = assignee.assigned_at.strftime('%Y-%m-%d') if assignee.assigned_at else None
                    if date_str:
                        events.append({
                            'id': f"sys-{assignee.id}",
                            'title': f"📝 Согласование: {assignee.step.name}",
                            'date': date_str,
                            'type': 'meeting',
                            'project': assignee.workflow.project.title,
                            'project_id': assignee.workflow.project.id
                        })
                except Exception as e:
                    print(f"Error parsing assignment calendar info {assignee.id}: {e}")"""

new_assignment_logic = """            # 2. System Assignments
            from apps.workflow.models import WorkflowStepAssignment
            from django.utils import timezone
            
            assignments = WorkflowStepAssignment.objects.filter(
                assignee=request.user
            ).select_related('workflow__project', 'step')
            
            today_date = timezone.now().date()
            
            for assignee in assignments:
                try:
                    # Determine target date
                    # Prefer deadline, otherwise fallback to assigned_at
                    target_dt = assignee.workflow.deadline if assignee.workflow.deadline else assignee.assigned_at
                    if not target_dt:
                        continue
                        
                    date_obj = target_dt.date() if hasattr(target_dt, 'date') else target_dt
                    
                    is_active = assignee.status in ['PENDING', 'IN_PROGRESS']
                    
                    if is_active and date_obj < today_date:
                        # Overdue task - force it to today so user sees it in current month
                        date_str = today_date.strftime('%Y-%m-%d')
                        title_prefix = "⚠️ Просрочено: "
                        ev_type = 'deadline'
                    else:
                        date_str = date_obj.strftime('%Y-%m-%d')
                        title_prefix = "📝 Согласование: "
                        ev_type = 'meeting'
                        
                    events.append({
                        'id': f"sys-{assignee.id}",
                        'title': f"{title_prefix}{assignee.step.name}",
                        'date': date_str,
                        'type': ev_type,
                        'project': assignee.workflow.project.title,
                        'project_id': assignee.workflow.project.id
                    })
                except Exception as e:
                    print(f"Error parsing assignment calendar info {assignee.id}: {e}")"""

content = content.replace(old_assignment_logic, new_assignment_logic)

with open(file_path, 'w', encoding='utf-8') as f:
    f.write(content)
print("Updated CalendarEventsAPIView successfully")
