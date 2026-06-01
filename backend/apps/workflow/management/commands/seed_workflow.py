from django.core.management.base import BaseCommand
from apps.workflow.models import WorkflowTemplate, WorkflowStep, EscalationPolicy, EscalationRule

import uuid

class Command(BaseCommand):
    help = 'Seeds enterprise-grade workflow templates and steps'

    def handle(self, *args, **options):
        self.stdout.write("Seeding Enterprise Workflow Templates...")

        # 1. Standard Investment Project Workflow (v1)
        template, created = WorkflowTemplate.objects.get_or_create(
            name="Standard Investment Approval",
            version=1,
            defaults={
                "description": "Multi-stage approval chain for strategic investment projects (Sovereign Grade)",
                "routing_config": {
                    "thresholds": {
                        "board_required_above": 100000000, # 100M KZT
                        "ceo_required_above": 10000000,    # 10M KZT
                    }
                }
            }
        )

        if not created:
            self.stdout.write(self.style.WARNING(f"Template '{template.name}' already exists. Skipping creation."))
        else:
            self.stdout.write(self.style.SUCCESS(f"Created Template: {template.name}"))

        # 2. Define Escalation Policy
        escalation_policy, _ = EscalationPolicy.objects.get_or_create(
            name="Sovereign Grade Escalation",
            defaults={"description": "Standard multi-level escalation for investment projects"}
        )

        EscalationRule.objects.get_or_create(
            policy=escalation_policy,
            order=1,
            defaults={
                "delay_hours": 24,
                "action_type": EscalationRule.ActionType.REASSIGN_TO_SUPERIOR
            }
        )

        EscalationRule.objects.get_or_create(
            policy=escalation_policy,
            order=2,
            defaults={
                "delay_hours": 72,
                "action_type": EscalationRule.ActionType.EMERGENCY_OVERRIDE
            }
        )

        # Define Steps
        steps_config = [
            {"order": 10, "name": "Department Review", "role": "DEPARTMENT_HEAD", "sla": 48},
            {"order": 20, "name": "Finance Compliance", "role": "FINANCE_MANAGER", "sla": 24},
            {"order": 30, "name": "Risk Assessment", "role": "RISK_OFFICER", "sla": 72},
            {"order": 40, "name": "Legal Review", "role": "LEGAL_COUNSEL", "sla": 48},
            {"order": 50, "name": "CFO Approval", "role": "CFO", "sla": 24},
            {"order": 60, "name": "CEO Final Review", "role": "CEO", "sla": 48},
            {"order": 70, "name": "Board of Directors Ratification", "role": "BOARD_MEMBER", "sla": 168},
        ]

        for config in steps_config:
            step, step_created = WorkflowStep.objects.get_or_create(
                template=template,
                order=config["order"],
                defaults={
                    "name": config["name"],
                    "role_required": config["role"],
                    "sla_hours": config["sla"],
                    "escalation_policy": escalation_policy,
                    "condition_logic": {
                        "skip_if_low_risk": True if config["role"] == "RISK_OFFICER" else False
                    }
                }
            )

            if step_created:
                self.stdout.write(f"  - Created Step: {config['name']}")

        self.stdout.write(self.style.SUCCESS("Enterprise seeding complete."))
