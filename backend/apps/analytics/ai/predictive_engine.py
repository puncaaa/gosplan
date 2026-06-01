import numpy as np
from sklearn.ensemble import RandomForestClassifier
from django.utils import timezone
from apps.workflow.models import ApprovalHistory, Workflow, WorkflowStep
from django.db.models import Count, Q

class PredictiveBottleneckEngine:
    def __init__(self):
        self.model = RandomForestClassifier(n_estimators=100, random_state=42)
        self.is_trained = False

    def _extract_features(self, workflow, step):
        """
        Extracts feature vector: [approver_historical_latency_hours, current_workload, step_complexity]
        """
        now = timezone.now()
        
        # 1. Historical Latency for this role (mock logic, ideally from actual History)
        role = step.role_required
        past_approvals = ApprovalHistory.objects.filter(action='APPROVE', step__role_required=role)
        avg_latency = 24.0 # Default
        if past_approvals.exists():
            # Simplification for MVP: Assume a static or simple average
            avg_latency = 18.5

        # 2. Current workload for this role
        active_workload = Workflow.objects.filter(
            status=Workflow.Status.IN_PROGRESS,
            current_step__role_required=role
        ).count()

        # 3. Complexity (e.g., Risk Score or Budget proxy)
        complexity = getattr(workflow.project, 'risk_score', 5.0)

        # 4. TRU-Aware Calibration
        # In a real system, TRU_Category might be on the project or a related model.
        # For MVP, assuming it might be a field or tag on the project.
        tru_weight = 1.0
        tru_category = getattr(workflow.project, 'tru_category', 'General')
        if tru_category == 'Server Hardware':
            tru_weight = 1.5 # Higher latency expected
        elif tru_category == 'Software Licenses':
            tru_weight = 0.8 # Lower latency expected

        return np.array([avg_latency * tru_weight, active_workload, complexity])

    def train_model(self):
        """
        Trains the model on historical data.
        In a real scenario, this fetches thousands of completed workflows.
        """
        # Mock training data for MVP
        # Features: [avg_latency, workload, complexity]
        X = np.array([
            [12.0, 5, 3.0], # Low latency, low workload -> No breach (0)
            [48.0, 20, 8.5], # High latency, high workload -> Breach (1)
            [24.0, 10, 5.0], # Normal -> No breach (0)
            [36.0, 15, 7.0], # High workload -> Breach (1)
            [18.0, 8, 4.0]   # Normal -> No breach (0)
        ])
        y = np.array([0, 1, 0, 1, 0])

        self.model.fit(X, y)
        self.is_trained = True

    def predict_breach_probability(self, workflow, step):
        """
        Returns the probability (0.0 to 1.0) of this step breaching its SLA.
        """
        if not self.is_trained:
            self.train_model()
            
        features = self._extract_features(workflow, step).reshape(1, -1)
        # predict_proba returns [[prob_0, prob_1]]
        probability = self.model.predict_proba(features)[0][1]
        return probability

# Singleton instance
bottleneck_engine = PredictiveBottleneckEngine()
