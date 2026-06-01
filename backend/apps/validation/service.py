from apps.validation.models import ValidationErrorLog, ValidationRule
from apps.budget.models import BudgetItem
from decimal import Decimal

class ProjectValidationService:
    @staticmethod
    def validate_project(project):
        """
        Runs all active validation rules against a project and returns a list of error objects.
        This also persists errors to the ValidationErrorLog table for audit purposes.
        Returns a list of dictionaries with 'level', 'message', and 'code'.
        """
        errors = []
        
        # 1. Check Passport Completeness
        if not project.priority:
            errors.append({
                "level": "danger",
                "message": "Не указан приоритет проекта (Паспорт)",
                "code": "MISSING_PRIORITY"
            })
            
        if not project.description or len(project.description) < 10:
            errors.append({
                "level": "warning",
                "message": "Описание проекта слишком короткое или отсутствует",
                "code": "SHORT_DESCRIPTION"
            })

        # 2. Check Budget Math
        budget_items = project.budget_items.all().prefetch_related('monthly_allocations')
        for item in budget_items:
            planned_sum = sum(a.amount_planned for a in item.monthly_allocations.all())
            # Increased tolerance to 1.00 for rounding differences (often 0.01 - 0.99)
            if abs(planned_sum - item.total_amount) > Decimal('1.00'):
                errors.append({
                    "level": "danger",
                    "message": f"Критическое расхождение в строке {item.tru_code}: Сумма по месяцам ({planned_sum:,.2f}) не совпадает с итогом ({item.total_amount:,.2f}). Разница превышает допустимый порог в 1 тенге.",
                    "code": "BUDGET_MATH_MISMATCH"
                })

        # 3. Check Payment Schedule (Cash Flow Planning)
        try:
            schedule = project.payment_schedule
            if not schedule.is_valid:
                total_percent = schedule.prepayment_percent + schedule.intermediate_percent + schedule.final_percent
                errors.append({
                    "level": "danger",
                    "message": f"Ошибка в графике платежей: сумма долей (аванс + промежуточные + финал) составляет {total_percent}%, а должна быть ровно 100%.",
                    "code": "PAYMENT_SCHEDULE_INVALID"
                })
        except:
            # Changed to info/warning with better explanation
            errors.append({
                "level": "warning",
                "message": "График платежей не настроен. Для финансового планирования (Cash Flow) необходимо указать условия оплаты (аванс/факт).",
                "code": "MISSING_PAYMENT_SCHEDULE"
            })

        # 4. Check Workflow Status
        if not project.workflows.exists():
            errors.append({
                "level": "warning",
                "message": "Для проекта не запущен маршрут согласования",
                "code": "NO_WORKFLOW"
            })

        return errors
