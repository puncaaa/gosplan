from decimal import Decimal
from django.db.models import Avg, Sum
from apps.finance.models import FinanceEntry
from apps.projects.models import Project
from apps.staffing.models import StaffingRecord
from apps.audit.services import AuditService # Assuming an AuditService exists, or we can use standard logging
import logging

logger = logging.getLogger(__name__)

class ExecutiveAICopilot:
    @staticmethod
    def analyze_project_risk(project, user=None):
        """
        Performs a deterministic risk analysis by comparing current project
        budgets against the legacy baseline (ingested from Excel).
        Now includes Strategic Alignment Analysis (FOT/Labor Cost).
        """
        anomalies = []
        actionable_recommendations = []
        
        # 1. Financial Anomaly Detection (CAPEX/OPEX)
        subsidiary = project.subsidiary
        legacy_projects = Project.objects.filter(
            subsidiary=subsidiary, 
            unique_code__startswith='LEG-'
        )
        
        avg_legacy_budget = FinanceEntry.objects.filter(
            project__in=legacy_projects
        ).aggregate(avg=Avg('amount_planned'))['avg'] or Decimal('0')
        
        if avg_legacy_budget > 0:
            variance = (project.total_budget - avg_legacy_budget) / avg_legacy_budget * 100
            if variance > 30:
                anomalies.append(f"Budget variance from legacy baseline is +{variance:.1f}%")
                actionable_recommendations.append("Request a detailed cost breakdown from the subsidiary CFO before proceeding.")
                
        # 2. Strategic Alignment Analysis (FOT / Labor Cost)
        # Compare project's staffing costs to the corporate HQ baseline
        project_staffing = StaffingRecord.objects.filter(project=project)
        project_fot = project_staffing.aggregate(total=Sum('monthly_salary'))['total'] or Decimal('0')
        
        hq_baseline = Project.objects.filter(unique_code="HQ-STAFF-LEGACY").first()
        if hq_baseline and project_fot > 0:
            hq_fot = StaffingRecord.objects.filter(project=hq_baseline).aggregate(
                total=Sum('monthly_salary')
            )['total'] or Decimal('1')
            
            # If a single project's monthly FOT exceeds 5% of the total HQ baseline FOT, flag it.
            if (project_fot / hq_fot) > Decimal('0.05'):
                staffing_ids = ", ".join([str(s.id) for s in project_staffing])
                anomalies.append(f"Labor Cost (FOT) anomaly: Project requests high staffing allocation ({project_fot} KZT/mo). Affects StaffingRecord IDs: [{staffing_ids}]")
                actionable_recommendations.append("Conduct an external benchmark review for requested salaries ('Штатка').")

        # 3. Risk Score analysis
        risk_warnings = []
        if project.risk_score > 8.0:
            risk_warnings.append("Critical risk score detected. Board-level intervention mandatory.")
            actionable_recommendations.append("Trigger automated Board Escalation policy.")
            
        final_recommendation = "PROCEED WITH CAUTION" if anomalies or risk_warnings else "LOW RISK"
        
        # Ensure AI logic is logged for transparency
        from apps.audit.models import AuditLog
        from django.contrib.auth import get_user_model
        
        # For system execution where user might be None
        audit_user = user if user else get_user_model().objects.filter(is_superuser=True).first()

        logger.info(f"AI Copilot Analysis executed for {project.unique_code}. Recommendation: {final_recommendation}")
        
        AuditLog.objects.create(
            user=audit_user,
            source_type='AI_ENGINE',
            action='EVALUATE',
            model_name='Project',
            object_id=str(project.id),
            new_values={
                "recommendation": final_recommendation,
                "anomalies": anomalies,
                "actionable_recommendations": actionable_recommendations
            }
        )
            
        return {
            "anomalies": anomalies,
            "risk_warnings": risk_warnings,
            "actionable_recommendations": actionable_recommendations,
            "recommendation": final_recommendation
        }

